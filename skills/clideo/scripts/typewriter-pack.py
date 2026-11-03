#!/usr/bin/env python3
"""
Turn a typewriter template's assets (an After Effects opener like soundeleon's "Typewriter") into a CLIdeo typewriter
pack the `Typewriter` b-roll renders with: photographed typebar strikes, paper and ink textures, the paper bail.
The source files are the user's licensed assets: the pack is written to the engine workspace
($CLIDEO_ENGINE/public/clideo/packs/<name>/, machine-local), never into the skill or a repository.

  typewriter-pack.py SOURCE_DIR [--name typewriter] [--width 1920]

SOURCE_DIR is searched (any depth) for:
  - strike sequences: folders whose name starts with "Key" holding numbered PNGs (alpha, the machine in the lower part
    of a 16:9 frame); a folder with "space" in its name is the space bar's sequence;
  - a paper texture (file name containing "paper"), an ink texture ("text" or "ink"), the bail/rod ("part" or "bail").
Frames are scaled to --width (16:9 frames: 1920 → 1080 high) and saved as PNG; textures as JPEG. Writes pack.json:
{ "fps": 30, "strikes": [[frame paths], ...], "space": [...], "paper", "ink", "bail", "impactFrame", "impacts", "strikeX" }.
Measured on the frames: each strike sequence's impact frame (the frame that differs most from the machine at rest)
and the strike point — the column where the typebar shows brightest inside the ribbon band on its impact frame, as a
fraction of the frame width (the median over the sequences). --strike-x overrides the measurement.
Sounds stay where they are: index them with `clideo sfxlib index <the pack's audio folder>` (category typewriter).
"""
import argparse
import json
import os
import re
import subprocess
import sys

ENGINE = os.environ.get("CLIDEO_ENGINE") or os.path.join(os.path.expanduser("~"), "Developer", "clideo-engine")
IMG = (".png", ".jpg", ".jpeg", ".tif", ".tiff", ".webp")


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def numbered(folder):
    files = [f for f in os.listdir(folder) if f.lower().endswith(".png") and not f.startswith("._")]
    return [os.path.join(folder, f) for f in sorted(files, key=lambda f: int((re.findall(r"(\d+)", f) or ["0"])[-1]))]


DEFAULT_IMPACT, DEFAULT_STRIKE_X = 2, 0.325
# where the typebar shows on an impact frame: inside the ribbon band, left of the type guide (fractions of the frame)
BAND_ROWS, BAND_COLS = (0.389, 0.519), (0.233, 0.427)


def gray(path, w=480, h=270):
    """A frame as grey levels composited over a mid-grey (alpha → the paper behind the machine), row-major."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={w}:{h}:flags=bilinear,format=ya8", "-f", "rawvideo", "-"],
                         capture_output=True, check=True).stdout
    return [raw[i] * raw[i + 1] / 255 + 200 * (1 - raw[i + 1] / 255) for i in range(0, len(raw), 2)]


def measure(seq, w=480, h=270):
    """(impact frame, strike x as a fraction of the width or None) for one strike sequence."""
    frames = [gray(p, w, h) for p in seq]
    counts = [sum(1 for a, b in zip(f, frames[0]) if abs(a - b) > 20) for f in frames]
    if max(counts) == 0:
        return DEFAULT_IMPACT, None
    k = counts.index(max(counts))
    r0, r1 = (int(v * h) for v in BAND_ROWS)
    c0, c1 = (int(v * w) for v in BAND_COLS)
    prof = [sum(frames[k][y * w + x] for y in range(r0, r1)) / (r1 - r0) for x in range(c0, c1)]
    med = sorted(prof)[len(prof) // 2]
    smooth = [sum(prof[max(0, i - 2):i + 2]) / len(prof[max(0, i - 2):i + 2]) - med for i in range(len(prof))]
    peak = max(range(len(smooth)), key=lambda i: smooth[i])
    return k, ((c0 + peak) / w if smooth[peak] > 15 else None)


def find(src):
    strikes, space, found = [], None, {}
    for dp, dirs, files in os.walk(src):
        base = os.path.basename(dp).lower()
        if base.startswith("key") and numbered(dp):
            if "space" in base:
                space = numbered(dp)
            else:
                strikes.append(numbered(dp))
        for f in files:
            low = f.lower()
            if not low.endswith(IMG) or f.startswith("._"):
                continue
            path = os.path.join(dp, f)
            if "paper" in low:
                found.setdefault("paper", path)
            elif "text" in low or "ink" in low:
                found.setdefault("ink", path)
            elif "part" in low or "bail" in low:
                found.setdefault("bail", path)
    return sorted(strikes), space, found


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--name", default="typewriter")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--strike-x", type=float, help="where the typebar meets the paper (fraction of the width); default: measured")
    a = ap.parse_args()
    strikes, space, found = find(a.source)
    if not strikes:
        sys.exit(f"no strike sequences (folders 'Key…' with numbered PNGs) under {a.source}")
    out = os.path.join(ENGINE, "public", "clideo", "packs", a.name)
    os.makedirs(out, exist_ok=True)
    rel = lambda p: os.path.relpath(p, os.path.join(ENGINE, "public"))
    pack = {"fps": 30, "strikes": [], "space": [], "impactFrame": DEFAULT_IMPACT, "source": os.path.abspath(a.source)}
    for i, seq in enumerate(strikes):
        frames = []
        for j, f in enumerate(seq):
            dst = os.path.join(out, f"strike{i + 1}_{j + 1:02d}.png")
            ffmpeg("-i", f, "-vf", f"scale={a.width}:-1:flags=lanczos", dst)
            frames.append(rel(dst))
        pack["strikes"].append(frames)
    measured = [measure([os.path.join(ENGINE, "public", p) for p in seq]) for seq in pack["strikes"]]
    pack["impacts"] = [k for k, _ in measured]
    xs = sorted(x for _, x in measured if x is not None)
    pack["strikeX"] = a.strike_x if a.strike_x is not None else (round(xs[len(xs) // 2], 4) if xs else DEFAULT_STRIKE_X)
    for j, f in enumerate(space or []):
        dst = os.path.join(out, f"space_{j + 1:02d}.png")
        ffmpeg("-i", f, "-vf", f"scale={a.width}:-1:flags=lanczos", dst)
        pack["space"].append(rel(dst))
    for key, width in (("paper", int(a.width * 1.25)), ("ink", int(a.width * 1.25))):
        if key in found:
            dst = os.path.join(out, f"{key}.jpg")
            ffmpeg("-i", found[key], "-vf", f"scale={width}:-1:flags=lanczos", "-q:v", "3", dst)
            pack[key] = rel(dst)
    if "bail" in found:
        dst = os.path.join(out, "bail.png")
        ffmpeg("-i", found["bail"], "-vf", f"scale={int(a.width * 1.72)}:-1:flags=lanczos", dst)
        pack["bail"] = rel(dst)
    json.dump(pack, open(os.path.join(out, "pack.json"), "w"), indent=1)
    print(f"{len(pack['strikes'])} strike sequences ({', '.join(str(len(s)) for s in pack['strikes'])} frames, impact "
          f"frames {pack['impacts']}, strike point {pack['strikeX']:.3f} of the width), "
          f"space {len(pack['space'])}, {', '.join(k for k in ('paper', 'ink', 'bail') if k in pack)} → {out}/pack.json")
    print(f'Typewriter props: "pack": "clideo/packs/{a.name}/pack.json" (the composition reads it with staticFile)')


if __name__ == "__main__":
    main()
