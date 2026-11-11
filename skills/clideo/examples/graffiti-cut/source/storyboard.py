#!/usr/bin/env python3
"""Storyboard of real rendered frames: one per shot (two for long shots), labelled with time, act and spoken line.
Usage: storyboard.py VIDEO OUT.jpg"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[1]
P = json.loads((ROOT / "artifacts/shots.json").read_text())
video, out = sys.argv[1], sys.argv[2]
times = []
for s in P["shots"]:
    a, b = s["t"]
    if b - a < 0.3 and s["id"][0] in "bd" and s["id"] not in ("d1", "d2"):
        if s["id"] in ("b3", "d7", "d11"): times.append((a + (b - a) / 2, s["id"]))
        continue
    if s["fx"] == "intro":
        times += [(a + s["play"] * 0.5, s["id"]), (a + s["play"] + s["freeze"] * 0.8, s["id"])]
    elif s["fx"] in ("polaroid_stack", "signature"):
        times += [(a + (b - a) * f, s["id"]) for f in (0.12, 0.5, 0.95)]
    elif b - a > 3.5:
        times += [(a + (b - a) * 0.3, s["id"]), (a + (b - a) * 0.85, s["id"])]
    else:
        times.append((a + (b - a) * 0.7, s["id"]))
act = lambda t: next(k for k, (a, b) in P["acts"].items() if a <= t < b + 0.01)
said = lambda t: next((s["text"] for s in P["speech"] if s["at"] - 0.1 <= t <= s["at"] + s["src"][1] - s["src"][0] + 0.3), "")
cols, tw, th, lab = 6, 320, 344, 46
rows = (len(times) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * (th + lab)), (24, 24, 24))
f = ImageFont.truetype(str(Path.home() / "Library/Fonts/Inter-SemiBold.ttf"), 15)
fs = ImageFont.truetype(str(Path.home() / "Library/Fonts/Inter-Regular.ttf"), 12)
for i, (t, sid) in enumerate(times):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1", "-vf", "crop=1080:1160:0:380,scale=316:340",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    if len(raw) != 316 * 340 * 3: continue
    x, y = i % cols * tw, i // cols * (th + lab)
    sheet.paste(Image.frombytes("RGB", (316, 340), raw), (x + 2, y + 2))
    d = ImageDraw.Draw(sheet)
    d.text((x + 6, y + th + 2), f"{t:5.1f}s · ato {act(t)} · {sid}", font=f, fill=(255, 220, 0))
    d.text((x + 6, y + th + 22), said(t)[:48], font=fs, fill=(220, 220, 220))
sheet.save(out, quality=84)
print(sheet.size, len(times))
