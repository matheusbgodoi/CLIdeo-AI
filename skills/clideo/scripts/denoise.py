#!/usr/bin/env python3
"""
Reduce background noise in a voice take before the voice chain (leveling, EQ, mix).

  python denoise.py IN OUT [--engine deepfilter|rnnoise] [--strength DB] [--report]
  python denoise.py --install [--engine deepfilter|rnnoise]

IN is any audio or video file ffmpeg reads. OUT is 48 kHz, mono unless IN is
stereo. An audio OUT (.wav = 32-bit float, .flac, .m4a, ...) holds the denoised
voice only; a video OUT (.mp4, .mov, .mkv, .webm) keeps IN's picture
(stream-copied) with the denoised voice as its audio.

Engines
- deepfilter (default): DeepFilterNet3, a speech-enhancement network that runs
  locally on the CPU. Best quality: removes steady and changing noise without
  the watery/metallic artefacts of spectral subtraction. Installed on first use
  into its own venv (DeepFilterNet's native library has wheels only up to
  Python 3.11), $CLIDEO_DENOISE_VENV, default ~/.cache/clideo/venv-denoise;
  model weights go to ~/.cache/clideo/models/DeepFilterNet3.
- rnnoise: the cheap fallback when DeepFilterNet cannot install. ffmpeg's
  arnndn (RNNoise) with a speech-in-recording-noise model downloaded once
  (300 KB) to ~/.cache/clideo/models. Fast, coarser, leaves more residue.
  (ffmpeg's afftdn was measured too: under 5 dB of reduction on room noise
  and tonal residue, so it is not offered.)

--strength DB is the most the noise floor may drop (default 12). The removed
part is mixed back at -DB, so pauses keep a natural, quieter room tone instead
of the dead silence that makes cuts and music beds sound gated. 6 = light,
12 = default (already-cleaned mics such as a Lark M2S), 18-24 = noisy room,
100 = everything the engine can remove.

--report prints, as one JSON line, the noise floor in pauses before and after,
the active speech level change, spectral flatness in pauses (white-ish residual
stays near the input's; a big drop means tonal "musical noise"), peak and
samples at or above full scale, in and out (input clipping is not repaired:
use ffmpeg adeclip first). Needs numpy (the CLIdeo venv).
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

RATE = 48000
DEFAULT_STRENGTH = 12.0
VIDEO_EXTS = {".mp4", ".mov", ".m4v", ".mkv", ".webm"}

CACHE = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "clideo"
DENOISE_VENV = Path(os.environ.get("CLIDEO_DENOISE_VENV") or CACHE / "venv-denoise")
MODELS = CACHE / "models"

# DeepFilterNet: deepfilterlib 0.5.6 ships wheels for CPython 3.8-3.11 only, and
# deepfilternet 0.5.6 needs numpy<2 and torchaudio's 2.x audio backend module.
DF_PYTHONS = ["3.11", "3.10", "3.9"]
DF_PACKAGES = ["deepfilternet==0.5.6", "torch==2.5.1", "torchaudio==2.5.1", "numpy==1.26.4"]
DF_MODEL = {
    "name": "DeepFilterNet3",
    "file": "DeepFilterNet3.zip",
    "url": "https://github.com/Rikorose/DeepFilterNet/raw/"
           "82b0c7ad33fc756284104053817d1e855d8d8386/models/DeepFilterNet3.zip",
    "sha256": "49c52edc8947ae1f9bf50d81530beaf3a2c3245aeaf34b6f31ff535cd22284d2",
}
RNNOISE_MODEL = {
    "file": "rnnoise-somnolent-hogwash.rnnn",
    "url": "https://raw.githubusercontent.com/GregorR/rnnoise-models/"
           "3eee541a283fd3b8f81b85b1748e3b9ccbefa04d/somnolent-hogwash-2018-09-01/sh.rnnn",
    "sha256": "70bb6685eb0c2a1d18e2918dca3fbfbd39317010b1802eb1b6ea73a92f3fdec0",
}


def say(msg):
    print(f"[denoise] {msg}", file=sys.stderr, flush=True)


def run(cmd, **kw):
    subprocess.run(cmd, check=True, **kw)


# ---------------------------------------------------------------- media I/O

def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,channels",
         "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout
    streams = json.loads(out).get("streams", [])
    audio = [s for s in streams if s.get("codec_type") == "audio"]
    if not audio:
        sys.exit(f"denoise: {path} has no audio stream")
    has_video = any(s.get("codec_type") == "video" for s in streams)
    return (2 if audio[0].get("channels") == 2 else 1), has_video


def decode(path, raw, channels):
    """Write IN's first audio stream as 48 kHz float32 interleaved raw samples."""
    run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-map", "0:a:0", "-vn",
         "-af", f"aresample={RATE}", "-ac", str(channels), "-ar", str(RATE), "-f", "f32le", str(raw)])


