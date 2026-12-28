"""Contact boards for the README gallery. Every picture and number comes from a file made by the run."""

import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

INK, PAPER, DIM, ACCENT = "#0f1424", "#f4ead8", "#8c93a8", "#ff9a5a"


def font(size):
    try:
        return ImageFont.load_default(size)
    except TypeError:
        return ImageFont.load_default()


def label(draw, at, text, size=20, fill=PAPER):
    draw.text(at, text, font=font(size), fill=fill)


def pair(out, *items):
    """name=file ... side by side on one height, a caption under each."""
    pictures = [(n, Image.open(f).convert("RGB")) for n, f in (i.split("=", 1) for i in items)]
    h = min(p.height for _, p in pictures)
    pictures = [(n, p.resize((round(p.width * h / p.height), h), Image.LANCZOS)) for n, p in pictures]
    gap, foot = 6, 40
    board = Image.new("RGB", (sum(p.width for _, p in pictures) + gap * (len(pictures) - 1), h + foot), INK)
    x, draw = 0, ImageDraw.Draw(board)
    for name, picture in pictures:
        board.paste(picture, (x, 0))
        label(draw, (x + 14, h + 9), name)
        x += picture.width + gap
    board.save(out, optimize=True)


def cinema(out, folder, good, broken):
    """Passes above, audit below: the approved scene next to one with planted faults."""
    folder = Path(folder)
    board = Image.new("RGB", (1296, 610), INK)
    draw = ImageDraw.Draw(board)
    for i, name in enumerate(("beauty", "depth", "normal")):
        board.paste(Image.open(folder / f"{name}.png").convert("RGB").resize((428, 241), Image.LANCZOS), (i * 434, 0))
        label(draw, (i * 434 + 12, 250), name)
    kinds = [("slide_mm", "planted contacts", "slides {max:.0f} mm"), ("step_degrees", "joint rotation", "jumps {max:.0f} degrees"),
             ("surface_pairs", "surface crossing", "{max:.0f} face pairs overlap")]
    for col, (title, file) in enumerate((("clideo studio audit, orrery", good), ("same audit, planted faults", broken))):
        x = 14 + col * 648
        hits = {h["kind"]: h for h in json.loads(Path(file).read_text())["hits"]}
        label(draw, (x, 304), title, 24, ACCENT)
        for row, (kind, text, detail) in enumerate(kinds):
            hit, y = hits.get(kind), 352 + row * 78
            draw.ellipse((x, y + 5, x + 18, y + 23), fill="#e2574c" if hit else "#58b889")
            label(draw, (x + 32, y), text, 22)
            note = f"frame {hit['frame']}: " + detail.format(**hit) if hit else "clear on every checked frame"
            label(draw, (x + 32, y + 32), note, 17, DIM)
    board.save(out, optimize=True)


def grid(out, columns, *folders):
    """Transparent passes over navy, frame by frame, into numbered PNGs."""
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    runs = [(Path(f).name, sorted(Path(f).glob("f_*.png"))) for f in folders]
    columns = int(columns)
    w, h = 320, 180
    for n in range(24):
        board = Image.new("RGB", (columns * w, -(-len(runs) // columns) * (h + 26)), "#101a33")
        draw = ImageDraw.Draw(board)
        for i, (name, files) in enumerate(runs):
            at = (i % columns * w, i // columns * (h + 26))
            picture = Image.open(files[min(n * len(files) // 24, len(files) - 1)]).convert("RGBA").resize((w, h), Image.LANCZOS)
            board.paste(picture, at, picture)
            label(draw, (at[0] + 12, at[1] + h + 1), name, 15, DIM)
        board.save(out / f"g_{n + 1:04}.png")


{"pair": pair, "cinema": cinema, "grid": grid}[sys.argv[1]](*sys.argv[2:])
