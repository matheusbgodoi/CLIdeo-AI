#!/usr/bin/env python3
"""
Colour with the user's own LUT library (.cube files stay where they are; packs are licensed for use, not
redistribution). Two kinds, kept apart:
  - log LUTs: made for one camera's log profile (Apple Log, S-Log3, C-Log, D-Log, F-Log, N-Log, Samsung Log…):
    they convert that log footage to Rec.709 AND give it the look. Only on footage shot in that profile.
  - normal (Rec.709) LUTs: a look over footage that is already Rec.709 (most phone and screen recordings).

  lut.py index DIR [DIR ...]                 catalogue → $CLIDEO_LUT_LIB (default ~/.config/clideo/lut-library.json)
  lut.py list [--kind log|normal] [--camera apple]
  lut.py detect IN                           colour tags + how flat the picture is (a log hint, not a verdict)
  lut.py apply IN OUT --look NAME [--log CAMERA] [--strength 0.8] [--prores]
  lut.py compare IN OUT.png --look NAME [--log CAMERA] [--strength S] [--at SECONDS]   before | after still

--log CAMERA picks the log version of the look for that camera (apple, sony-slog3, sony-slog2, canon, dji, fuji,
nikon, samsung); without it the normal version is used. --strength mixes the graded picture over the original
(1 = the LUT as made). Video: H.264 CRF 14 tagged Rec.709 (or ProRes 422 HQ with --prores); audio is copied.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

LIB = os.environ.get("CLIDEO_LUT_LIB") or os.path.join(os.path.expanduser("~"), ".config", "clideo", "lut-library.json")
CAMERAS = {"apple": "apple", "iphone": "apple", "sony": "sony", "slog3": "sony-slog3", "slog2": "sony-slog2",
           "canon": "canon", "dji": "dji", "fuji": "fuji", "fujifilm": "fuji", "nikon": "nikon", "samsung": "samsung"}


def norm(s):
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def camera_of(path):
    parts = [p.lower() for p in path.split(os.sep)]
    cam = next((CAMERAS[p] for p in parts if p in CAMERAS), None)
    if cam == "sony":
        cam = "sony-slog3" if any("slog3" in p.replace("-", "") for p in parts) else "sony-slog2" if any("slog2" in p.replace("-", "") for p in parts) else "sony"
    if not cam:   # from the file name: Venice[iPhone], Warm_S25_ultra
        low = os.path.basename(path).lower()
        cam = next((v for k, v in CAMERAS.items() if k in low), None) or ("samsung" if "s25" in low else None)
    return cam


def look_of(fn):
    base = os.path.splitext(fn)[0]
    base = re.sub(r"\[.*?\]", "", base)
    base = re.sub(r"_?(s\d+_?ultra|slog\d|s-log\d|slg\d)$", "", base, flags=re.I)
    return base.strip(" _-")


def cube_size(path):
    try:
        with open(path, errors="ignore") as f:
            for line in f:
                if line.upper().startswith("LUT_3D_SIZE"):
                    return int(line.split()[1])
    except OSError:
        pass
    return None


def load(lib):
    try:
        return json.load(open(lib))
    except Exception:
        return {"version": 1, "roots": [], "items": []}


def index(dirs, lib):
    cat = load(lib)
    roots = sorted(set(cat.get("roots", []) + [os.path.abspath(d) for d in dirs]))
    items = []
    for root in roots:
        for dp, _, files in os.walk(root):
            for fn in sorted(files):
                if not fn.lower().endswith(".cube") or fn.startswith("._"):
                    continue
                path = os.path.join(dp, fn)
                rel = os.path.relpath(path, root)
                kind = "log" if re.search(r"(^|/)log(/|$)", rel.lower()) or camera_of(rel) else "normal"
                items.append({"look": look_of(fn), "kind": kind, "camera": camera_of(rel) if kind == "log" else None,
                              "size": cube_size(path), "path": path, "pack": os.path.basename(root)})
    os.makedirs(os.path.dirname(lib), exist_ok=True)
    json.dump({"version": 1, "roots": roots, "items": items}, open(lib, "w"), indent=1, ensure_ascii=False)
    looks = sorted({i["look"] for i in items})
    cams = sorted({i["camera"] for i in items if i["camera"]})
    print(f"{len(items)} LUTs from {len(roots)} folder(s) → {lib}\n  looks: {', '.join(looks)}\n  log cameras: {', '.join(cams)}")


def choose(look, log_camera, lib):
    items = load(lib)["items"]
    if not items:
        sys.exit(f"no LUT catalogue at {lib}: run `clideo lut index <folder>` first")
    want = norm(look)
    cam = CAMERAS.get(norm(log_camera), log_camera) if log_camera else None
    pool = [i for i in items if norm(i["look"]) == want] or [i for i in items if want in norm(i["look"])]
    if not pool:
        sys.exit(f"no look {look!r}; looks: {', '.join(sorted({i['look'] for i in items}))}")
    if cam:
        hit = [i for i in pool if i["kind"] == "log" and (i["camera"] == cam or (i["camera"] or "").startswith(cam))]
        if not hit:
            sys.exit(f"{look} has no log version for {log_camera}; cameras: {', '.join(sorted({i['camera'] for i in pool if i['camera']}))}")
        return hit[0]
    hit = [i for i in pool if i["kind"] == "normal"]
    if not hit:
        sys.exit(f"{look} exists only as log LUTs ({', '.join(sorted({i['camera'] for i in pool if i['camera']}))}): pass --log CAMERA")
    return hit[0]


def lut_filter(lut_path, strength, tmp):
    # filtergraph paths can't carry brackets/quotes/colons safely: work from a plain-named copy
    safe = os.path.join(tmp, "look.cube")
    shutil.copyfile(lut_path, safe)
    graded = f"lut3d=file={safe}:interp=tetrahedral"
    if strength >= 0.999:
        return f"{graded},format=yuv420p"
    return f"split[a][b];[b]{graded}[g];[a][g]blend=all_mode=normal:all_opacity={strength:.3f},format=yuv420p"


def apply(src, out, look, log_camera, strength, prores, lib):
    item = choose(look, log_camera, lib)
    with tempfile.TemporaryDirectory() as tmp:
        vf = lut_filter(item["path"], strength, tmp)
        video = (["-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le"] if prores
                 else ["-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", "-movflags", "+faststart"])
        if prores:
            vf = vf.replace("format=yuv420p", "format=yuv422p10le")
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", src, "-map", "0:v:0", "-map", "0:a?", "-vf", vf, *video,
               "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-c:a", "copy", out]
        subprocess.run(cmd, check=True)
    print(f"{out}  ← {item['look']} ({item['kind']}{', ' + item['camera'] if item['camera'] else ''}, strength {strength})")


def compare(src, out_png, look, log_camera, strength, at, lib):
    item = choose(look, log_camera, lib)
    with tempfile.TemporaryDirectory() as tmp:
        vf = lut_filter(item["path"], strength, tmp).replace(",format=yuv420p", "")
        graph = f"[0:v]split[o][x];[x]{vf}[g];[o]scale=iw/2:-2[o2];[g]scale=iw/2:-2[g2];[o2][g2]hstack"
        if strength < 0.999:   # the split/blend chain needs its own labels inside the bigger graph
            graph = (f"[0:v]split=3[o][a][b];[b]lut3d=file={os.path.join(tmp, 'look.cube')}:interp=tetrahedral[g0];"
                     f"[a][g0]blend=all_mode=normal:all_opacity={strength:.3f}[g];[o]scale=iw/2:-2[o2];[g]scale=iw/2:-2[g2];[o2][g2]hstack")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(at), "-i", src, "-filter_complex", graph, "-frames:v", "1", out_png], check=True)
    print(f"{out_png}  left: original · right: {item['look']} ({item['kind']}{', ' + item['camera'] if item['camera'] else ''})")


def detect(src):
    probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                       "stream=codec_name,pix_fmt,color_transfer,color_primaries,color_space,profile",
                                       "-of", "json", src], capture_output=True, text=True).stdout or "{}")
    s = (probe.get("streams") or [{}])[0]
    stats = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", "fps=1,scale=320:-2,signalstats,metadata=print:file=-",
                            "-t", "20", "-f", "null", "-"], capture_output=True, text=True).stdout
    def mean(key):
        v = [float(x) for x in re.findall(rf"lavfi.signalstats.{key}=([\d.]+)", stats)]
        return sum(v) / len(v) if v else None
    ylow, yhigh, sat = mean("YLOW"), mean("YHIGH"), mean("SATAVG")
    depth = 10 if "10" in (s.get("pix_fmt") or "") else 8
    scale = 4 if depth == 10 else 1
    spread = (yhigh - ylow) / scale if ylow is not None else None
    trc = s.get("color_transfer") or "unknown"
    flat = spread is not None and spread < 110 and (sat or 0) / scale < 14
    tagged_log = trc in ("log100", "log316")   # few cameras tag log; most write bt709 or nothing
    guess = ("log (tagged)" if tagged_log else
             "flat: log OR a low-contrast Rec.709 take — check the camera setting, or run `compare` with and without "
             "--log CAMERA: a log LUT on Rec.709 footage crushes and over-saturates (orange skin)" if flat else
             "Rec.709 / normal: use a normal look")
    print(json.dumps({"codec": s.get("codec_name"), "pix_fmt": s.get("pix_fmt"), "transfer": trc,
                      "primaries": s.get("color_primaries"), "lumaSpread8bit": round(spread, 1) if spread else None,
                      "saturation8bit": round(sat / scale, 1) if sat else None, "guess": guess}, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("index"); a.add_argument("dirs", nargs="+")
    a = sub.add_parser("list"); a.add_argument("--kind"); a.add_argument("--camera")
    a = sub.add_parser("detect"); a.add_argument("src")
    for name in ("apply", "compare"):
        a = sub.add_parser(name); a.add_argument("src"); a.add_argument("out")
        a.add_argument("--look", required=True); a.add_argument("--log", dest="log_camera"); a.add_argument("--strength", type=float, default=1.0)
        if name == "apply":
            a.add_argument("--prores", action="store_true")
        else:
            a.add_argument("--at", type=float, default=1.0)
    for p in sub.choices.values():
        p.add_argument("--lib", default=LIB)
    args = ap.parse_args()
    if args.cmd == "index":
        index(args.dirs, args.lib)
    elif args.cmd == "list":
        for i in load(args.lib)["items"]:
            if (args.kind and i["kind"] != args.kind) or (args.camera and (i["camera"] or "") .find(CAMERAS.get(args.camera, args.camera)) < 0):
                continue
            print(f"{i['look']:12s} {i['kind']:6s} {i['camera'] or '':11s} {i['path']}")
    elif args.cmd == "detect":
        detect(args.src)
    elif args.cmd == "apply":
        apply(args.src, args.out, args.look, args.log_camera, max(0.0, min(1.0, args.strength)), args.prores, args.lib)
    else:
        compare(args.src, args.out, args.look, args.log_camera, max(0.0, min(1.0, args.strength)), args.at, args.lib)
