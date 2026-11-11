#!/usr/bin/env python3
"""Grade every camera shot of artifacts/shots.json with a static LUT, straight from the local originals.

S-Log3 shots        -> Cinema Life FilmGreens (S-Log3 variant), the look he asked for
raw / bw shots      -> Sony S-Log3/S-Gamut3.Cine -> LC-709 Type A (plain Rec709)
Rec709 shots        -> a baked LUT: Rec709 -> linear -> S-Gamut3.Cine -> S-Log3 -> FilmGreens (assets/lut/rec709_to_FilmGreens.cube)
Output: assets/grade/<shot id>.mp4, 1920x1080, 29.97 fps, starting at the shot's in-point. Resumable.
Usage: grade.py [--force] [shot ids...]
"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "assets/raw"
LUTS = ROOT / "assets/lut"
OUT = ROOT / "assets/grade"
REC709_CLIPS = {"C0158", "C0159", "C0160", "C0161"}
PLAN = json.loads((ROOT / "artifacts/shots.json").read_text())


def read_cube(p):
    rows, size = [], None
    for ln in p.read_text().splitlines():
        s = ln.strip()
        if s.startswith("LUT_3D_SIZE"):
            size = int(s.split()[1])
        elif s and (s[0].isdigit() or s[0] in "-."):
            rows.append([float(v) for v in s.split()[:3]])
    return np.array(rows).reshape(size, size, size, 3), size      # index [b][g][r]


def sample(cube, size, rgb):
    """Trilinear lookup of rgb (N,3 in 0..1) in a cube indexed [b][g][r]."""
    p = np.clip(rgb, 0, 1) * (size - 1)
    i0 = np.floor(p).astype(int).clip(0, size - 2)
    f = p - i0
    out = np.zeros_like(rgb)
    for dr in (0, 1):
        for dg in (0, 1):
            for db in (0, 1):
                w = (f[:, 0] if dr else 1 - f[:, 0]) * (f[:, 1] if dg else 1 - f[:, 1]) * (f[:, 2] if db else 1 - f[:, 2])
                out += w[:, None] * cube[i0[:, 2] + db, i0[:, 1] + dg, i0[:, 0] + dr]
    return out


def primaries_matrix(xy, white=(0.3127, 0.3290)):
    m = np.array([[x / y, 1.0, (1 - x - y) / y] for x, y in xy]).T
    w = np.array([white[0] / white[1], 1.0, (1 - white[0] - white[1]) / white[1]])
    return m * np.linalg.solve(m, w)


def build_rec709_lut():
    out = LUTS / "rec709_to_FilmGreens.cube"
    if out.exists():
        return out
    cube, size = read_cube(LUTS / "FilmGreens_SLG3.cube")
    n = 33
    g = np.linspace(0, 1, n)
    b, gg, r = np.meshgrid(g, g, g, indexing="ij")
    rgb = np.stack([r.ravel(), gg.ravel(), b.ravel()], 1)
    lin = np.where(rgb < 0.081, rgb / 4.5, ((rgb + 0.099) / 1.099) ** (1 / 0.45))            # BT.709 OETF inverse
    to_xyz = primaries_matrix([(0.64, 0.33), (0.30, 0.60), (0.15, 0.06)])
    from_xyz = np.linalg.inv(primaries_matrix([(0.766, 0.275), (0.225, 0.800), (0.089, -0.087)]))  # S-Gamut3.Cine
    sg = lin @ (from_xyz @ to_xyz).T
    slog = np.where(sg >= 0.01125, (420 + np.log10((np.maximum(sg, 0.01125) + 0.01) / 0.19) * 261.5) / 1023,
                    (sg * (171.2102946929 - 95) / 0.01125 + 95) / 1023)
    res = sample(cube, size, slog)
    with out.open("w") as f:
        f.write(f'TITLE "Rec709 to S-Log3 to FilmGreens"\nLUT_3D_SIZE {n}\n\n')
        f.writelines(f"{a:.6f} {bb:.6f} {c:.6f}\n" for a, bb, c in res)
    return out


def grade(shot, force=False):
    out = OUT / f"{shot['id']}.mp4"
    if out.exists() and not force:
        return shot["id"], "kept"
    clip = shot["src"]
    if shot["fx"] == "raw":
        lut = "lc709.cube"                      # the cold open: plain Rec709, no look
    elif clip in REC709_CLIPS:
        lut = "rec709_to_FilmGreens.cube"
    else:
        lut = "FilmGreens_SLG3.cube"
    speed = shot.get("speed", 1.0)
    dur = (shot["t"][1] - shot["t"][0] + 0.25) * speed
    vf = []
    if speed > 1:
        k = max(2, int(speed * 0.5))
        vf += [f"tmix=frames={k}", f"setpts=PTS/{speed}"]
    elif speed < 1:                                 # slow motion: stretch, the fps filter fills in
        vf.append(f"setpts=PTS/{speed}")
    vf += ["fps=30000/1001", "scale=1920:1080:flags=lanczos"]
    if lut:
        vf.append(f"lut3d={lut}:interp=tetrahedral")
    vf.append("format=yuv420p")
    cmd = ["ffmpeg", "-v", "error", "-y", "-noautorotate", "-ss", f"{max(0, shot['in']):.3f}", "-t", f"{dur:.3f}", "-i", str(RAW / f"{clip}.MP4"),
           "-vf", ",".join(vf), "-an", "-c:v", "libx264", "-crf", "12", "-preset", "fast", str(out)]
    subprocess.run(cmd, check=True, cwd=LUTS)
    return shot["id"], lut or "as shot"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    OUT.mkdir(exist_ok=True)
    build_rec709_lut()
    shots = [s for s in PLAN["shots"] if s["src"].startswith("C0") and (not args or s["id"] in args)]
    missing = sorted({s["src"] for s in shots if not (RAW / f"{s['src']}.MP4").exists()})
    if missing:
        print("waiting for originals:", " ".join(missing))
        shots = [s for s in shots if s["src"] not in missing]
    with ThreadPoolExecutor(4) as ex:
        for sid, lut in ex.map(lambda s: grade(s, force), shots):
            print(sid, lut)


if __name__ == "__main__":
    sys.exit(main())
