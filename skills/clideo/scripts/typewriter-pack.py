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
{ "fps": 30, "strikes": [[frame paths], ...], "space": [...], "paper", "ink", "bail", "impactFrame", "guideX" }.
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
    a = ap.parse_args()
    strikes, space, found = find(a.source)
    if not strikes:
        sys.exit(f"no strike sequences (folders 'Key…' with numbered PNGs) under {a.source}")
    out = os.path.join(ENGINE, "public", "clideo", "packs", a.name)
    os.makedirs(out, exist_ok=True)
    rel = lambda p: os.path.relpath(p, os.path.join(ENGINE, "public"))
    pack = {"fps": 30, "strikes": [], "space": [], "impactFrame": 2, "guideX": 0.41, "source": os.path.abspath(a.source)}
    for i, seq in enumerate(strikes):
        frames = []
        for j, f in enumerate(seq):
            dst = os.path.join(out, f"strike{i + 1}_{j + 1:02d}.png")
            ffmpeg("-i", f, "-vf", f"scale={a.width}:-1:flags=lanczos", dst)
            frames.append(rel(dst))
        pack["strikes"].append(frames)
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
    print(f"{len(pack['strikes'])} strike sequences ({', '.join(str(len(s)) for s in pack['strikes'])} frames), "
          f"space {len(pack['space'])}, {', '.join(k for k in ('paper', 'ink', 'bail') if k in pack)} → {out}/pack.json")
    print(f'Typewriter props: "pack": "clideo/packs/{a.name}/pack.json" (the composition reads it with staticFile)')


if __name__ == "__main__":
    main()
