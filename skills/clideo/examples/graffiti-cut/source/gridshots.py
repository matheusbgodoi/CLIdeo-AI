#!/usr/bin/env python3
"""gridshots.py OUT SHOT:t ... : the plain window frame of each shot t seconds in, with a labelled 100 px grid,
so annotation anchors can be read off in window pixels."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as C
from PIL import Image, ImageDraw, ImageFont
shots = {s["id"]: s for s in C.PLAN["shots"]}
f = ImageFont.truetype(C.INTER_BOLD, 17)
tiles = []
for arg in sys.argv[2:]:
    sid, t = arg.split(":")
    k = int(round(float(t) * C.FPS))
    for i, fr in enumerate(C.plain_frames(shots[sid])):
        if i == k:
            break
    im = Image.fromarray(fr)
    d = ImageDraw.Draw(im)
    for x in range(100, 1080, 100):
        d.line([(x, 0), (x, 608)], fill=(255, 255, 0), width=1)
        d.text((x + 3, 2), str(x), font=f, fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    for y in range(100, 608, 100):
        d.line([(0, y), (1080, y)], fill=(255, 255, 0), width=1)
        d.text((3, y + 2), str(y), font=f, fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    d.text((8, 580), f"{sid} @ {t}s", font=f, fill=(255, 120, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    tiles.append(im)
cols = 2
rows = (len(tiles) + cols - 1) // cols
sheet = Image.new("RGB", (cols * 1080, rows * 608))
for i, im in enumerate(tiles):
    sheet.paste(im, (i % cols * 1080, i // cols * 608))
sheet.save(C.ROOT / f"review/{sys.argv[1]}", quality=80)
print(sheet.size)
