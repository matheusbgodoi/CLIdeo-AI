#!/usr/bin/env python3
"""
Reframe a horizontal talking-head take into a vertical crop that follows the
speaker like a camera operator: still while the head moves a little, eased pans
when the speaker really moves, the eye line held at a chosen height.

  python reframe.py IN OUT.mp4 [--aspect 9:16|4:5|1:1] [--face-y 0.38] [--zoom 1.0]
                    [--smooth 0.35] [--deadzone PX] [--hold 1.0] [--detect-fps 5]
                    [--subject auto|largest|center|speaking] [--size native|WxH]
                    [--path PATH.json] [--path-only] [--from-path PATH.json]
                    [--detections DET.json] [--save-detections DET.json]

Pipeline (each step writes JSON the agent can inspect or edit):
1. detect   YuNet faces (OpenCV FaceDetectorYN) on every K-th frame, K = fps / --detect-fps,
            plus mouth activity (frame k vs k+1) for --subject speaking.
2. select   one subject per sample: tracks faces across samples and switches subject only
            when another face scores 1.25x better for --switch-after seconds (a new face that
            appears as the subject vanishes is taken at once: the subject moved fast).
3. path     per-frame crop (top-left, source pixels): dead-zone holds (the frame does not move
            while the target stays inside +-deadzone), a zero-phase Gaussian of --smooth seconds
            that turns steps into eased pans, then a clamp that keeps the face inside the crop.
            Lost face: hold the last framing for --hold seconds, then ease to the centre.
4. render   decode every frame (fps filter = constant frame count), sub-pixel crop + scale,
            pipe to libx264 (CRF 16), copy the audio stream aligned to the video start.

Modes: --path-only stops after 3; --from-path renders an edited path (per-frame "x"/"y"
arrays, or "keys": [{"frame", "x", "y"}] eased between keys); --detections reuses saved
(or hand-written) detections instead of running the model.

Model: YuNet face_detection_yunet_2023mar.onnx from opencv_zoo (MIT), downloaded on first use
into $XDG_CACHE_HOME/clideo/models (default ~/.cache/clideo/models) and checked by SHA-256.
Needs ffmpeg/ffprobe, numpy and opencv-python-headless (the CLIdeo venv, `clideo setup`).
"""
import argparse
import bisect
import hashlib
import json
import math
import os
import subprocess
import sys
import time
import urllib.request
from fractions import Fraction
from pathlib import Path

import numpy as np

MODEL_NAME = "face_detection_yunet_2023mar.onnx"
MODEL_URL = ("https://github.com/opencv/opencv_zoo/raw/main/models/"
             "face_detection_yunet/" + MODEL_NAME)
MODEL_SHA256 = "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4"

ANALYSIS_MAX_WIDTH = 1280
SWITCH_RATIO = 1.25          # a challenger must score this much better than the subject
SPEECH_MIN_GAIN = 0.5        # and, in speaking mode, be this many grey levels more active
SPEECH_WINDOW_S = 1.5        # centred window of the mouth-activity average
TRACK_TTL_S = 2.0            # forget a face track unseen for this long
NOISE_SIGMA_S = 0.15         # denoise the detector before the dead zone
MIN_HOLD_S = 0.5             # shorter holds become follow segments (continuous motion)
EXCURSION_S = 0.7            # leaving the dead zone for less than this does not end a hold
TRACK_SPEED = 3.0            # face widths per second a tracked face may move between samples
CLAMP_SIGMA_S = 0.08         # soften the corners the keep-in-frame clamp introduces
REELS_EYE_BAND = (420 / 1920, 1000 / 1920)  # below the top dead zone, above the caption baseline


# ---------------------------------------------------------------- media

