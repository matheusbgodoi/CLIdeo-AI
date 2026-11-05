#!/usr/bin/env python3
"""Generate sound effects with ElevenLabs (the default SFX generator; sfx.md §1, sound design: sfx-design.md).

One sound:
  clideo sfx gen "dry single camera shutter click, close mic, no reverb" shutter.wav [--dur 0.6] [--influence 0.5]
        [--loop] [--takes N] [--no-trim] [--model eleven_text_to_sound_v2] [--library DIR] [--dry-run]
A cue sheet (the agent's spotting list, sfx-design.md §3):
  clideo sfx gen --cues cues.json --out-dir sfx/ [--plan audio-plan.json] [--dry-run]
  cues.json: [{"id", "atS", "event", "prompt", "dur", "influence", "loop", "takes", "align", "peakDb"}, ...]

- Key: $ELEVENLABS_API_KEY or ~/.config/elevenlabs/api_key (never printed).
- Cost (ElevenLabs docs, 2026-11): 40 credits per second when the duration is set; `--dry-run` prints the total.
- Each take is decoded to 48 kHz stereo 24-bit WAV, its lead silence trimmed to 5 ms before the onset, and measured
  (onset, peak, tail, noise floor). With several takes the cleanest one is kept (tail decayed, low floor, early onset).
- Every kept sound is copied with a .json sidecar into the generated-SFX library (~/.config/clideo/sfx-generated/)
  for `clideo sfxlib index`; with --plan the cues are appended to the audio plan's `sfx` list for `clideo mix`.
"""
import argparse, json, os, re, subprocess, sys, tempfile, urllib.error, urllib.request
from pathlib import Path

import numpy as np

API = "https://api.elevenlabs.io/v1/sound-generation"
SR = 48000
CREDITS_PER_S = 40
LEAD_S = 0.005


def parse(argv):
    ap = argparse.ArgumentParser(prog="clideo sfx gen")
    ap.add_argument("prompt", nargs="?")
    ap.add_argument("output", nargs="?")
    ap.add_argument("--cues", help="cue sheet JSON (list of cues)")
    ap.add_argument("--out-dir", default=".", help="where cue-sheet sounds are written")
    ap.add_argument("--plan", help="audio plan to append the generated cues to (its `sfx` list)")
    ap.add_argument("--dur", type=float, help="seconds (0.5-30); omit to let the model choose")
    ap.add_argument("--influence", type=float, default=0.5, help="prompt influence 0-1 (higher = more literal)")
    ap.add_argument("--loop", action="store_true", help="seamless loop (ambiences)")
    ap.add_argument("--takes", type=int, default=1, help="generate N variations and keep the cleanest")
    ap.add_argument("--no-trim", action="store_true", help="keep the lead silence")
    ap.add_argument("--model", default="eleven_text_to_sound_v2")
    ap.add_argument("--library", default=os.environ.get("CLIDEO_SFX_GENERATED", "~/.config/clideo/sfx-generated"))
    ap.add_argument("--dry-run", action="store_true", help="print the requests and the estimated credits, call nothing")
    a = ap.parse_args(argv)
    if a.cues:
        cues = json.loads(Path(a.cues).read_text())
        if not isinstance(cues, list) or not cues:
            ap.error("--cues must be a non-empty JSON list")
    elif a.prompt and a.output:
        cues = [{"id": Path(a.output).stem, "prompt": a.prompt, "dur": a.dur, "influence": a.influence,
                 "loop": a.loop, "takes": a.takes, "out": a.output}]
    else:
        ap.error('give "PROMPT" OUT.wav, or --cues CUES.json')
    for c in cues:
        validate(ap, c, a)
    return a, cues


def validate(ap, c, a):
    c.setdefault("influence", a.influence); c.setdefault("loop", a.loop); c.setdefault("takes", a.takes)
    c.setdefault("dur", a.dur)
    if not c.get("prompt"):
        ap.error(f"cue {c.get('id')!r} has no prompt")
    c.setdefault("id", slug(c["prompt"]))
    if c["dur"] is not None and not 0.5 <= c["dur"] <= 30:
        ap.error(f"cue {c['id']}: dur must be between 0.5 and 30 s")
    if not 0 <= c["influence"] <= 1:
        ap.error(f"cue {c['id']}: influence must be between 0 and 1")
    if not 1 <= c["takes"] <= 4:
        ap.error(f"cue {c['id']}: takes must be 1-4")


def body(c, model):
    b = {"text": c["prompt"], "prompt_influence": c["influence"], "model_id": model}
    if c["dur"] is not None:
        b["duration_seconds"] = c["dur"]
    if c["loop"]:
        b["loop"] = True
    return b


def estimate(cues):
    """Credits for the cues with a set duration; None when some lengths are model-chosen."""
    if any(c["dur"] is None for c in cues):
        return None
    return round(sum(CREDITS_PER_S * c["dur"] * c["takes"] for c in cues))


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


