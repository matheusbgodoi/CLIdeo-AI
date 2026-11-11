#!/usr/bin/env python3
"""Find each spoken line's cut points: the quietest 30 ms within a window around the transcript's word edges.
Reads the 16 kHz analysis audio; prints in/out and the level there vs the line's speech level."""
import json, os, numpy as np
from scipy.io import wavfile
R = os.path.expanduser("~/Developer/clideo-engine/reels/hackathon-hcfmusp")
# id: (clip, first word start, last word end, search window before/after in s)
LINES = {
    "A_prazo":   ("C0136", 117.60, 123.46, 0.45, 0.16),
    "C1_dor":    ("C0135", 102.56, 104.30, 0.30, 0.30),
    "C2_nome":   ("C0136", 49.12, 55.18, 0.60, 0.07),
    "E1_24h":    ("C0161", 31.28, 37.10, 0.30, 0.60),
    "E2_dormir": ("C0166", 217.10, 220.78, 0.50, 0.07),
    "E3_pronto": ("C0166", 150.10, 153.56, 0.30, 0.09),
    "E4_certo":  ("C0168", 206.62, 208.90, 0.25, 0.40),
    "E5_consta": ("C0164", 9.66, 15.02, 0.18, 0.40),
    "F_podio":   ("C0166", 68.22, 72.06, 0.70, 0.02),
    "Z1_bone":   ("C0138", 15.02, 16.58, 0.30, 0.40),
    "Z2a_pitch": ("C0168", 5.88, 9.38, 0.15, 0.40),
    "Z2b_olhos": ("C0168", 11.24, 12.82, 0.30, 0.40),
    "Z2c_crono": ("C0168", 14.96, 18.32, 0.40, 0.12),
    "S1a_amigos": ("C0166", 78.22, 81.18, 0.25, 0.40),
    "S1b_sincer": ("C0166", 81.76, 85.78, 0.40, 0.05),
    "S1c_confiar": ("C0166", 88.36, 89.44, 0.12, 0.02),
    "Z3_linkedin": ("C0166", 94.64, 99.96, 0.40, 0.60),
    "M1_virando": ("C0151", 0.64, 5.18, 0.40, 0.60),
    "J1_postura": ("C0156", 22.26, 24.56, 0.35, 0.40),
    "P1_refinar": ("C0166", 150.10, 151.96, 0.30, 0.45),
    "M2_puff": ("C0151", 19.46, 20.72, 0.08, 0.50),
}
def db(x): return 20 * np.log10(np.sqrt(np.mean(x.astype(np.float64) ** 2)) / 32768 + 1e-9)
out = {}
for k, (clip, a, b, wa, wb) in LINES.items():
    sr, x = wavfile.read(f"{R}/assets/audio/{clip}.wav")
    win = int(0.03 * sr)
    def quiet(lo, hi):
        best = None
        for s in range(int(lo * sr), int(hi * sr), int(0.005 * sr)):
            v = db(x[s:s + win])
            if best is None or v < best[1]: best = (s / sr + 0.015, v)
        return best
    i, iv = quiet(a - wa, a + 0.02)
    o, ov = quiet(b - 0.02, b + wb)
    out[k] = {"clip": clip, "in": round(i, 3), "out": round(o, 3)}
    print(f"{k:10s} {clip} in {i:8.3f} ({iv:6.1f} dB)  out {o:8.3f} ({ov:6.1f} dB)  speech {db(x[int(a*sr):int(b*sr)]):6.1f} dB  dur {o-i:.2f}")
json.dump(out, open(f"{R}/artifacts/speech_edges.json", "w"), indent=1)
