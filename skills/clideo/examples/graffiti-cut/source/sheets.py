#!/usr/bin/env python3
"""Timestamped contact sheets for every finished proxy (6 columns of 320x180, up to 6 rows per sheet).
S-Log3 clips are previewed through the FilmGreens LUT; Rec709 clips (C0158-C0161) as shot. Resumable."""
import glob, os, subprocess, math
R = os.path.expanduser("~/Developer/clideo-engine/reels/hackathon-hcfmusp")
REC709 = {"C0158", "C0159", "C0160", "C0161"}
os.chdir(R + "/assets/lut")
for done in sorted(glob.glob(R + "/assets/proxy/*.done")):
    n = os.path.basename(done)[:-5]
    if glob.glob(f"{R}/review/clip_{n}_*.jpg"):
        continue
    src = f"{R}/assets/proxy/{n}.mp4"
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]))
    step = 1 if dur <= 36 else (2 if dur <= 72 else 4)
    nfr = math.floor(dur / step)
    lut = "" if n in REC709 else "lut3d=FilmGreens_SLG3.cube,"
    for s in range(0, nfr, 36):
        t0 = s * step
        k = min(36, nfr - s)
        rows = math.ceil(k / 6)
        vf = (f"fps=1/{step},scale=320:180,{lut}"
              f"drawtext=text='{n} %{{eif\\:t+{t0}\\:d}}s':x=4:y=4:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6,"
              f"tile=6x{rows}")
        out = f"{R}/review/clip_{n}_{s//36:02d}.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t0), "-t", str(k * step), "-i", src,
                        "-vf", vf, "-frames:v", "1", "-q:v", "5", out], check=True, stderr=subprocess.DEVNULL)
    print(n, f"{dur:.1f}s step {step}")
