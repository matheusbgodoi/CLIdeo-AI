#!/usr/bin/env python3
"""
Reframe a talking-head take into a vertical crop that follows the speaker like a camera operator: still
while the head moves a little, eased pans when the speaker really moves, the whole face kept inside the
platform's safe area and above the captions. A source cut starts a new framing instead of a pan.

  python reframe.py IN OUT.mp4 [--aspect 9:16|4:5|1:1] [--platform reels|tiktok|shorts|all|none]
                    [--zoom auto|Z] [--max-zoom 2.0] [--face-y 0.38] [--captions 920:1000|none]
                    [--subject auto|largest|center|left|right|speaking] [--size native|WxH]
                    [--smooth 0.35] [--deadzone PX] [--hold 1.0] [--bridge 4.0] [--detect-fps 5]
                    [--path PATH.json] [--path-only] [--from-path PATH.json]
                    [--detections DET.json] [--save-detections DET.json]

Pipeline (each step writes JSON the agent can inspect or edit):
1. detect   source cuts, then YuNet faces on every K-th frame, K = fps / --detect-fps (facelib.py).
2. select   one subject per shot: tracks faces across samples and switches only when another face scores
            1.25x better for --switch-after seconds. A person recognised after a cut is kept.
3. path     per shot: a punch-in when the whole face needs one to be safe, then a per-frame crop (top-left,
            source pixels): dead-zone holds, a zero-phase Gaussian of --smooth seconds that turns steps into
            eased pans, then a clamp that keeps the face safe. Lost face: hold the last framing until the
            face is back (--bridge), else after --hold seconds ease to the centre.
4. render   decode every frame (fps filter = constant frame count), sub-pixel crop + scale,
            pipe to libx264 (CRF 16), copy the audio stream aligned to the video start.

Modes: --path-only stops after 3; --from-path renders an edited path (per-frame "x"/"y"
arrays, or "keys": [{"frame", "x", "y"}] eased between keys); --detections reuses saved
(or hand-written) detections instead of running the model.
Needs ffmpeg/ffprobe, numpy and opencv-python-headless (the CLIdeo venv, `clideo setup`).
"""
import argparse
import bisect
import json
import math
import subprocess
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from facelib import (  # noqa: E402
    CAPTION_TOLERANCE, PLAN_SLACK, PLATFORM_ALIASES, PLATFORMS, UI_TOLERANCE, detect, eye_point, face_limits,
    ffmpeg_threads, find_cuts, import_cv2, load_detections, parse_band, platform_name, probe, punch_in, safe_area,
    select_subject, shots_of)

NOISE_SIGMA_S = 0.15         # denoise the detector before the dead zone
MIN_HOLD_S = 0.5             # shorter holds become follow segments (continuous motion)
EXCURSION_S = 0.7            # leaving the dead zone for less than this does not end a hold
CLAMP_SIGMA_S = 0.08         # soften the corners the keep-in-frame clamp introduces
HEADROOM = 0.75              # share of the platform's top bar that may be filled above a take with no room over the head
SAME_ZOOM = 1.10             # neighbouring shots whose zooms differ by less than this share one


# ---------------------------------------------------------------- 3. path

def gaussian(values, sigma):
    """Zero-phase Gaussian smoothing (no lag), edges extended."""
    if sigma < 0.5:
        return values.copy()
    radius = int(3 * sigma + 0.5)
    k = np.exp(-0.5 * (np.arange(-radius, radius + 1) / sigma) ** 2)
    k /= k.sum()
    return np.convolve(np.pad(values, radius, mode="edge"), k, mode="valid")


def dead_zone_intent(target, deadzone, min_hold, excursion):
    """Piecewise path: constant over holds, the target elsewhere (follow segments).

    A hold starts where the target stays within 2*deadzone for min_hold frames and lasts
    while it stays within +-deadzone of the anchor; excursions shorter than `excursion`
    frames (a lean, a gesture) do not end it. The anchor is the median of the hold."""
    intent = target.copy()
    holds, a, n = [], 0, len(target)
    while a < n:
        window = target[a:a + min_hold]
        if len(window) < min_hold or window.max() - window.min() > 2 * deadzone:
            a += 1  # moving: follow
            continue
        anchor = (window.max() + window.min()) / 2
        b, out_since = a + min_hold, None
        while b < n:
            if abs(target[b] - anchor) <= deadzone:
                out_since = None
            elif out_since is None:
                out_since = b
            elif b - out_since >= excursion:
                break
            b += 1
        end = b if out_since is None else out_since
        intent[a:end] = np.median(target[a:end])
        holds.append((a, end))
        a = end
    return intent, holds


