#!/usr/bin/env python3
"""strip.py OUT CLIP:t0:t1:step ... : labelled frame strips from the proxies (LUT preview on S-Log3 clips)."""
import sys, os, subprocess, tempfile
R = os.path.expanduser("~/Developer/clideo-engine/reels/hackathon-hcfmusp")
REC709 = {"C0158", "C0159", "C0160", "C0161"}
os.chdir(R + "/assets/lut")
rows = []
tmp = tempfile.mkdtemp()
for k, arg in enumerate(sys.argv[2:]):
    n, t0, t1, st = arg.split(":"); t0, t1, st = float(t0), float(t1), float(st)
    cnt = int(round((t1 - t0) / st)) + 1
    tiles = []
    for i in range(cnt):
        t = t0 + i * st
        lut = "" if n in REC709 else "lut3d=FilmGreens_SLG3.cube,"
        p = f"{tmp}/{k}_{i}.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", f"{R}/assets/proxy/{n}.mp4", "-frames:v", "1",
                        "-vf", f"scale=384:216,{lut}drawtext=text='{n} {t:.2f}':x=4:y=4:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6",
                        "-q:v", "4", p], stderr=subprocess.DEVNULL)
        tiles.append(p)
    while len(tiles) % 5: tiles.append(None)
    for i in range(0, len(tiles), 5): rows.append(tiles[i:i+5])
from PIL import Image
im = Image.new("RGB", (384 * 5, 216 * len(rows)))
for y, row in enumerate(rows):
    for x, p in enumerate(row):
        if p and os.path.exists(p): im.paste(Image.open(p), (x * 384, y * 216))
im.save(f"{R}/review/{sys.argv[1]}", quality=80)
print(im.size)
