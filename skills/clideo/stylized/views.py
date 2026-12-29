"""Does the model match its references from every side? Outline in numbers, then a board to look at.

views.py REFS RENDERS OUT [LIMIT]

REFS and RENDERS are folders with the same file names (front.png, left.png, back.png ...). Both show the subject alone on a
plain background; a render may have an alpha channel instead. Each pair is brought to the same head-to-hem height. The
report gives the share of the two outlines that overlaps and the heights where the widths differ most. Exit code 1 when a
view overlaps less than LIMIT (0.93 by default).
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SIZE = 700
KINDS = (".png", ".jpg", ".jpeg", ".webp")


def outline(picture):
    """The subject as a mask: its alpha channel, or everything unlike a smooth background read from the border."""
    if picture.mode == "RGBA" and np.asarray(picture)[..., 3].min() < 250:
        return np.asarray(picture)[..., 3] > 127
    a = np.asarray(picture.convert("RGB")).astype(float)
    h, w = a.shape[:2]
    edge = max(2, w // 60)
    left, right = a[:, :edge].mean(1), a[:, -edge:].mean(1)
    top = np.median(a[:edge].reshape(-1, 3), 0)
    side = np.linspace(0, 1, w)[None, :, None]
    wall = left[:, None] * (1 - side) + right[:, None] * side
    lost = np.abs(wall - top).sum(2) > 90  # the subject reaches the border there
    wall[lost] = top
    mask = np.abs(a - wall).sum(2) > 60
    return keep_largest(mask)


def keep_largest(mask):
    """Rows and columns that belong to the biggest blob; specks of background noise go."""
    small = np.asarray(Image.fromarray(mask).convert("L").resize((mask.shape[1] // 4 or 1, mask.shape[0] // 4 or 1), Image.BOX)) > 100
    label = np.zeros(small.shape, int)
    best, count, sizes = 0, 0, {}
    for start in zip(*np.where(small)):
        if label[start]:
            continue
        count += 1
        stack, label[start], size = [start], count, 0
        while stack:
            y, x = stack.pop()
            size += 1
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < small.shape[0] and 0 <= nx < small.shape[1] and small[ny, nx] and not label[ny, nx]:
                    label[ny, nx] = count
                    stack.append((ny, nx))
        sizes[count] = size
        if size >= sizes.get(best, 0):
            best = count
    if not best:
        raise ValueError("No subject found: use a plain background")
    big = np.asarray(Image.fromarray(((label == best) * 255).astype("u1")).resize((mask.shape[1], mask.shape[0]), Image.BICUBIC)) > 40
    return mask & big


def seat(picture, mask, height=None):
    """The subject cropped to a square: hair top at 5 percent, the same scale in every picture, centred on the head."""
    rows = np.where(mask.any(1))[0]
    top, tall = rows[0], height or rows[-1] - rows[0]
    head = mask[top : top + max(4, int(tall * 0.4))]
    middle = np.average(np.arange(mask.shape[1]), weights=head.sum(0) + 1e-9)
    side = tall / 0.9
    box = (middle - side / 2, top - 0.05 * side, middle + side / 2, top + 0.95 * side)
    square = lambda im, fill: im.transform((SIZE, SIZE), Image.EXTENT, box, Image.BICUBIC, fillcolor=fill)
    return square(picture.convert("RGB"), (128, 128, 128)), np.asarray(square(Image.fromarray((mask * 255).astype("u1")), 0)) > 127


def compare(ref, render):
    a, b = (seat(p, outline(p)) for p in (ref, render))
    best = max(range(-24, 25, 2), key=lambda s: (a[1] & np.roll(b[1], s, 1)).sum())
    shifted = np.roll(b[1], best, 1)
    overlap = float((a[1] & shifted).sum() / (a[1] | shifted).sum())
    widths = []
    for level in np.linspace(0.08, 0.92, 15):
        row = int(level * SIZE)
        w = [int(m[row].sum()) for m in (a[1], shifted)]
        widths.append((abs(w[0] - w[1]) / SIZE, dict(height=round(1 - (level - 0.05) / 0.9, 2), reference=w[0], model=w[1])))
    picture = Image.fromarray(np.roll(np.asarray(b[0]), best, 1))
    both = np.full((SIZE, SIZE, 3), 24, "u1")
    both[a[1] & shifted] = (120, 120, 120)
    both[a[1] & ~shifted] = (255, 90, 60)  # missing on the model
    both[~a[1] & shifted] = (70, 160, 255)  # too much on the model
    return overlap, [w for _, w in sorted(widths, key=lambda q: -q[0])[:3]], (a[0], picture, Image.fromarray(both))


def main(refs, renders, out, limit=0.93):
    out = Path(out)
    out.mkdir(parents=True)
    names = sorted(p.stem for p in Path(refs).iterdir() if p.suffix.lower() in KINDS)
    find = lambda folder, stem: next((p for p in Path(folder).iterdir() if p.stem == stem and p.suffix.lower() in KINDS), None)
    missing = [n for n in names if not find(renders, n)]
    if not names or missing:
        raise SystemExit("VIEWS: no render for " + ", ".join(missing) if names else "VIEWS: no reference pictures")
    board = Image.new("RGB", (SIZE * len(names), SIZE * 3))
    views = {}
    for i, name in enumerate(names):
        overlap, widths, pictures = compare(Image.open(find(refs, name)), Image.open(find(renders, name)))
        views[name] = dict(overlap=round(overlap, 4), widest=widths)
        for row, picture in enumerate(pictures):
            board.paste(picture, (i * SIZE, row * SIZE))
        ImageDraw.Draw(board).text((i * SIZE + 12, SIZE * 2 + 10), f"{name}  {overlap:.1%}   red: missing   blue: too much", fill=(255, 255, 255))
    board.save(out / "views.jpg", quality=92)
    low = [n for n, v in views.items() if v["overlap"] < float(limit)]
    report = dict(mode="views", limit=float(limit), views=views, faults=[f"{n} overlaps {views[n]['overlap']:.1%}" for n in low])
    (out / "report.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(dict(board=str(out / "views.jpg"), overlap={n: v["overlap"] for n, v in views.items()})))
    if low:
        raise SystemExit("VIEWS: " + "; ".join(report["faults"]))


if __name__ == "__main__":
    main(*sys.argv[1:])