def crop_size(W, H, aspect, zoom):
    aw, ah = (float(v) for v in aspect.split(":"))
    ch = H / zoom
    cw = ch * aw / ah
    if cw > W:
        cw, ch = W, W * ah / aw
    even = lambda v: max(2, int(round(v / 2)) * 2)
    return even(cw), even(ch)


def share_zoom(shots):
    """Neighbouring shots that need nearly the same crop get the tighter of the two: no tiny size jump at the cut."""
    for a, b in [*zip(shots, shots[1:]), *reversed([*zip(shots, shots[1:])])]:
        if None in (a["height"], b["height"]):
            continue
        low, high = sorted((a["height"], b["height"]))
        if high / low < SAME_ZOOM and "tight" not in (a["fit"], b["fit"]):
            a["height"] = b["height"] = low


def shot_path(det, chosen, first, last, crop, fit, area, opts, deadzone, headroom):
    """Crop positions of one shot (frames first..last-1). y may go down to -headroom (a share of the crop)."""
    W, H, fps, n = det["width"], det["height"], det["fps_value"], last - first
    cw, ch = crop
    centre, highest = ((W - cw) / 2, (H - ch) / 2), -headroom * ch
    inside = [i for i, s in enumerate(det["samples"]) if first <= s["frame"] < last]
    frames = [det["samples"][i]["frame"] for i in inside]
    faces = [chosen[i] for i in inside]
    seen_at = [i for i, f in enumerate(faces) if f is not None]
    if not seen_at:
        return np.full(n, centre[0]), np.full(n, centre[1]), 0

    # which part of the output the face must stay in, per axis: (near edge, far edge, tolerance of each)
    window = None
    if area:
        ui, captions = PLAN_SLACK * UI_TOLERANCE / 1920, PLAN_SLACK * CAPTION_TOLERANCE / 1920
        above = fit == "above-captions"
        bottom = area["captions"] if above else area["bottom"]
        window = {"y": (area["top"], bottom, ui, captions if above else ui)}

        def beside(y, face_bottom):
            """The x window of a face whose bottom lands at this height: narrower next to the button rail."""
            low = (face_bottom - np.clip(y, highest, H - ch)) / ch > area["rail_top"]
            return area["left"], np.where(low, area["rail_left"], area["right"]), ui, ui

    # per-sample target in crop coordinates: face centred, eye line at face_y unless the whole face needs another height
    hold_lost = opts.hold + 3 * opts.smooth   # the zero-phase easing starts ~3 sigma before a change
    tx, ty, boxes, real = [], [], [], []
    for i, frame in enumerate(frames):
        face, is_real, t = faces[i], faces[i] is not None, frame / fps
        if face is None:
            k = bisect.bisect_left(seen_at, i)
            before = seen_at[k - 1] if k > 0 else None
            after = seen_at[k] if k < len(seen_at) else None
            lost_for = (t - frames[before] / fps) if before is not None else math.inf
            back_in = (frames[after] / fps - t) if after is not None else math.inf
            if before is not None and (lost_for <= hold_lost or lost_for + back_in <= opts.bridge):
                face = faces[before]          # hold the last framing; if the face returns soon, ease straight to it
            elif before is None and back_in <= opts.bridge:
                face = faces[after]           # the face appears shortly after the start of the shot
        if face is None:
            tx.append(centre[0]), ty.append(centre[1]), boxes.append((W / 2, H / 2, 0.0, 0.0)), real.append(False)
            continue
        ex, ey = eye_point(face)
        x, y = ex - cw / 2, ey - opts.face_y * ch
        if window:
            bx, by, bw, bh = face["box"]
            lo, hi = face_limits(by, by + bh, ch, *window["y"])
            y = float(np.clip(y, lo, hi))
            if y < 0:                         # above the source: no more added picture than the face needs
                y = float(max(lo, min(0.0, hi)))
            x = float(np.clip(x, *face_limits(bx, bx + bw, cw, *beside(y, by + bh))))
        tx.append(x), ty.append(y), boxes.append(tuple(face["box"])), real.append(is_real)

    idx = np.arange(first, last, dtype=float)
    interp = lambda v: np.interp(idx, frames, v)
    bx, by, bw, bh = (interp(v) for v in np.array(boxes, float).T)
    # a frame counts as "face seen" when its nearest sample saw the subject
    nearest = np.clip(np.searchsorted(frames, idx), 0, len(frames) - 1)
    seen = np.array(real)[nearest]

    noise, smooth = NOISE_SIGMA_S * fps, opts.smooth * fps
    min_hold, excursion = max(2, int(round(MIN_HOLD_S * fps))), int(round(EXCURSION_S * fps))
    out, hold_count = [], 0
    for axis, target, edge, size, span, full in (("y", interp(ty), by, bh, ch, H), ("x", interp(tx), bx, bw, cw, W)):
        limit, floor = full - span, highest if axis == "y" else 0.0
        if limit <= floor:
            out.append(np.zeros(n))
            continue
        if n < min_hold:
            intent, holds = np.full(n, np.median(target)), [(0, n)]
        else:
            intent, holds = dead_zone_intent(gaussian(target, noise), deadzone, min_hold, excursion)
        hold_count = max(hold_count, len(holds))
        # zero-phase on purpose: a delayed (reactive) ease lagged ~90 px behind a walking
        # speaker and needed the keep-in-frame clamp to snap the frame on fast moves
        path = gaussian(intent, smooth)
        if window:
            near, far, near_slack, far_slack = window["y"] if axis == "y" else beside(out[0], by + bh)
            lo, hi = face_limits(edge, edge + size, span, near - near_slack, far + far_slack, near_slack, far_slack)
        else:   # no platform zone: a tenth of a face of air on each side
            lo, hi = face_limits(edge - 0.1 * size, edge + 1.1 * size, span, 0.0, 1.0)
        clamped = np.where(seen, np.clip(path, lo, hi), path)
        if np.any(clamped != path):
            path = gaussian(clamped, CLAMP_SIGMA_S * fps)
            # the softened corners may lag behind a very fast move: never let them cut the face
            path = np.where(seen, np.clip(path, *face_limits(edge, edge + size, span, 0.0, 1.0)), path)
        out.append(np.clip(path, floor, limit))
    return out[1], out[0], hold_count