def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries",
         "stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,"
         "nb_frames,duration,start_time:stream_side_data=rotation:format=duration",
         "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout
    data = json.loads(out)
    video = next(s for s in data["streams"] if s["codec_type"] == "video")
    audio = next((s for s in data["streams"] if s["codec_type"] == "audio"), None)
    rate, avg = Fraction(video["r_frame_rate"]), Fraction(video.get("avg_frame_rate", "0/1") or "0/1")
    fps = avg if avg and rate > avg * Fraction(3, 2) else rate  # VFR phone footage: use the average
    w, h = int(video["width"]), int(video["height"])
    rotation = next((int(d.get("rotation", 0)) for d in video.get("side_data_list", []) if "rotation" in d), 0)
    if abs(rotation) % 180 == 90:
        w, h = h, w
    duration = float(video.get("duration") or data["format"]["duration"])
    nb = int(video["nb_frames"]) if video.get("nb_frames", "").isdigit() and fps == rate else 0
    return {
        "width": w, "height": h, "fps": f"{fps.numerator}/{fps.denominator}", "fps_value": float(fps),
        "frames": nb or int(round(duration * float(fps))),
        "video_start": float(video.get("start_time") or 0),
        "audio": None if audio is None else {
            "codec": audio["codec_name"], "start": float(audio.get("start_time") or 0)},
    }


def ensure_model():
    cache = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "clideo" / "models"
    model = cache / MODEL_NAME
    if model.exists():
        return model
    cache.mkdir(parents=True, exist_ok=True)
    print(f"downloading {MODEL_NAME} (opencv_zoo, MIT) ...", file=sys.stderr)
    tmp = model.with_suffix(".part")
    with urllib.request.urlopen(MODEL_URL, timeout=60) as r:
        tmp.write_bytes(r.read())
    digest = hashlib.sha256(tmp.read_bytes()).hexdigest()
    if digest != MODEL_SHA256:
        tmp.unlink()
        sys.exit(f"model checksum mismatch: {digest}")
    tmp.rename(model)
    return model


def import_cv2():
    os.environ.setdefault("OPENCV_LOG_LEVEL", "ERROR")
    import cv2
    return cv2


# ---------------------------------------------------------------- 1. detect

def mouth_activity(cv2, prev_gray, gray, face):
    """How much the mouth changes from frame k to k+1 once head motion is taken out.

    The head shift is measured by phase correlation over the face box and undone; what
    still differs around the mouth (minus half the residual over the eyes, which blink
    and catch reflections) is the score, in grey levels."""
    H, W = gray.shape
    x, y, w, h = face["box"]
    fx0, fy0 = int(max(x, 0)), int(max(y, 0))
    fx1, fy1 = int(min(x + w, W)), int(min(y + h, H))
    if fx1 - fx0 < 16 or fy1 - fy0 < 16:
        return 0.0
    a = prev_gray[fy0:fy1, fx0:fx1].astype(np.float32)
    b = gray[fy0:fy1, fx0:fx1].astype(np.float32)
    (dx, dy), _ = cv2.phaseCorrelate(a, b, cv2.createHanningWindow((a.shape[1], a.shape[0]), cv2.CV_32F))
    if abs(dx) > w / 4 or abs(dy) > h / 4:
        return 0.0  # not a head shift: a cut or a detection jump
    b = cv2.warpAffine(b, np.float32([[1, 0, -dx], [0, 1, -dy]]), (a.shape[1], a.shape[0]),
                       borderMode=cv2.BORDER_REPLICATE)
    (rx, ry), (lx, ly) = face["eyes"]
    nose_y, mouth_y = face["nose"][1], (face["mouth"][0][1] + face["mouth"][1][1]) / 2
    d = max(mouth_y - nose_y, h * 0.06)
    eye_y = (ry + ly) / 2
    x0, x1 = int(0.15 * w), int(0.85 * w)

    def diff(y0, y1):
        y0, y1 = int(max(y0 - fy0, 0)), int(min(y1 - fy0, a.shape[0]))
        if y1 - y0 < 2:
            return 0.0
        return float(np.abs(b[y0:y1, x0:x1] - a[y0:y1, x0:x1]).mean())

    return max(0.0, diff(nose_y + 0.4 * d, mouth_y + 1.4 * d) - 0.5 * diff(eye_y - 0.6 * d, eye_y + 0.6 * d))


