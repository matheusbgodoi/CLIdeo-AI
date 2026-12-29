"""
Is the speaker's face safe in this video? Samples a finished reel (or a take), finds the faces and reports every
stretch where the main face is cut by the frame, sits under the platform's interface, or is covered by the captions.

  python faces.py VIDEO [--platform reels|tiktok|shorts|all|none] [--every 0.25] [--captions 920:1000|none]
                  [--plan PLAN.json] [--ignore 12.5-15,40-42] [--min-face 0.08] [--min-span 0.5]
                  [--json OUT.json] [--sheet OUT.jpg]

Prints JSON. Exit 0: safe, or no face to check. Exit 1: at least one unsafe span, each with a suggested fix.

What does not fail, on purpose (listed under "notes" where it matters):
- frames without a face, faces narrower than --min-face of the frame width, and --ignore ranges;
- a split layout: the eyes below the captions. They must still clear the bottom interface;
- something shorter than --min-span (a slide between two layouts);
- a cutaway: a person who does not look like the main speaker, on screen for less than 3 s in total;
- a second face beside the main one.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from facelib import (  # noqa: E402
    CAPTION_BAND, CAPTION_TOLERANCE, PLATFORMS, SAME_LOOK, UI_TOLERANCE, ZONES, detect, eye_point, face_limits,
    ffmpeg_threads, find_cuts, import_cv2, is_vertical, load_detections, parse_band, platform_name, probe, punch_in,
    safe_area, select_subject, shots_of)

CUTAWAY_S = 3.0          # a stranger on screen for less than this in total is b-roll
SECOND_FACE = 0.6        # another face at least this share of the main one's area is worth a note
CUT_SHARE = 0.03         # share of the face box that may lie outside the frame before it counts as cut
WORDS = {
    "cut": "cut by the edge of the frame",
    "top": "under the platform's top bar",
    "bottom": "under the platform's text at the bottom",
    "buttons": "under the platform's buttons",
    "side": "under the platform's side margin",
    "captions": "covered by the captions",
}


def problems_of(face, platform, band):
    """What is wrong with one face, in 1080x1920 pixels: {problem: depth}, and whether it is a split layout."""
    x, y, w, h = face["box"]
    x1, y1 = x + w, y + h
    found = {"cut": max(-x - CUT_SHARE * w, -y - CUT_SHARE * h, x1 - 1080 - CUT_SHARE * w, y1 - 1920 - CUT_SHARE * h)}
    split = False
    if band:
        split = eye_point(face)[1] >= band[1] + UI_TOLERANCE
        if not split:
            found["captions"] = min(y1 - band[0] - CAPTION_TOLERANCE, band[1] - UI_TOLERANCE - y)
    if platform != "none":
        zone = ZONES[platform]
        found["top"] = zone["top"] - UI_TOLERANCE - y
        found["bottom"] = (eye_point(face)[1] if split else y1) - zone["bottom"] - UI_TOLERANCE
        if y1 > zone["rail_top"] + UI_TOLERANCE:
            found["buttons"] = x1 - zone["rail_left"] - UI_TOLERANCE
        if zone["sides"]:
            found["side"] = max(zone["left"] - x, x1 - zone["right"]) - UI_TOLERANCE
    return {name: round(float(depth), 1) for name, depth in found.items() if depth > 0}, split


def scaled(face, sx, sy):
    x, y, w, h = face["box"]
    out = {"box": [x * sx, y * sy, w * sx, h * sy]}
    if face.get("eyes"):
        out["eyes"] = [[ex * sx, ey * sy] for ex, ey in face["eyes"]]
    return out


def captions_at(plan):
    """[(start, end)] seconds with words on screen, from a caption plan; None when there is no plan."""
    if plan is None:
        return None
    return [(b["words"][0]["startMs"] / 1000, b["words"][-1]["endMs"] / 1000 + 0.3) for b in plan["blocks"] if b["words"]]


def cutaways(det, chosen, spacing):
    """Shots whose face belongs to somebody seen only briefly: groups the shots by the colours of the main face."""
    people = []   # [look, seconds, [shot indices]]
    for index, (first, last) in enumerate(shots_of(det)):
        looks = [f["look"] for s, f in zip(det["samples"], chosen) if f and f.get("look") and first <= s["frame"] < last]
        if not looks:
            continue
        look, seconds = np.median(looks, axis=0), len(looks) * spacing
        match = max(people, key=lambda p: np.minimum(p[0], look).sum(), default=None)
        if match is not None and np.minimum(match[0], look).sum() >= SAME_LOOK:
            match[1] += seconds
            match[2].append(index)
        else:
            people.append([look, seconds, [index]])
    if not people:
        return set()
    speaker = max(people, key=lambda p: p[1])
    return {i for p in people if p is not speaker and p[1] < CUTAWAY_S for i in p[2]}


def group(marks, spacing):
    """Runs of samples in one shot that share a problem, joined over one clean sample."""
    spans = []
    for m in marks:
        last = spans[-1] if spans else None
        if last and last[-1]["shot"] == m["shot"] and m["time"] - last[-1]["time"] <= 2.2 * spacing:
            last.append(m)
        else:
            spans.append([m])
    return spans


def suggest(boxes, problems, area, platform):
    """How to make a span safe: a crop of this picture when one is enough, else what to change in the edit."""
    x, y, w, h = np.median(boxes, axis=0)
    if "cut" in problems:
        return {"text": "part of the face is outside the picture: crop the original take again "
                        f"(clideo reframe TAKE OUT.mp4 --platform {platform}) or lower the zoom here"}
    height, fit = punch_in([(x, y, w, h)], 1080, 1920, (1080, 1920), area, 2.0)
    if fit == "tight" or (fit == "safe" and area["captions"]):
        top, bottom = area["top"] * 1920, (area["captions"] or area["bottom"]) * 1920
        if h > bottom - top:
            scale = (bottom - top) / h
            return {"scale": round(scale, 2),
                    "text": f"the face is {round(h)} px tall and {round(bottom - top)} px are free: show the take at "
                            f"{scale:.2f}x its present size, move the captions, or use a split layout"}
        down = round(float(np.clip(y, top, bottom - h)) - y)
        return {"moveDown": down, "text": f"the take has to sit {abs(down)} px {'lower' if down > 0 else 'higher'} here; "
                f"clideo reframe TAKE OUT.mp4 --platform {platform} does it, and adds room over the head when there is none"}
    cw = height * 9 / 16
    bottom = area["captions"] if fit == "above-captions" else area["bottom"]
    cy = float(np.clip(np.clip(y - 0.22 * height, *face_limits(y, y + h, height, area["top"], bottom)), 0, 1920 - height))
    cx = float(np.clip(x + w / 2 - cw / 2, 0, 1080 - cw))
    zoom = 1920 / height
    return {"zoom": round(zoom, 3), "crop": {"x": round(cx), "y": round(cy), "w": round(cw), "h": round(height)},
            "text": f"punch in {zoom:.2f}x on the take here (crop {round(cw)}x{round(height)} at {round(cx)},{round(cy)} "
                    "of a 1080x1920 picture), before captions and graphics are drawn"}


def check(det, opts, plan):
    fps, W, H = det["fps_value"], det["width"], det["height"]
    platform, band, notes = opts.platform, opts.captions, []
    if platform != "none" and not is_vertical(W, H):
        platform, band = "none", None
        notes.append({"kind": "format", "why": f"{W}x{H} is not 9:16: only faces cut by the frame are checked"})
    sx, sy = (1080 / W, 1920 / H)
    spacing = opts.every
    chosen, _ = select_subject(det, "auto", 1.0, 1.0)
    shots, talking = shots_of(det), captions_at(plan)
    strangers = cutaways(det, chosen, spacing)
    starts = [a for a, _ in shots]
    marks, briefs, tiny, seen, safe = [], [], 0, 0, 0
    for sample, face in zip(det["samples"], chosen):
        if face is None:
            continue
        t = sample["frame"] / fps
        if any(a <= t <= b for a, b in opts.ignore):
            continue
        if face["box"][2] < opts.min_face * W:
            tiny += 1
            continue
        seen += 1
        shot = int(np.searchsorted(starts, sample["frame"], side="right")) - 1
        captions_on = band if talking is None or any(a <= t <= b for a, b in talking) else None
        big = scaled(face, sx, sy)
        found, split = problems_of(big, platform, captions_on)
        if split and platform != "none" and big["box"][1] + big["box"][3] > ZONES[platform]["bottom"] + UI_TOLERANCE:
            briefs.append({"shot": shot, "time": t, "frame": sample["frame"], "kind": "split-chin",
                           "why": "split layout: the chin reaches the platform's text at the bottom, the eyes do not"})
        for other in sample["faces"]:
            area = other["box"][2] * other["box"][3]
            if other is not face and area >= SECOND_FACE * face["box"][2] * face["box"][3]:
                bad, _ = problems_of(scaled(other, sx, sy), platform, captions_on)
                if bad:
                    briefs.append({"shot": shot, "time": t, "frame": sample["frame"], "kind": "second-face",
                                   "why": f"another face is {WORDS[max(bad, key=bad.get)]}"})
        if found:
            marks.append({"shot": shot, "time": t, "frame": sample["frame"], "problems": found, "box": big["box"]})
        else:
            safe += 1

    area = safe_area(platform, band)
    spans = []
    for run in group(marks, spacing):
        first, last = shots[run[0]["shot"]]
        depth = {}
        for m in run:
            for name, px in m["problems"].items():
                depth[name] = max(depth.get(name, 0), px)
        worst = max(run, key=lambda m: max(m["problems"].values()))
        start, end = run[0]["time"], min(run[-1]["time"] + spacing, last / fps)
        span = {"start": round(start, 2), "end": round(end, 2),
                "problems": {name: {"px": px, "why": WORDS[name]} for name, px in depth.items()},
                "worst": {"time": round(worst["time"], 2), "frame": worst["frame"], "box": [round(v) for v in worst["box"]]}}
        what = " and ".join(WORDS[name] for name in depth)
        if run[0]["shot"] in strangers:
            notes.append({**span, "kind": "cutaway", "why": f"a short shot of somebody else, {what}"})
        elif end - start < opts.min_span - 1e-6:
            notes.append({**span, "kind": "brief", "why": f"{what} for less than {opts.min_span} s"})
        else:
            span["fix"] = suggest([m["box"] for m in run], depth, area, platform) if area else \
                {"text": "part of the face is outside the picture: crop the original take again"}
            spans.append(span)
    for kind in ("split-chin", "second-face"):
        for run in group([b for b in briefs if b["kind"] == kind], spacing):
            notes.append({"kind": kind, "start": round(run[0]["time"], 2), "end": round(run[-1]["time"] + spacing, 2),
                          "why": run[0]["why"], "worst": {"time": round(run[0]["time"], 2), "frame": run[0]["frame"]}})
    for first, last in shots:
        inside = [(s["frame"] / fps, f is not None) for s, f in zip(det["samples"], chosen) if first <= s["frame"] < last]
        if 0.3 <= np.mean([ok for _, ok in inside] or [0]) < 1:
            for run in group([{"shot": 0, "time": t} for t, ok in inside if not ok], spacing):
                if run[-1]["time"] - run[0]["time"] >= 1.0:
                    notes.append({"kind": "lost", "start": round(run[0]["time"], 2), "end": round(run[-1]["time"] + spacing, 2),
                                  "why": "no face found here in a shot that has one: turned away, covered, or outside the picture. Look at it"})
    if tiny:
        notes.append({"kind": "tiny", "why": f"{tiny} samples with a face narrower than {opts.min_face:g} of the frame were not checked"})
    notes.sort(key=lambda n: n.get("start", -1))
    total = max(1, len(det["samples"]))
    return {
        "video": det.get("source"), "platform": platform, "captions": band, "verdict": "fail" if spans else "pass" if seen else "no-face",
        "duration": round(det["frames"] / fps, 2), "samples": len(det["samples"]),
        "faceSeenPct": round(100 * seen / total, 1), "safePct": round(100 * safe / max(1, seen), 1),
        "spans": spans, "notes": notes,
    }


# ---------------------------------------------------------------- contact sheet

def sheet(video, det, report, out, tiles=20, width=270):
    """The worst frame of every span and note, then frames spread over the video, with the zone drawn on them."""
    cv2 = import_cv2()
    label = {s["worst"]["frame"]: ("FAIL", "+".join(s["problems"])) for s in report["spans"][:12]}
    for n in report["notes"]:
        if "worst" in n and len(label) < 16:
            label.setdefault(n["worst"]["frame"], ("note", n["kind"]))
    frames = [s["frame"] for s in det["samples"]]
    spread = np.linspace(0, len(frames) - 1, min(tiles, len(frames))).round().astype(int)
    picks = sorted(set(label) | {frames[i] for i in spread[:max(4, tiles - len(label))]})
    height = round(width * det["height"] / det["width"] / 2) * 2
    chosen = "+".join(f"eq(n\\,{f})" for f in picks)
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", *ffmpeg_threads(), "-i", str(video), "-map", "0:v:0", "-vf",
         f"fps={det['fps']},select='{chosen}',scale={width}:{height}", "-fps_mode", "passthrough", "-f", "rawvideo",
         "-pix_fmt", "bgr24", "-"], capture_output=True, check=True).stdout
    pictures = np.frombuffer(raw, np.uint8).reshape(-1, height, width, 3)
    faces = {s["frame"]: s["faces"] for s in det["samples"]}
    k = width / det["width"]
    cells = []
    for frame, picture in zip(picks, pictures):
        cell = draw_zone(picture.copy(), report["platform"], report["captions"])
        t = frame / det["fps_value"]
        unsafe = next((s for s in report["spans"] if s["start"] - 0.01 <= t < s["end"]), None)
        state, text = label.get(frame) or (("FAIL", "+".join(unsafe["problems"])) if unsafe else ("ok", ""))
        colour = {"FAIL": (40, 40, 255), "note": (0, 200, 255), "ok": (90, 220, 90)}[state]
        for face in faces[frame]:
            x, y, w, h = (round(v * k) for v in face["box"])
            cv2.rectangle(cell, (x, y), (x + w, y + h), colour, 2)
        bar = np.full((24, width, 3), 24, np.uint8)
        cv2.putText(bar, f"{t:.2f}s {'' if state == 'ok' else state} {text}", (6, 17),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.42, colour, 1, cv2.LINE_AA)
        cells.append(np.vstack([bar, cell]))
    columns = 5
    while len(cells) % columns:
        cells.append(np.zeros_like(cells[0]))
    rows = [np.hstack(cells[i:i + columns]) for i in range(0, len(cells), columns)]
    if not cv2.imwrite(str(out), np.vstack(rows)):
        sys.exit(f"cannot write {out}")


def draw_zone(picture, platform, band):
    H, W = picture.shape[:2]
    px, py = (lambda v: round(v * W / 1080)), (lambda v: round(v * H / 1920))

    def tint(x0, y0, x1, y1, colour):
        part = picture[py(y0):py(y1), px(x0):px(x1)]
        part[:] = (part * 0.65 + np.array(colour) * 0.35).astype(np.uint8)

    if platform != "none":
        z = ZONES[platform]
        tint(0, 0, 1080, z["top"], (40, 40, 230))
        tint(0, z["bottom"], 1080, 1920, (40, 40, 230))
        tint(z["rail_left"], z["rail_top"], 1080, z["bottom"], (40, 40, 230))
        if z["sides"]:
            tint(0, z["top"], z["left"], z["bottom"], (40, 40, 230))
            tint(z["right"], z["top"], 1080, max(z["top"], z["rail_top"]), (40, 40, 230))
    if band:
        tint(48, band[0], 1032, band[1], (0, 210, 255))
    return picture


# ---------------------------------------------------------------- CLI

def ranges(value):
    out = []
    for part in filter(None, value.split(",")):
        a, b = (float(v) for v in part.split("-"))
        out.append((a, b))
    return out


def parse_args(argv=None):
    ap = argparse.ArgumentParser(description="Check that the speaker's face stays in the safe zone of a finished video.")
    ap.add_argument("video", nargs="?", help="the finished video (not needed with --detections)")
    ap.add_argument("--platform", type=platform_name, metavar="|".join(PLATFORMS), help="default: the plan's safeZone, else reels")
    ap.add_argument("--captions", metavar="TOP:BOTTOM|none", help="caption band in 1080x1920 pixels (default 920:1000, "
                                                                  "or the plan's baseline); none when the video has no captions")
    ap.add_argument("--plan", help="caption plan: gives the platform, the caption baseline and when captions are on screen")
    ap.add_argument("--every", type=float, default=0.25, help="seconds between samples; every source cut is sampled too")
    ap.add_argument("--ignore", type=ranges, default=[], help="deliberate exceptions, seconds: 12.5-15,40-42")
    ap.add_argument("--min-face", type=float, default=0.08, help="ignore faces narrower than this share of the frame width")
    ap.add_argument("--min-span", type=float, default=0.5, help="shorter problems are notes, not failures (seconds)")
    ap.add_argument("--min-score", type=float, default=0.7, help="YuNet confidence threshold")
    ap.add_argument("--json", help="also write the report here")
    ap.add_argument("--sheet", help="write a contact sheet with the zone drawn (.jpg or .png)")
    ap.add_argument("--detections", help="use these detections instead of running the model")
    ap.add_argument("--save-detections", help="also write the raw detections JSON here")
    args = ap.parse_args(argv)
    if not args.detections and not args.video:
        ap.error("VIDEO is required")
    if args.video and not Path(args.video).is_file():
        ap.error(f"no such file: {args.video}")
    if args.sheet and not args.video:
        ap.error("--sheet needs VIDEO")
    if args.every <= 0:
        ap.error("--every must be positive")
    plan = json.loads(Path(args.plan).read_text()) if args.plan else None
    if args.platform is None:
        args.platform = platform_name((plan or {}).get("safeZone", "reels"))
    try:
        if args.captions is not None:
            args.captions = parse_band(args.captions)
        else:
            baseline = ((plan or {}).get("anchor") or {}).get("baselineY")
            args.captions = (baseline - (CAPTION_BAND[1] - CAPTION_BAND[0]), baseline) if baseline else CAPTION_BAND
    except ValueError as error:
        ap.error(str(error))
    return args, plan


def main(argv=None):
    args, plan = parse_args(argv)
    if args.detections:
        det = load_detections(args.detections)
    else:
        info = probe(args.video)
        det = detect(args.video, info, 1 / args.every, args.min_score, find_cuts(args.video, info), speech=False)
    if args.save_detections:
        Path(args.save_detections).write_text(json.dumps(det))
    report = check(det, args, plan)
    if args.sheet and det["samples"]:
        sheet(args.video, det, report, args.sheet)
        report["sheet"] = args.sheet
    text = json.dumps(report, indent=1)
    if args.json:
        Path(args.json).write_text(text)
    print(text)
    if report["verdict"] == "no-face":
        print("faces: no face was checked in this video", file=sys.stderr)
    for s in report["spans"]:
        print(f"UNSAFE {s['start']:.2f}-{s['end']:.2f} s: face {' and '.join(p['why'] for p in s['problems'].values())}. "
              f"{s['fix']['text']}", file=sys.stderr)
    sys.exit(1 if report["spans"] else 0)


if __name__ == "__main__":
    main()