def build_path(det, opts):
    W, H, fps, n = det["width"], det["height"], det["fps_value"], det["frames"]
    auto = opts.zoom == "auto"
    full = crop_size(W, H, opts.aspect, 1.0 if auto else opts.zoom)
    area = safe_area(opts.platform, opts.captions) if opts.aspect == "9:16" else None
    chosen, switches = select_subject(det, opts.subject, opts.hold, opts.switch_after)

    shots = []
    for first, last in shots_of(det):
        boxes = [f["box"] for s, f in zip(det["samples"], chosen) if f is not None and first <= s["frame"] < last]
        shot = {"from": first, "to": last, "height": None, "fit": "no-face"}
        if boxes:
            limit = opts.max_zoom if auto else 1.0
            shot["height"], shot["fit"] = punch_in(boxes, W, H, full, area, limit) if area else (full[1], "in-frame")
            if area and opts.fill and shot["fit"] != ("above-captions" if opts.captions else "safe"):
                # no room above the head: when that is what is missing, add some under the platform's top bar
                headroom = HEADROOM * area["top"]
                height, fit = punch_in(boxes, W, H, full, area, limit, headroom)
                if fit != shot["fit"]:
                    shot.update(height=height, fit=fit, headroom=headroom)
                    shot["head"] = [round(min(b[0] - 0.4 * b[2] for b in boxes)), round(max(b[0] + 1.4 * b[2] for b in boxes))]
        shots.append(shot)
    share_zoom(shots)

    x, y, holds = [], [], 0
    for shot in shots:
        height = shot.pop("height") or full[1]
        even = lambda v: max(2, int(v / 2) * 2)
        cw, ch = full if height >= full[1] - 1 else (even(height * full[0] / full[1]), even(height))
        shot["crop"] = {"w": cw, "h": ch}
        shot["zoom"] = round(H / ch, 3)
        deadzone = opts.deadzone if opts.deadzone is not None else round(0.10 * cw)
        sx, sy, count = shot_path(det, chosen, shot["from"], shot["to"], (cw, ch), shot["fit"], area, opts, deadzone,
                                  shot.get("headroom", 0.0))
        x.append(sx), y.append(sy)
        holds += count
    x, y = np.concatenate(x), np.concatenate(y)
    widest = max((s["crop"] for s in shots), key=lambda c: c["h"])
    return {
        "version": 2, "source": det.get("source"), "width": W, "height": H,
        "fps": det["fps"], "fps_value": fps, "frames": n,
        "crop": widest, "output": output_size(opts.size or "native", widest["w"], widest["h"]), "shots": shots,
        "options": {"aspect": opts.aspect, "platform": opts.platform, "captions": opts.captions, "face_y": opts.face_y,
                    "zoom": opts.zoom, "max_zoom": opts.max_zoom, "smooth": opts.smooth, "deadzone": opts.deadzone,
                    "hold": opts.hold, "bridge": opts.bridge, "subject": opts.subject, "switch_after": opts.switch_after},
        "subject_switches": switches,
        "stats": path_stats(det, chosen, x, y, shots, fps, area, holds),
        "x": [round(float(v), 2) for v in x], "y": [round(float(v), 2) for v in y],
    }


