"""Founder-aura v7 = the approved v5 cut with the approved 16:9 Keymatic sting as its ending.

Everything before the ending is v5 (Snapchat caption from frame 0, LUT-graded takes, captions). The last shot plays
renders/keymatic_sting_16x9_mudo.mp4 scaled into the 16:9 window, untouched (no extra grain/vignette/end card).
Writes renders/picture_v7.mov.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as k1
import compose_v3 as k3
import compose_v4 as k4
import compose_v5 as k5          # noqa: F401  (applies the v5 Snapchat timing to k4)

ROOT, FPS, W, H, WW, WH = k1.ROOT, k1.FPS, k1.W, k1.H, k1.WW, k1.WH
PLAN = json.loads((ROOT / "artifacts/shots_v7.json").read_text())
k4.PLAN = PLAN
k4.FILM_END = k1.FILM_END = PLAN["shots"][-1]["t"][1]
k4.LOGO_T0 = k4.LOGO_AT = 1e9     # no end card: the sting carries its own slogan
k4.end_card = lambda canvas, t: None
STING = ROOT / "renders/keymatic_sting_16x9_mudo.mp4"


def sting_frames(shot):
    f0, f1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
    rd = k1.Reader(STING, 0.0, f1 - f0, (WW, WH))
    for k in range(f1 - f0):
        fr = rd.read()
        if fr is None: break
        yield f0 + k, fr, {"grain": 0, "hal": 0.0, "raw": True}
    rd.close()


k4.ending_frames = sting_frames


def main():
    tail_only = "--tail-only" in sys.argv          # re-render just the sting shot and splice it onto picture_v7
    out = ROOT / ("renders/picture_v7_tail.mov" if tail_only else "renders/picture_v7.mov")
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001",
                            "-i", "-", "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", str(out)], stdin=subprocess.PIPE)
    layers = [k3.Captions(p) for p in k4.LAYERS]
    nxt = 0
    shots = PLAN["shots"]
    if tail_only:
        f_tail = round(shots[-1]["t"][0] * FPS)
        for L in layers: L.at(f_tail - 1)
        nxt, shots = f_tail, shots[-1:]
    for shot in shots:
        frames = sting_frames(shot) if shot["fx"] == "sting" else k4.shot_frames(shot)
        for fi, img, opt in frames:
            while nxt < fi:
                enc.stdin.write(np.asarray(k4.compose_canvas(nxt, np.zeros((WH, WW, 3), np.uint8), {"grain": 0, "hal": 0}, layers)).tobytes()); nxt += 1
            if fi < nxt: continue
            enc.stdin.write(np.asarray(k4.compose_canvas(fi, img, opt, layers)).tobytes()); nxt += 1
            if fi % 150 == 0: print(f"  {fi / FPS:5.1f}s", flush=True)
    enc.stdin.close(); enc.wait(); print("wrote", out)


if __name__ == "__main__":
    sys.exit(main())