def decode(mp3_bytes):
    with tempfile.NamedTemporaryFile(suffix=".mp3") as t:
        t.write(mp3_bytes); t.flush()
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", t.name, "-ar", str(SR), "-ac", "2", "-f", "f32le", "-"],
                             capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def measure(x):
    """Onset (first sample within 30 dB of the peak), peak, tail level (last 60 ms) and noise floor
    (10th percentile of 20 ms RMS frames), levels in dB relative to full scale / the peak."""
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x)
    if not len(m) or m.max() == 0:
        return {"durationS": round(len(m) / SR, 3), "silent": True}
    peak = float(m.max()); pk = int(m.argmax())
    onset = int((m >= peak * 10 ** (-30 / 20)).argmax())
    fr = int(0.02 * SR)
    rms = np.sqrt(np.mean(m[: len(m) // fr * fr].reshape(-1, fr) ** 2, 1)) if len(m) >= fr else np.array([peak])
    tail = m[-int(0.06 * SR):]
    db = lambda v: round(20 * float(np.log10(max(v, 1e-9) / peak)), 1)
    return {"durationS": round(len(m) / SR, 3), "onsetS": round(onset / SR, 3), "peakS": round(pk / SR, 3),
            "peakDb": round(20 * float(np.log10(peak)), 1), "tailDb": db(float(np.sqrt(np.mean(tail ** 2)))),
            "floorDb": db(float(np.percentile(rms, 10)))}


def trim(x, info):
    """Cut the lead silence to LEAD_S before the onset; 2 ms fade-in, 20 ms fade-out."""
    i = max(0, int((info.get("onsetS", 0) - LEAD_S) * SR))
    y = x[i:].copy()
    a, b = min(len(y), int(0.002 * SR)), min(len(y), int(0.02 * SR))
    if a: y[:a] *= np.linspace(0, 1, a)[:, None]
    if b: y[-b:] *= np.linspace(1, 0, b)[:, None]
    return y


def score(info, loop):
    """Lower is cleaner: a tail that has not decayed (one-shots), a noise floor, a late onset."""
    if info.get("silent"):
        return 1e9
    s = max(0.0, info["floorDb"] + 45) + 10 * info["onsetS"]
    if not loop:
        s += max(0.0, info["tailDb"] + 40)
    return s


def write_wav(path, x):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_s24le", str(path)], input=x.astype(np.float32).tobytes(), check=True)


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48] or "sfx"


def keep_in_library(lib, src, meta):
    lib.mkdir(parents=True, exist_ok=True)
    base = slug(meta["text"]) + ("-loop" if meta.get("loop") else "")
    dst, n = lib / f"{base}.wav", 2
    while dst.exists():
        dst, n = lib / f"{base}-{n}.wav", n + 1
    dst.write_bytes(src.read_bytes())
    dst.with_suffix(".json").write_text(json.dumps(meta, ensure_ascii=False, indent=2))
    return dst


def generate(c, a):
    b = body(c, a.model)
    takes = []
    for k in range(c["takes"]):
        x = decode(request(b))
        info = measure(x)
        if not a.no_trim and not c["loop"] and not info.get("silent"):
            x = trim(x, info); info = measure(x)
        takes.append((score(info, c["loop"]), k, x, info))
    s, k, x, info = min(takes, key=lambda t: t[0])
    out = Path(c.get("out") or Path(a.out_dir) / f"{c['id']}.wav").expanduser()
    write_wav(out, x)
    meta = {"engine": "elevenlabs", "event": c.get("event"), **b, "take": k + 1, "takes": c["takes"], **info}
    lib = keep_in_library(Path(a.library).expanduser(), out, meta)
    return {"id": c["id"], "out": str(out), "library": str(lib), "take": k + 1,
            "allTakes": [t[3] for t in sorted(takes, key=lambda t: t[1])], **info}


def plan_entry(c, r):
    e = {"path": str(Path(r["out"]).resolve()), "atS": c["atS"], "align": c.get("align", "onset")}
    if "peakDb" in c:
        e["peakDb"] = c["peakDb"]
    return e


def main(argv):
    a, cues = parse(argv)
    if a.dry_run:
        est = estimate(cues)
        print(json.dumps({"requests": [body(c, a.model) | {"takes": c["takes"]} for c in cues],
                          "estimate": f"{est} credits" if est is not None else f"model-chosen lengths ({CREDITS_PER_S} credits/s)"},
                         ensure_ascii=False))
        return
    results = [generate(c, a) for c in cues]
    if a.plan:
        p = Path(a.plan)
        plan = json.loads(p.read_text()) if p.exists() else {}
        plan.setdefault("sfx", []).extend(plan_entry(c, r) for c, r in zip(cues, results) if "atS" in c)
        p.write_text(json.dumps(plan, ensure_ascii=False, indent=2))
    print(json.dumps(results if a.cues else results[0], ensure_ascii=False, indent=1))
    print("run `clideo sfxlib index` on the generated folder to catalogue it", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1:])