def encode(raw, channels, out, video_from=None):
    """Write the denoised raw samples to OUT, muxed under VIDEO_FROM's picture when given."""
    pcm = ["-f", "f32le", "-ar", str(RATE), "-ac", str(channels), "-i", str(raw)]
    if video_from:
        acodec = ["-c:a", "libopus", "-b:a", "192k"] if out.suffix.lower() == ".webm" \
            else ["-c:a", "aac", "-b:a", "320k"]
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", str(video_from), *pcm,
               "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", *acodec, str(out)]
    else:
        # float WAV keeps overs (> 0 dBFS) intact for the leveling that follows
        acodec = ["-c:a", "pcm_f32le"] if out.suffix.lower() == ".wav" else []
        cmd = ["ffmpeg", "-v", "error", "-y", *pcm, *acodec, str(out)]
    run(cmd)


# ---------------------------------------------------------------- downloads

def fetch(model):
    """Download MODEL into ~/.cache/clideo/models once, verifying its sha256."""
    MODELS.mkdir(parents=True, exist_ok=True)
    dest = MODELS / model["file"]
    if dest.exists() and sha256(dest) == model["sha256"]:
        return dest
    say(f"downloading {model['url']}")
    tmp = dest.with_suffix(dest.suffix + ".part")
    with urllib.request.urlopen(model["url"], timeout=60) as resp, open(tmp, "wb") as f:
        shutil.copyfileobj(resp, f)
    if sha256(tmp) != model["sha256"]:
        tmp.unlink()
        sys.exit(f"denoise: checksum mismatch for {model['url']}")
    tmp.replace(dest)
    return dest


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def deepfilter_model_dir():
    model_dir = MODELS / DF_MODEL["name"]
    if (model_dir / "config.ini").exists() and (model_dir / "checkpoints").is_dir():
        return model_dir
    archive = fetch(DF_MODEL)
    with zipfile.ZipFile(archive) as z:
        for member in z.namelist():
            target = (MODELS / member).resolve()
            if not str(target).startswith(str(MODELS.resolve()) + os.sep):
                sys.exit(f"denoise: unsafe path in {archive}: {member}")
        z.extractall(MODELS)
    archive.unlink()
    return model_dir


# ---------------------------------------------------------------- deepfilter venv

def deepfilter_python():
    """The dedicated venv's interpreter, creating the venv and installing DeepFilterNet if needed."""
    python = DENOISE_VENV / "bin" / "python"
    marker = DENOISE_VENV / ".clideo-denoise"
    wanted = " ".join(DF_PACKAGES)
    if python.exists() and marker.exists() and marker.read_text().strip() == wanted:
        return python
    say(f"installing DeepFilterNet (one time) into {DENOISE_VENV}: {wanted}")
    uv = shutil.which("uv")
    if uv:
        # uv fetches a managed CPython when no compatible one is installed.
        if not python.exists():
            run([uv, "venv", "-q", "--python", DF_PYTHONS[0], str(DENOISE_VENV)])
        run([uv, "pip", "install", "-q", "--python", str(python), *DF_PACKAGES])
    else:
        base = next((shutil.which(f"python{v}") for v in DF_PYTHONS if shutil.which(f"python{v}")), None)
        if not base:
            sys.exit("denoise: DeepFilterNet needs Python 3.9-3.11. Install uv "
                     "(https://docs.astral.sh/uv/) or python3.11, or use --engine rnnoise.")
        if not python.exists():
            run([base, "-m", "venv", str(DENOISE_VENV)])
        run([str(python), "-m", "pip", "install", "-q", "--upgrade", "pip"])
        run([str(python), "-m", "pip", "install", "-q", *DF_PACKAGES])
    marker.write_text(wanted + "\n")
    return python


