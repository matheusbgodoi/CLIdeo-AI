"""Generate three original RGBA layers and a shared perspective camera manifest."""

import json
import math
from pathlib import Path
import random
import sys
from PIL import Image, ImageDraw

out = Path(sys.argv[-1])
out.mkdir(parents=True, exist_ok=False)
rng = random.Random(2304)
w, h = 1280, 720
img = Image.new("RGBA", (w, h))
draw = ImageDraw.Draw(img)


def save(name):
    img.save(out / (name + ".png"))
    draw.rectangle((0, 0, w, h), fill=(0, 0, 0, 0))


def ridge(y, amplitude, phase, color):
    line = [
        (x, y + amplitude * math.sin(x / 137 + phase) + 0.55 * amplitude * math.sin(x / 57 + phase))
        for x in range(0, w + 1, 4)
    ]
    draw.polygon(line + [(w, h), (0, h)], fill=color)
    return line


def fir(x, y, size, color):
    draw.rectangle((x - size * 0.04, y - size, x + size * 0.04, y), fill=color)
    for i in range(4):
        a = size * (0.12 + 0.04 * i)
        b = y - size + i * size * 0.165
        draw.polygon([(x, b), (x - a, b + 0.39 * size), (x + a, b + 0.39 * size)], fill=color)


for y in range(h):
    f = min(1, y / 470)
    color = tuple(round(a + (b - a) * f) for a, b in zip((58, 111, 157), (255, 208, 155)))
    draw.line((0, y, w, y), fill=color)
draw.ellipse((758, 120, 910, 272), fill="#fff2af")
for x, y, size in [(256, 228, 36), (684, 202, 19), (1030, 155, 21), (75, 96, 17)]:
    for i in range(14):
        p = x + rng.randint(-3 * size, 3 * size)
        r = rng.uniform(0.2, 1) * size
        draw.ellipse((p - 1.7 * r, y - 2 * r, p + 1.7 * r, y + 0.2 * r), fill="#ffe6c0")
    draw.ellipse((x - 5 * size, y - 8, x + 5 * size, y + 14), fill="#ffe6c0")
ridge(341, 31, 2.2, "#cf9c99")
ridge(407, 56, 0.3, "#8b8397")
ridge(452, 68, 4.8, "#56677e")
save("BG")
for x, y in ridge(505, 45, 0.7, "#275a66")[::3]:
    fir(x, y + 3, rng.uniform(25, 100), "#275a66")
ridge(553, 25, 3.7, "#2d786b")
for x in range(0, w, 4):
    y = 525 + 38 * math.sin(x / 195)
    draw.line((x, y, x + 1, h), fill="#2d786b", width=5)
for x in (365, 945):
    draw.rectangle((x, 330, x + 8, 587), fill="#224458")
    draw.rectangle((x - 31, 349, x + 39, 356), fill="#224458")
draw.line(
    [(x, 351 + 56 * math.sin((x - 365) * math.pi / 580)) for x in range(365, 946, 4)],
    fill="#233b52",
    width=3,
)
save("MG")
ridge(656, 49, 1.2, "#122f40")
for x in (13, 105, 192, 1180, 1250, 1290):
    fir(x, 710, rng.uniform(290, 620), "#122f40")
for i in range(680):
    x, y = rng.randrange(w), rng.randrange(632, 730)
    draw.line((x, y, x - 6, y - rng.randrange(9, 29)), fill="#122f40", width=4)
    if i % 8 == 0:
        draw.ellipse((x - 10, y - 24, x - 3, y - 17), fill=rng.choice(["#ffc45c", "#ff8054", "#ffe389"]))
save("FG")
data = {
    "width": 640,
    "height": 360,
    "fps": 24,
    "frames": 24,
    "fov": 40,
    "overscan": 1.2,
    "truck": 0.38,
    "dolly": 0.32,
    "layers": [
        {"id": name, "file": name + ".png", "distance": d} for name, d in [("BG", 16), ("MG", 9), ("FG", 4)]
    ],
}
(out / "layers.json").write_text(json.dumps(data, indent=2))