def output_size(size, cw, ch):
    if size == "native":
        return {"w": cw, "h": ch}
    w, h = (int(v) for v in size.lower().split("x"))
    return {"w": w, "h": h}


def shot_at(shots, frame):
    return shots[max(0, bisect.bisect_right([s["from"] for s in shots], frame) - 1)]


def path_stats(det, chosen, x, y, shots, fps, area, holds):
    dx, dy = np.abs(np.diff(x)), np.abs(np.diff(y))
    for s in shots[1:]:   # the jump at a source cut is not camera motion
        dx[s["from"] - 1] = dy[s["from"] - 1] = 0
    moving = (dx > 0.05) | (dy > 0.05)
    outside = clipped = safe = clear = total = 0
    eyes = []
    for sample, face in zip(det["samples"], chosen):
        if face is None or sample["frame"] >= len(x):
            continue
        f = sample["frame"]
        crop = shot_at(shots, f)["crop"]
        cw, ch = crop["w"], crop["h"]
        bx, by, bw, bh = face["box"]
        ex, ey = eye_point(face)
        x0, y0, x1, y1 = (bx - x[f]) / cw, (by - y[f]) / ch, (bx + bw - x[f]) / cw, (by + bh - y[f]) / ch
        total += 1
        outside += not (0 <= (ex - x[f]) / cw <= 1 and 0 <= (ey - y[f]) / ch <= 1)
        clipped += x0 < 0 or y0 < 0 or x1 > 1 or y1 > 1
        eyes.append((ey - y[f]) / ch)
        if area:
            slack = UI_TOLERANCE / 1920 + 1e-6
            right = area["rail_left"] if y1 > area["rail_top"] else area["right"]
            safe += (y0 >= area["top"] - slack and y1 <= area["bottom"] + slack
                     and x0 >= area["left"] - slack and x1 <= right + slack)
            clear += area["captions"] is None or y1 <= area["captions"] + CAPTION_TOLERANCE / 1920 + 1e-6
    share = lambda count: round(100 * float(count) / max(1, total), 2)
    stats = {
        "samples": len(det["samples"]),
        "source_cuts": len(shots) - 1,
        "subject_seen_pct": round(100 * total / max(1, len(det["samples"])), 1),
        "eye_outside_crop_pct": share(outside),
        "face_box_clipped_pct": share(clipped),
        "still_frames_pct": round(100 * (1 - float(moving.mean())), 1) if len(moving) else 100.0,
        "max_speed_px_s": round(float(max(dx.max(initial=0), dy.max(initial=0)) * fps), 1),
        "holds": holds,
    }
    if eyes:
        p5, p50, p95 = (float(v) for v in np.percentile(eyes, [5, 50, 95]))
        stats["eye_line_pct_of_height"] = {"p5": round(100 * p5, 1), "p50": round(100 * p50, 1), "p95": round(100 * p95, 1)}
        if area:
            stats["face_in_safe_zone_pct"] = share(safe)
            stats["face_above_captions_pct"] = share(clear)
    return stats


