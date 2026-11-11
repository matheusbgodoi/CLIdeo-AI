#!/usr/bin/env python3
"""Tighten the measured line edges: in = 60 ms before the first 30 ms window within 14 dB of the line's speech level;
out = 90 ms after the last such window (never past the measured out). Writes artifacts/speech_cuts.json."""
import json, os, numpy as np
from scipy.io import wavfile
R = os.path.expanduser("~/Developer/clideo-engine/reels/hackathon-hcfmusp")
E = json.load(open(f"{R}/artifacts/speech_edges.json"))
def db(x): return 20 * np.log10(np.sqrt(np.mean(x.astype(np.float64) ** 2)) / 32768 + 1e-9)
for k, v in E.items():
    sr, x = wavfile.read(f"{R}/assets/audio/{v['clip']}.wav")
    a, b = v["in"], v["out"]; win = int(0.03 * sr); hop = int(0.005 * sr)
    seg = x[int(a * sr):int(b * sr)]
    lv = np.array([db(seg[s:s + win]) for s in range(0, len(seg) - win, hop)])
    ref = np.percentile(lv, 80)
    act = np.where(lv > ref - 14)[0]
    i = max(a, a + act[0] * hop / sr - 0.06)
    o = min(b, a + act[-1] * hop / sr + 0.03 + 0.09)
    v["in"], v["out"] = round(float(i), 3), round(float(o), 3)
    print(f"{k:10s} {v['clip']} {i:8.3f} → {o:8.3f}  dur {o - i:.2f}  (ref {ref:.1f} dB)")
E["C1_dor"].update({"in": 102.52, "out": 104.36})                      # checked by ear: the question only
E["S1_amigos"] = {"clip": "C0166", "in": 78.21, "out": E["S1b_sincer"]["out"]}
E["S1_amigos"]["out"] = E["S1b_sincer"]["out"]
E["E5_consta"]["out"] = 15.2
E["P1_refinar"]["out"] = 152.04                                        # before the other voice comes in                                           # keep "hospitalares." after its pause
json.dump(E, open(f"{R}/artifacts/speech_cuts.json", "w"), indent=1)