def detect(path, info, detect_fps, min_score):
    cv2 = import_cv2()
    W, H = info["width"], info["height"]
    aw = min(W, ANALYSIS_MAX_WIDTH)
    aw -= aw % 2
    ah = int(round(H * aw / W / 2)) * 2
    scale = W / aw
    step = max(2, int(round(info["fps_value"] / detect_fps)))
    detector = cv2.FaceDetectorYN_create(str(ensure_model()), "", (aw, ah), min_score, 0.3, 50)
    # frames k and k+1 of every K-th frame; same fps filter as the render, so indices match
    dec = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(path), "-map", "0:v:0", "-vf",
         f"fps={info['fps']},select='lt(mod(n\\,{step})\\,2)',scale={aw}:{ah}",
         "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
        stdout=subprocess.PIPE)
    size = aw * ah * 3
    samples, pending, received = [], None, 0
    while True:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        index = (received // 2) * step + received % 2
        received += 1
        img = np.frombuffer(buf, np.uint8).reshape(ah, aw, 3)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        if index % step == 1:
            if pending is not None:
                for face, small in zip(pending["sample"]["faces"], pending["small"]):
                    face["speech"] = round(mouth_activity(cv2, pending["gray"], gray, small), 3)
                pending = None
            continue
        _, raw = detector.detect(img)
        faces, small_faces = [], []
        for r in ([] if raw is None else raw):
            small = {"box": [float(v) for v in r[0:4]], "eyes": [r[4:6].tolist(), r[6:8].tolist()],
                     "nose": r[8:10].tolist(), "mouth": [r[10:12].tolist(), r[12:14].tolist()]}
            small_faces.append(small)
            faces.append({
                "box": [round(float(v) * scale, 1) for v in r[0:4]],
                "eyes": [[round(float(v) * scale, 1) for v in r[4:6]], [round(float(v) * scale, 1) for v in r[6:8]]],
                "score": round(float(r[14]), 3), "speech": 0.0})
        sample = {"frame": index, "faces": faces}
        samples.append(sample)
        pending = {"sample": sample, "small": small_faces, "gray": gray}
    dec.wait()
    last = samples[-1]["frame"] if samples else 0
    frames = max(info["frames"], last + 1)
    return {"source": str(path), "width": W, "height": H, "fps": info["fps"],
            "fps_value": info["fps_value"], "frames": frames, "detect_step": step, "samples": samples}


# ---------------------------------------------------------------- 2. select

def eye_point(face):
    x, y, w, h = face["box"]
    if face.get("eyes"):
        (rx, ry), (lx, ly) = face["eyes"]
        return (rx + lx) / 2, (ry + ly) / 2
    return x + w / 2, y + 0.42 * h  # boxes only (hand-written detections)


def face_score(face, mode, width, speech_avg):
    x, y, w, h = face["box"]
    off_centre = abs(x + w / 2 - width / 2) / (width / 2)
    if mode == "largest":
        return w * h
    if mode == "center":
        return 1.0 - off_centre + 1e-9 * w * h
    auto = w * h * (1.0 - 0.5 * off_centre)
    if mode == "speaking":
        return speech_avg + 1e-9 * auto
    return auto


def track_faces(det):
    """Give every face a track id: greedy nearest-centre matching of similar sizes, with a gate
    that grows with the time since the track was last seen. Returns per-sample {id: face} and
    the ids created at each sample."""
    fps = det["fps_value"]
    tracks, next_id, per_sample, created = {}, 0, [], []
    for sample in det["samples"]:
        t = sample["frame"] / fps
        pairs = []
        for fi, face in enumerate(sample["faces"]):
            x, y, w, h = face["box"]
            for tid, tr in tracks.items():
                dist = math.hypot(x + w / 2 - tr["cx"], y + h / 2 - tr["cy"])
                gate = (0.6 + TRACK_SPEED * (t - tr["last"])) * max(w, tr["w"])
                if dist < gate and 0.6 < w / tr["w"] < 1.6:
                    pairs.append((dist, fi, tid))
        seen, used_t = {}, set()
        for _, fi, tid in sorted(pairs):
            if fi not in seen.values() and tid not in used_t:
                used_t.add(tid)
                seen[tid] = fi
        fresh = set()
        for fi in range(len(sample["faces"])):
            if fi not in seen.values():
                seen[next_id] = fi
                fresh.add(next_id)
                next_id += 1
        for tid, fi in seen.items():
            x, y, w, h = sample["faces"][fi]["box"]
            tracks[tid] = {"cx": x + w / 2, "cy": y + h / 2, "w": w, "last": t}
        for tid in [k for k, tr in tracks.items() if t - tr["last"] > TRACK_TTL_S]:
            del tracks[tid]
        per_sample.append({tid: sample["faces"][fi] for tid, fi in seen.items()})
        created.append(fresh)
    return per_sample, created


def speech_averages(det, per_sample):
    """Centred moving average of each track's mouth activity (offline, so no lag)."""
    fps = det["fps_value"]
    times = np.array([s["frame"] / fps for s in det["samples"]])
    averages = [dict() for _ in per_sample]
    for tid in {tid for faces in per_sample for tid in faces}:
        idx = [i for i, faces in enumerate(per_sample) if tid in faces]
        t = times[idx]
        a = np.array([per_sample[i][tid].get("speech", 0.0) for i in idx])
        for j, i in enumerate(idx):
            near = np.abs(t - t[j]) <= SPEECH_WINDOW_S / 2
            averages[i][tid] = float(a[near].mean())
    return averages


def select_subject(det, mode, hold_s, switch_after_s):
    """One face per sample (or None): the best-scoring track, changed only when another one
    keeps scoring SWITCH_RATIO better for switch_after_s, or when the subject is gone."""
    fps, W = det["fps_value"], det["width"]
    per_sample, created = track_faces(det)
    speech = speech_averages(det, per_sample)
    subject, last_seen, challenger, challenger_since = None, None, None, None
    chosen, switches = [], []
    for sample, faces, fresh, talk in zip(det["samples"], per_sample, created, speech):
        t = sample["frame"] / fps
        scores = {tid: face_score(face, mode, W, talk[tid]) for tid, face in faces.items()}
        best = max(scores, key=scores.get) if scores else None
        if subject is None or (subject not in faces and t - last_seen > hold_s):
            subject, challenger = best, None        # nobody yet, or the subject is gone
        elif subject not in faces:
            if fresh:                               # a new face where none was: the subject
                subject, challenger = max(fresh, key=scores.get), None  # jumped (fast move, cut)
        elif best != subject:
            current = scores[subject]
            better = scores[best] > SWITCH_RATIO * current
            if mode == "speaking":
                better = better and scores[best] - current > SPEECH_MIN_GAIN
            if better and challenger == best:
                if t - challenger_since >= switch_after_s:
                    subject, challenger = best, None
            elif better:
                challenger, challenger_since = best, t
            else:
                challenger = None
        else:
            challenger = None
        if subject in faces:
            last_seen = t
        if subject is not None and (not switches or switches[-1]["track"] != subject):
            switches.append({"frame": sample["frame"], "track": subject})
        chosen.append(faces.get(subject))
    return chosen, switches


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


def build_path(det, opts):
    W, H, fps, n = det["width"], det["height"], det["fps_value"], det["frames"]
    cw, ch = crop_size(W, H, opts.aspect, opts.zoom)
    deadzone = opts.deadzone if opts.deadzone is not None else round(0.10 * cw)
    centre = ((W - cw) / 2, (H - ch) / 2)
    chosen, switches = select_subject(det, opts.subject, opts.hold, opts.switch_after)

    # per-sample target in crop coordinates: eye midpoint centred, eye line at face_y
    frames = [s["frame"] for s in det["samples"]]
    seen_at = [i for i, f in enumerate(chosen) if f is not None]
    # the zero-phase easing starts ~3 sigma before a change: extend the hold by that much so
    # the camera stays put for --hold seconds after the face is lost
    hold_lost = opts.hold + 3 * opts.smooth
    sx, sy, sfw, sfh, real = [], [], [], [], []
    for i, frame in enumerate(frames):
        face, is_real = chosen[i], chosen[i] is not None
        if face is None and seen_at:
            t = frame / fps
            k = bisect.bisect_left(seen_at, i)
            if k > 0 and t - frames[seen_at[k - 1]] / fps <= hold_lost:
                face = chosen[seen_at[k - 1]]  # hold the last framing
            elif k == 0 and frames[seen_at[0]] / fps - t <= opts.hold:
                face = chosen[seen_at[0]]      # face appears shortly after the start
        if face is None:
            sx.append(centre[0]), sy.append(centre[1]), sfw.append(0.0), sfh.append(0.0), real.append(False)
            continue
        ex, ey = eye_point(face)
        sx.append(ex - cw / 2), sy.append(ey - opts.face_y * ch)
        sfw.append(face["box"][2]), sfh.append(face["box"][3]), real.append(is_real)

    idx = np.arange(n, dtype=float)
    if not frames:
        frames, sx, sy, sfw, sfh, real = [0], [centre[0]], [centre[1]], [0.0], [0.0], [False]
    interp = lambda v: np.interp(idx, frames, v)
    tx, ty, fw, fh = interp(sx), interp(sy), interp(sfw), interp(sfh)
    # a frame counts as "face seen" when its nearest sample saw the subject
    nearest = np.clip(np.searchsorted(frames, idx), 0, len(frames) - 1)
    seen = np.array(real)[nearest]

    noise, smooth = NOISE_SIGMA_S * fps, opts.smooth * fps
    min_hold, excursion = max(2, int(round(MIN_HOLD_S * fps))), int(round(EXCURSION_S * fps))
    out, hold_count = [], 0
    # per axis: target, face size, crop span, eye offset inside the crop,
    # margins (face sizes) the eye keeps from the near / far crop edge
    for target, size, span, full, offset, (near, far) in (
            (tx, fw, cw, W, cw / 2, (0.6, 0.6)),
            (ty, fh, ch, H, opts.face_y * ch, (0.5, 0.8))):
        limit = full - span
        if limit <= 0:
            out.append(np.zeros(n))
            continue
        intent, holds = dead_zone_intent(gaussian(target, noise), deadzone, min_hold, excursion)
        hold_count = max(hold_count, len(holds))
        # zero-phase on purpose: a delayed (reactive) ease lagged ~90 px behind a walking
        # speaker and needed the keep-in-frame clamp to snap the frame on fast moves
        path = gaussian(intent, smooth)
        # keep the face inside the crop where it is seen
        eye = target + offset
        lo = np.where(seen, eye - span + far * size, -np.inf)
        hi = np.where(seen, eye - near * size, np.inf)
        clamped = np.clip(path, np.minimum(lo, hi), hi)
        if np.any(clamped != path):
            path = gaussian(clamped, CLAMP_SIGMA_S * fps)
        out.append(np.clip(path, 0, limit))
    x, y = out
    return {
        "version": 1, "source": det.get("source"), "width": W, "height": H,
        "fps": det["fps"], "fps_value": fps, "frames": n,
        "crop": {"w": cw, "h": ch}, "output": output_size(opts.size or "native", cw, ch),
        "options": {"aspect": opts.aspect, "face_y": opts.face_y, "zoom": opts.zoom,
                    "smooth": opts.smooth, "deadzone": deadzone, "hold": opts.hold,
                    "subject": opts.subject, "switch_after": opts.switch_after},
        "subject_switches": switches,
        "stats": path_stats(det, chosen, x, y, cw, ch, fps, opts, hold_count),
        "x": [round(float(v), 2) for v in x], "y": [round(float(v), 2) for v in y],
    }


def output_size(size, cw, ch):
    if size == "native":
        return {"w": cw, "h": ch}
    w, h = (int(v) for v in size.lower().split("x"))
    return {"w": w, "h": h}


def path_stats(det, chosen, x, y, cw, ch, fps, opts, holds):
    dx, dy = np.abs(np.diff(x)), np.abs(np.diff(y))
    moving = (dx > 0.05) | (dy > 0.05)
    inside = clipped = total = 0
    eye_out = []
    for sample, face in zip(det["samples"], chosen):
        if face is None or sample["frame"] >= len(x):
            continue
        f = sample["frame"]
        bx, by, bw, bh = face["box"]
        ex, ey = eye_point(face)
        total += 1
        inside += x[f] <= ex <= x[f] + cw and y[f] <= ey <= y[f] + ch
        clipped += not (x[f] <= bx and bx + bw <= x[f] + cw and y[f] <= by and by + bh <= y[f] + ch)
        eye_out.append((ey - y[f]) / ch)
    stats = {
        "samples": len(det["samples"]),
        "subject_seen_pct": round(100 * total / max(1, len(det["samples"])), 1),
        "eye_outside_crop_pct": round(100 * (total - inside) / max(1, total), 2),
        "face_box_clipped_pct": round(100 * clipped / max(1, total), 2),
        "still_frames_pct": round(100 * (1 - moving.mean()), 1) if len(moving) else 100.0,
        "max_speed_px_s": round(float(max(dx.max(initial=0), dy.max(initial=0)) * fps), 1),
        "holds": holds,
    }
    if eye_out:
        p5, p50, p95 = np.percentile(eye_out, [5, 50, 95])
        stats["eye_line_pct_of_height"] = {"p5": round(100 * p5, 1), "p50": round(100 * p50, 1), "p95": round(100 * p95, 1)}
        if opts.aspect == "9:16":
            band = [REELS_EYE_BAND[0] <= v <= REELS_EYE_BAND[1] for v in eye_out]
            stats["eyes_in_reels_band_pct"] = round(100 * sum(band) / len(band), 1)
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
    return path


# ---------------------------------------------------------------- 4. render

MP4_AUDIO = {"aac", "mp3", "alac", "ac3", "eac3", "opus", "flac"}


def render(src, out, path, info, crf, preset):
    cv2 = import_cv2()
    W, H, cw, ch = path["width"], path["height"], path["crop"]["w"], path["crop"]["h"]
    ow, oh = path["output"]["w"], path["output"]["h"]
    s = ow / cw
    xs, ys = np.asarray(path["x"], float), np.asarray(path["y"], float)
    dec = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(src), "-map", "0:v:0", "-vf", f"fps={path['fps']}",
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
                "-c:v", "libx264", "-crf", str(crf), "-preset", preset, "-profile:v", "high",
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
        enc.stdin.write(crop_frame(cv2, frame, xs[i], ys[i], cw, ch, ow, oh, s, interp).tobytes())
        count += 1
    enc.stdin.close()
    dec.wait()
    if enc.wait() != 0:
        sys.exit("encoder failed")
    return count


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
    ap = argparse.ArgumentParser(description="Face-tracking vertical reframe of a horizontal take.")
    ap.add_argument("input", nargs="?", help="horizontal video (not needed with --detections --path-only)")
    ap.add_argument("output", nargs="?", help="output .mp4 (not needed with --path-only)")
    ap.add_argument("--aspect", default="9:16", help="crop aspect W:H (9:16, 4:5, 1:1)")
    ap.add_argument("--face-y", type=float, default=0.38,
                    help="eye line as a fraction of the output height from the top (needs --zoom > 1 "
                         "when the crop already spans the full source height)")
    ap.add_argument("--zoom", type=float, default=1.0, help="crop height = source height / zoom")
    ap.add_argument("--smooth", type=float, default=0.35, help="pan easing, Gaussian sigma in seconds")
    ap.add_argument("--deadzone", type=float, help="source px the target may move without moving the frame "
                                                    "(default 10%% of the crop width)")
    ap.add_argument("--hold", type=float, default=1.0, help="seconds to hold the framing on a lost face")
    ap.add_argument("--detect-fps", type=float, default=5.0)
    ap.add_argument("--min-score", type=float, default=0.7, help="YuNet confidence threshold")
    ap.add_argument("--subject", choices=["auto", "largest", "center", "speaking"], default="auto")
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
    if args.zoom < 1.0:
        ap.error("--zoom must be >= 1 (the crop cannot be taller than the source)")
    if not args.detections and not args.from_path and not args.input:
        ap.error("IN is required")
    if not args.path_only and not (args.input and args.output):
        ap.error("IN and OUT are required unless --path-only")
    if args.path_only and not args.path and not args.output:
        ap.error("--path-only needs --path")
    return args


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
            det = json.loads(Path(args.detections).read_text())
            det.setdefault("fps_value", float(Fraction(str(det["fps"]))))
        else:
            det = detect(args.input, info, args.detect_fps, args.min_score)
            report["analysis_fps"] = round(det["frames"] / max(1e-6, time.time() - started), 1)
        if args.save_detections:
            Path(args.save_detections).write_text(json.dumps(det))
        path = build_path(det, args)
        if not any(s["faces"] for s in det["samples"]):
            print("warning: no face found; holding a centred crop", file=sys.stderr)
        band = path["stats"].get("eyes_in_reels_band_pct")
        if band is not None and band < 90:
            print(f"warning: eyes inside the Reels band (y 420-1000 of 1920) on only {band}% of samples; "
                  "the crop spans the full height, so --face-y cannot move them: raise --zoom", file=sys.stderr)
        out_json = args.path or str(Path(args.output).with_suffix(".reframe.json"))
        Path(out_json).write_text(json.dumps(path))
        report["path"] = out_json
    report.update(crop=path["crop"], output_size=path["output"], frames=path["frames"],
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