def load_path(file):
    path = json.loads(Path(file).read_text())
    if "x" not in path:  # hand-written keyframes, eased between keys
        keys = sorted(path["keys"], key=lambda k: k["frame"])
        n = path["frames"]
        x, y = np.zeros(n), np.zeros(n)
        for i in range(n):
            nxt = next((j for j, k in enumerate(keys) if k["frame"] >= i), len(keys) - 1)
            a, b = keys[max(0, nxt - 1)], keys[nxt]
            span = b["frame"] - a["frame"]
            u = 0.0 if span <= 0 else min(1.0, max(0.0, (i - a["frame"]) / span))
            e = (1 - math.cos(math.pi * u)) / 2
            x[i], y[i] = a["x"] + e * (b["x"] - a["x"]), a["y"] + e * (b["y"] - a["y"])
        path["x"], path["y"] = x.tolist(), y.tolist()
    path.setdefault("shots", [{"from": 0, "to": path["frames"], "crop": path["crop"]}])
    return path


# ---------------------------------------------------------------- 4. render

MP4_AUDIO = {"aac", "mp3", "alac", "ac3", "eac3", "opus", "flac"}


def render(src, out, path, info, crf, preset):
    cv2 = import_cv2()
    W, H = path["width"], path["height"]
    ow, oh = path["output"]["w"], path["output"]["h"]
    crops = [None] * len(path["x"])
    for shot in path["shots"]:
        crops[shot["from"]:shot["to"]] = [(shot["crop"]["w"], shot["crop"]["h"])] * (shot["to"] - shot["from"])
    heads = {}   # frame -> columns the head covers, for the picture added above it
    for shot in path["shots"]:
        if shot.get("head"):
            heads.update(dict.fromkeys(range(shot["from"], shot["to"]), shot["head"]))
    xs, ys = np.asarray(path["x"], float), np.asarray(path["y"], float)
    dec = subprocess.Popen(
        ["ffmpeg", "-v", "error", *ffmpeg_threads(), "-i", str(src), "-map", "0:v:0", "-vf", f"fps={path['fps']}",
         "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    audio = info["audio"]
    first = min(info["video_start"], audio["start"]) if audio else info["video_start"]
    enc_cmd = ["ffmpeg", "-v", "error", "-y",
               "-itsoffset", f"{info['video_start'] - first:.6f}",
               "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{ow}x{oh}", "-framerate", path["fps"], "-i", "-"]
    if audio:
        enc_cmd += ["-i", str(src), "-map", "0:v", "-map", "1:a:0",
                    *(["-c:a", "copy"] if audio["codec"] in MP4_AUDIO else ["-c:a", "aac", "-b:a", "320k"])]
    enc_cmd += ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
                "-c:v", "libx264", *ffmpeg_threads(), "-crf", str(crf), "-preset", preset, "-profile:v", "high",
                "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                "-movflags", "+faststart", str(out)]
    enc = subprocess.Popen(enc_cmd, stdin=subprocess.PIPE)
    size, count = W * H * 3, 0
    interp = cv2.INTER_CUBIC
    while True:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        frame = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
        i = min(count, len(xs) - 1)  # decoder gave a frame more than probed: hold the last crop
        cw, ch = crops[i]
        y = ys[i]
        if y < 0:
            pad = math.ceil(-y) + 2
            frame, y = add_headroom(cv2, frame, pad, heads.get(i)), y + pad
        enc.stdin.write(crop_frame(cv2, frame, xs[i], y, cw, ch, ow, oh, ow / cw, interp).tobytes())
        count += 1
    enc.stdin.close()
    dec.wait()
    if enc.wait() != 0:
        sys.exit("encoder failed")
    return count


def add_headroom(cv2, frame, pad, head):
    """Continue the top edge of the picture upwards, softer the further it goes. The columns of a head that
    touches the edge are bridged with the wall on both sides, so the hair is not smeared."""
    edge = frame[:4].mean(axis=0, keepdims=True).astype(np.float32)
    if head:
        a, b = max(0, int(head[0])), min(frame.shape[1] - 1, int(head[1]))
        left, right = edge[0, a if a > 0 else b], edge[0, b if b < frame.shape[1] - 1 else a]
        u = np.linspace(0, 1, b - a + 1, dtype=np.float32)[:, None]
        edge[0, a:b + 1] = left * (1 - u) + right * u
    edge = cv2.GaussianBlur(edge, (0, 0), 3)
    wide = cv2.GaussianBlur(edge, (0, 0), frame.shape[1] / 40)
    mix = np.linspace(1, 0, pad, dtype=np.float32)[:, None, None] ** 0.5
    return np.vstack([(wide * mix + edge * (1 - mix)).round().astype(np.uint8), frame])


def crop_frame(cv2, frame, x, y, cw, ch, ow, oh, s, interp):
    """Sub-pixel crop at (x, y) of size cw x ch, scaled to ow x oh."""
    if s < 1.0:  # downscale: area-filter an integer window first (no aliasing), then shift
        x0, y0 = int(math.floor(x)), int(math.floor(y))
        x1, y1 = min(frame.shape[1], int(math.ceil(x + cw)) + 1), min(frame.shape[0], int(math.ceil(y + ch)) + 1)
        window = cv2.resize(frame[y0:y1, x0:x1], (max(1, round((x1 - x0) * s)), max(1, round((y1 - y0) * s))),
                            interpolation=cv2.INTER_AREA)
        m = np.float32([[1, 0, -(x - x0) * s], [0, 1, -(y - y0) * s]])
        return cv2.warpAffine(window, m, (ow, oh), flags=interp, borderMode=cv2.BORDER_REPLICATE)
    x0, y0 = int(math.floor(x)), int(math.floor(y))
    if x == x0 and y == y0 and s == 1.0:
        return np.ascontiguousarray(frame[y0:y0 + ch, x0:x0 + cw])
    pad = 2
    xa, ya = max(0, x0 - pad), max(0, y0 - pad)
    window = frame[ya:min(frame.shape[0], y0 + ch + pad + 1), xa:min(frame.shape[1], x0 + cw + pad + 1)]
    m = np.float32([[s, 0, -(x - xa) * s], [0, s, -(y - ya) * s]])
    return cv2.warpAffine(window, m, (ow, oh), flags=interp, borderMode=cv2.BORDER_REPLICATE)


# ---------------------------------------------------------------- CLI

def parse_args(argv=None):
    ap = argparse.ArgumentParser(description="Vertical reframe that follows the face and keeps it in the safe zone.")
    ap.add_argument("input", nargs="?", help="the take (not needed with --detections --path-only)")
    ap.add_argument("output", nargs="?", help="output .mp4 (not needed with --path-only)")
    ap.add_argument("--aspect", default="9:16", help="crop aspect W:H (9:16, 4:5, 1:1)")
    ap.add_argument("--platform", default="reels", type=platform_name, metavar="|".join(PLATFORMS),
                    help="whose interface the face must stay clear of (9:16 only; also " + ", ".join(PLATFORM_ALIASES) + ")")
    ap.add_argument("--captions", default="920:1000", type=parse_band, metavar="TOP:BOTTOM|none",
                    help="caption band in 1080x1920 pixels; the face stays above it when the take allows")
    ap.add_argument("--face-y", type=float, default=0.38,
                    help="wished eye line as a fraction of the output height; the safe area comes first")
    ap.add_argument("--zoom", default="auto", type=lambda v: v if v == "auto" else float(v),
                    help="auto (default: punch in per shot only when the face needs it) or a number: "
                         "crop height = source height / zoom")
    ap.add_argument("--max-zoom", type=float, default=2.0, help="the tightest punch-in --zoom auto may choose")
    ap.add_argument("--smooth", type=float, default=0.35, help="pan easing, Gaussian sigma in seconds")
    ap.add_argument("--deadzone", type=float, help="source px the target may move without moving the frame "
                                                    "(default 10%% of the crop width)")
    ap.add_argument("--hold", type=float, default=1.0, help="seconds to hold the framing on a lost face")
    ap.add_argument("--bridge", type=float, default=4.0,
                    help="a face lost for up to this many seconds inside a shot keeps its framing until it is back")
    ap.add_argument("--no-fill", dest="fill", action="store_false",
                    help="never add picture above a take that has no room over the head")
    ap.add_argument("--no-cuts", action="store_true", help="treat the source as one shot")
    ap.add_argument("--detect-fps", type=float, default=5.0)
    ap.add_argument("--min-score", type=float, default=0.7, help="YuNet confidence threshold")
    ap.add_argument("--subject", choices=["auto", "largest", "center", "left", "right", "speaking"], default="auto")
    ap.add_argument("--switch-after", type=float, default=1.0,
                    help="seconds another face must keep winning before the subject changes")
    ap.add_argument("--size", help="native (crop pixels, default) or WxH, e.g. 1080x1920; "
                                    "with --from-path it overrides the path's output size")
    ap.add_argument("--crf", type=int, default=16)
    ap.add_argument("--preset", default="medium")
    ap.add_argument("--path", help="where to write the crop path JSON (default OUT.reframe.json)")
    ap.add_argument("--path-only", action="store_true", help="write the path, do not render")
    ap.add_argument("--from-path", help="render this (edited) path JSON instead of analysing")
    ap.add_argument("--detections", help="use these detections instead of running the model")
    ap.add_argument("--save-detections", help="also write the raw detections JSON here")
    args = ap.parse_args(argv)
    if args.input and not Path(args.input).is_file():
        ap.error(f"no such file: {args.input}")
    if args.zoom != "auto" and args.zoom < 1.0:
        ap.error("--zoom must be >= 1 (the crop cannot be taller than the source)")
    if not args.detections and not args.from_path and not args.input:
        ap.error("IN is required")
    if not args.path_only and not (args.input and args.output):
        ap.error("IN and OUT are required unless --path-only")
    if args.path_only and not args.path and not args.output:
        ap.error("--path-only needs --path")
    return args


def warn_unsafe(path):
    stats, fps = path["stats"], path["fps_value"]
    for shot in path["shots"]:
        if shot["fit"] == "tight":
            print(f"warning: {shot['from'] / fps:.1f}-{shot['to'] / fps:.1f} s: the take is framed too tight or too close to "
                  "the edge for the whole face to be safe; use a wider take, a split layout, or a higher --max-zoom", file=sys.stderr)
    for key, what in (("face_in_safe_zone_pct", "inside the safe zone"), ("face_above_captions_pct", "above the caption band")):
        if stats.get(key, 100) < 95:
            print(f"warning: whole face {what} on only {stats[key]}% of samples", file=sys.stderr)


def main(argv=None):
    args = parse_args(argv)
    report = {}
    info = probe(args.input) if args.input else None
    if args.from_path:
        path = load_path(args.from_path)
        if args.size:
            path["output"] = output_size(args.size, path["crop"]["w"], path["crop"]["h"])
    else:
        started = time.time()
        if args.detections:
            det = load_detections(args.detections)
        else:
            cuts = [] if args.no_cuts else find_cuts(args.input, info)
            det = detect(args.input, info, args.detect_fps, args.min_score, cuts)
            report["analysis_fps"] = round(det["frames"] / max(1e-6, time.time() - started), 1)
        if args.save_detections:
            Path(args.save_detections).write_text(json.dumps(det))
        path = build_path(det, args)
        if not any(s["faces"] for s in det["samples"]):
            print("warning: no face found; holding a centred crop", file=sys.stderr)
        warn_unsafe(path)
        out_json = args.path or str(Path(args.output).with_suffix(".reframe.json"))
        Path(out_json).write_text(json.dumps(path))
        report["path"] = out_json
    report.update(crop=path["crop"], output_size=path["output"], frames=path["frames"],
                  shots=[{k: s[k] for k in ("from", "to", "zoom", "fit", "headroom") if k in s} for s in path["shots"]],
                  stats=path.get("stats"))
    if not args.path_only:
        started = time.time()
        frames = render(args.input, args.output, path, info, args.crf, args.preset)
        report.update(output=args.output, frames_rendered=frames,
                      render_fps=round(frames / max(1e-6, time.time() - started), 1))
        if frames != path["frames"]:
            print(f"warning: decoded {frames} frames, path has {path['frames']}", file=sys.stderr)
    print(json.dumps(report))


if __name__ == "__main__":
    main()
