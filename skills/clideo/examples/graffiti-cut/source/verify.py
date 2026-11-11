#!/usr/bin/env python3
"""Post-render checks of a story reel built from artifacts/shots.json (run after transcribing the final):
1. every spoken line and narration, as re-transcribed from the final (artifacts/words_final.json), next to the plan;
2. the offset between caption words (artifacts/words_film.json) and the words heard;
3. each drop's music level jump (assets/audio/music.wav) against its picture cut.
Usage: verify.py DROP_SHOT_ID [DROP_SHOT_ID ...]   (shot ids whose first frame is a drop; 'drop2' = plan["drop2"])"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
P = json.loads((ROOT / "artifacts/shots.json").read_text())
heard = json.loads((ROOT / "artifacts/words_final.json").read_text())
caps = json.loads((ROOT / "artifacts/words_film.json").read_text())
norm = lambda s: re.sub(r"[^a-zà-ú0-9]", "", s.lower())

items = [(s["at"], s["at"] + s["src"][1] - s["src"][0], s["id"], s["text"]) for s in P["speech"]]
items += [(n["at"], n["at"] + n["dur"], n["id"], n["text"]) for n in P.get("narration", [])]
for a, b, i, text in sorted(items):
    got = " ".join(w["word"].strip() for w in heard if a - 0.2 <= w["start"] < b + 0.25)
    print(f"{a:6.1f} {i:12s} plan : {text[:110]}\n{'':19s} heard: {got[:110]}")

d = []
for c in caps:
    k = norm(c["word"])
    if len(k) < 4:
        continue
    m = [w["start"] for w in heard if norm(w["word"]) == k and abs(w["start"] - c["start"]) < 1.5]
    if m:
        d.append(min(m, key=lambda x: abs(x - c["start"])) - c["start"])
d = np.array(d)
print(f"\ncaption vs heard word: n={len(d)}  median {np.median(d) * 1000:.0f} ms  p10 {np.percentile(d, 10) * 1000:.0f}  p90 {np.percentile(d, 90) * 1000:.0f}")

raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(ROOT / "assets/audio/music.wav"), "-ac", "1", "-ar", "1000", "-f", "f32le", "-"],
                     capture_output=True, check=True).stdout
x = np.abs(np.frombuffer(raw, np.float32))
starts = {s["id"]: s["t"][0] for s in P["shots"]}
ok = True
for sid in sys.argv[1:]:
    t = P["drop2"] if sid == "drop2" else starts[sid]
    e = np.array([x[int((t + o) * 1000):int((t + o) * 1000) + 40].mean() for o in np.arange(-0.3, 0.3, 0.01)])
    jump = t - 0.3 + int(np.argmax(np.diff(e))) * 0.01 + 0.01
    good = abs(jump - t) <= 1 / P["fps"] + 0.011
    ok &= good
    print(f"drop at {sid}: cut {t:.3f} s, music level jump {jump:.3f} s  {'OK' if good else 'OFF THE CUT'}")
sys.exit(0 if ok else 1)