def deepfilter_worker(raw_in, raw_out, channels, strength, model_dir):
    """Runs inside the DeepFilterNet venv: enhance raw float32 samples, write them back."""
    import warnings
    warnings.filterwarnings("ignore")
    import numpy as np
    import torch
    from df.enhance import enhance, init_df

    torch.set_num_threads(max(1, os.cpu_count() or 1))
    samples = np.fromfile(raw_in, dtype=np.float32).reshape(-1, channels).T.copy()
    model, state, _ = init_df(model_base_dir=model_dir, post_filter=False,
                              log_level="none", log_file=None)
    with torch.inference_mode():
        clean = enhance(model, state, torch.from_numpy(samples), pad=True, atten_lim_db=strength)
    clean.numpy().astype(np.float32).T.tofile(raw_out)


def denoise_deepfilter(src, raw_in, raw_out, channels, strength):
    python = deepfilter_python()
    model_dir = deepfilter_model_dir()
    decode(src, raw_in, channels)
    run([str(python), "-I", str(Path(__file__).resolve()), "--deepfilter-worker",
         str(raw_in), str(raw_out), str(channels), str(strength), str(model_dir)])


# ---------------------------------------------------------------- rnnoise

RNNOISE_DELAY = 480  # arnndn outputs one 10 ms frame late at 48 kHz (measured; tests/denoise.test.mjs)


def denoise_rnnoise(src, raw_in, raw_out, channels, strength):
    """arnndn with its dry/wet mix, shifted back by its frame delay so picture and voice stay in sync."""
    model = fetch(RNNOISE_MODEL)  # referenced by bare name from its folder: no filtergraph escaping
    wet = 1 - 10 ** (-strength / 20)  # keeping the input at -DB caps the floor drop at DB
    chain = (f"aresample={RATE},arnndn=m={model.name}:mix={wet:.6f},"
             f"atrim=start_sample={RNNOISE_DELAY},asetpts=PTS-STARTPTS,apad=pad_len={RNNOISE_DELAY}")
    decode(src, raw_in, channels)
    run(["ffmpeg", "-v", "error", "-y", "-i", str(src.resolve()), "-map", "0:a:0", "-vn", "-af", chain,
         "-ar", str(RATE), "-ac", str(channels), "-f", "f32le", str(raw_out.resolve())], cwd=model.parent)


# ---------------------------------------------------------------- report

