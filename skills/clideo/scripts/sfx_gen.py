#!/usr/bin/env python3
"""Generate one sound effect from a text description with ElevenLabs (the default SFX generator; sfx.md §1).

  clideo sfx gen "dry single camera shutter click, close mic, no reverb" shutter.wav [--dur 0.6] [--influence 0.5]
        [--loop] [--model eleven_text_to_sound_v2] [--library DIR] [--dry-run]

- Key: $ELEVENLABS_API_KEY or ~/.config/elevenlabs/api_key (never printed).
- Cost (ElevenLabs docs, 2026-11): 40 credits per second when --dur is set; without --dur the model picks the length.
- Output: 48 kHz stereo 24-bit WAV, plus a copy and a .json sidecar (prompt, settings) in the generated-SFX library
  (default ~/.config/clideo/sfx-generated/) so `clideo sfxlib index` can catalogue it. Prints onset/peak to align it.
- Generate only what the user's library lacks or what the user asked for; place it on measured picture events.
"""
import argparse, json, os, re, subprocess, sys, tempfile, urllib.error, urllib.request
from pathlib import Path

API = "https://api.elevenlabs.io/v1/sound-generation"


def parse(argv):
    ap = argparse.ArgumentParser(prog="clideo sfx gen")
    ap.add_argument("prompt")
    ap.add_argument("output")
    ap.add_argument("--dur", type=float, help="seconds (0.5-30); omit to let the model choose")
    ap.add_argument("--influence", type=float, default=0.5, help="prompt influence 0-1 (higher = more literal)")
    ap.add_argument("--loop", action="store_true", help="seamless loop (ambiences)")
    ap.add_argument("--model", default="eleven_text_to_sound_v2")
    ap.add_argument("--library", default=os.environ.get("CLIDEO_SFX_GENERATED", "~/.config/clideo/sfx-generated"))
    ap.add_argument("--dry-run", action="store_true", help="print the request body and the estimated credits, call nothing")
    a = ap.parse_args(argv)
    if a.dur is not None and not 0.5 <= a.dur <= 30:
        ap.error("--dur must be between 0.5 and 30 s")
    if not 0 <= a.influence <= 1:
        ap.error("--influence must be between 0 and 1")
    return a


def body(a):
    b = {"text": a.prompt, "prompt_influence": a.influence, "model_id": a.model}
    if a.dur is not None:
        b["duration_seconds"] = a.dur
    if a.loop:
        b["loop"] = True
    return b


def key():
    p = Path("~/.config/elevenlabs/api_key").expanduser()
    k = os.environ.get("ELEVENLABS_API_KEY") or (p.read_text().strip() if p.exists() else "")
    if not k:
        sys.exit("no ElevenLabs key: set ELEVENLABS_API_KEY or ~/.config/elevenlabs/api_key (chmod 600)")
    return k


def request(b):
    req = urllib.request.Request(API + "?output_format=mp3_44100_128", data=json.dumps(b).encode(),
                                 headers={"xi-api-key": key(), "Content-Type": "application/json"})
    try:
        return urllib.request.urlopen(req, timeout=300).read()
    except urllib.error.HTTPError as e:
        sys.exit(f"ElevenLabs {e.code}: {e.read().decode(errors='replace')[:400]}")


def measure(wav):
    """Onset (first sample within 30 dB of the peak) and peak time/level, like sfxlib."""
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-ac", "1", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.abs(np.frombuffer(raw, np.float32))
    if not len(x) or x.max() == 0:
        return {"durationS": len(x) / 48000, "silent": True}
    pk = int(x.argmax()); thr = x.max() * 10 ** (-30 / 20)
    return {"durationS": round(len(x) / 48000, 3), "onsetS": round(int((x >= thr).argmax()) / 48000, 3),
            "peakS": round(pk / 48000, 3), "peakDb": round(20 * float(np.log10(x.max())), 1)}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48] or "sfx"


def main(argv):
    a = parse(argv)
    b = body(a)
    if a.dry_run:
        est = f"{round(40 * a.dur)} credits" if a.dur is not None else "model-chosen length (40 credits/s)"
        print(json.dumps({"request": b, "estimate": est}, ensure_ascii=False))
        return
    mp3 = request(b)
    out = Path(a.output).expanduser()
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".mp3") as t:
        t.write(mp3); t.flush()
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", t.name, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s24le", str(out)], check=True)
    info = measure(out)
    lib = Path(a.library).expanduser(); lib.mkdir(parents=True, exist_ok=True)
    keep = lib / f"{slug(a.prompt)}{'-loop' if a.loop else ''}.wav"
    n = 2
    while keep.exists() and keep.resolve() != out.resolve():
        keep = lib / f"{slug(a.prompt)}-{n}.wav"; n += 1
    if keep.resolve() != out.resolve():
        keep.write_bytes(out.read_bytes())
    keep.with_suffix(".json").write_text(json.dumps({"engine": "elevenlabs", **b, **info}, ensure_ascii=False, indent=2))
    print(json.dumps({"out": str(out), "library": str(keep), **info}, ensure_ascii=False))
    print("re-run `clideo sfxlib index` on the generated folder to catalogue it", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1:])