def report(raw_in, raw_out, channels):
    try:
        import numpy as np
    except ImportError:
        say("--report needs numpy (run it with the CLIdeo venv's python)")
        return None
    a = np.fromfile(raw_in, dtype=np.float32).reshape(-1, channels)
    b = np.fromfile(raw_out, dtype=np.float32).reshape(-1, channels)
    n = min(len(a), len(b))
    a, b = a[:n].mean(axis=1), b[:n].mean(axis=1)
    frame = RATE // 50  # 20 ms
    frames = n // frame
    fa = a[:frames * frame].reshape(frames, frame)
    fb = b[:frames * frame].reshape(frames, frame)
    db = lambda x: 10 * np.log10(np.mean(x ** 2, axis=-1) + 1e-12)
    da, dbb = db(fa), db(fb)
    gaps = da <= np.percentile(da, 10)    # quietest 10% of the input: pauses (heuristic)
    speech = da >= np.percentile(da, 70)  # loudest 30%: active speech (heuristic)
    energy_db = lambda d: float(10 * np.log10(np.mean(10 ** (d / 10))))
    stats = {
        "noise_floor_in_db": round(float(np.median(da[gaps])), 1),
        "noise_floor_out_db": round(float(np.median(dbb[gaps])), 1),
        "speech_level_in_db": round(energy_db(da[speech]), 1),
        "speech_level_out_db": round(energy_db(dbb[speech]), 1),
        "gap_flatness_in": round(flatness(fa[gaps]), 3),
        "gap_flatness_out": round(flatness(fb[gaps]), 3),
        "peak_in_dbfs": round(float(20 * np.log10(np.max(np.abs(a)) + 1e-12)), 1),
        "peak_out_dbfs": round(float(20 * np.log10(np.max(np.abs(b)) + 1e-12)), 1),
        "clipped_samples_in": int(np.sum(np.abs(a) >= 0.999)),
        "clipped_samples_out": int(np.sum(np.abs(b) >= 0.999)),
    }
    stats["noise_floor_change_db"] = round(stats["noise_floor_out_db"] - stats["noise_floor_in_db"], 1)
    stats["speech_level_change_db"] = round(stats["speech_level_out_db"] - stats["speech_level_in_db"], 1)
    return stats


def flatness(frames):
    """Mean spectral flatness (geometric / arithmetic mean power, 100 Hz-8 kHz) of FRAMES."""
    import numpy as np
    spec = np.abs(np.fft.rfft(frames * np.hanning(frames.shape[1]), axis=1)) ** 2 + 1e-12
    freqs = np.fft.rfftfreq(frames.shape[1], 1 / RATE)
    band = spec[:, (freqs >= 100) & (freqs <= 8000)]
    return float(np.mean(np.exp(np.mean(np.log(band), axis=1)) / np.mean(band, axis=1)))


# ---------------------------------------------------------------- main

def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--deepfilter-worker":
        raw_in, raw_out, channels, strength, model_dir = sys.argv[2:7]
        deepfilter_worker(raw_in, raw_out, int(channels), float(strength), model_dir)
        return

    ap = argparse.ArgumentParser(description="Reduce background noise in a voice take.")
    ap.add_argument("input", nargs="?")
    ap.add_argument("output", nargs="?")
    ap.add_argument("--engine", choices=["deepfilter", "rnnoise"], default="deepfilter")
    ap.add_argument("--strength", type=float, default=DEFAULT_STRENGTH,
                    help="maximum noise-floor reduction in dB (default 12)")
    ap.add_argument("--report", action="store_true", help="print before/after measurements as JSON")
    ap.add_argument("--install", action="store_true", help="install the engine and its model, then exit")
    args = ap.parse_args()
    if args.strength <= 0:
        ap.error("--strength must be > 0 dB")

    if args.install:
        if args.engine == "deepfilter":
            say(f"ready: {deepfilter_python()} with {deepfilter_model_dir()}")
        else:
            say(f"ready: {fetch(RNNOISE_MODEL)}")
        return
    if not (args.input and args.output):
        ap.error("IN and OUT are required (or --install)")

    src, out = Path(args.input), Path(args.output)
    if src.resolve() == out.resolve():
        sys.exit("denoise: OUT must differ from IN")
    channels, has_video = probe(src)
    video_from = src if has_video and out.suffix.lower() in VIDEO_EXTS else None
    with tempfile.TemporaryDirectory(prefix="clideo-denoise-") as tmp:
        raw_in, raw_out = Path(tmp) / "in.f32", Path(tmp) / "out.f32"
        if args.engine == "deepfilter":
            denoise_deepfilter(src, raw_in, raw_out, channels, args.strength)
        else:
            denoise_rnnoise(src, raw_in, raw_out, channels, args.strength)
        out.parent.mkdir(parents=True, exist_ok=True)
        encode(raw_out, channels, out, video_from)
        say(f"{args.engine} -{args.strength:g} dB max -> {out}")
        if args.report:
            stats = report(raw_in, raw_out, channels)
            if stats:
                print(json.dumps({"engine": args.engine, "strength_db": args.strength, **stats}))


if __name__ == "__main__":
    main()
