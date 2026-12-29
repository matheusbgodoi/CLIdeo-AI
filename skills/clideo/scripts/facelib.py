"""Shared by reframe.py and faces.py: video probing, source cuts, YuNet faces, who the subject is,
and where a face may sit on each platform.

Model: YuNet face_detection_yunet_2023mar.onnx from opencv_zoo (MIT), downloaded on first use into
$XDG_CACHE_HOME/clideo/models (default ~/.cache/clideo/models) and checked by SHA-256. Never vendored.
CLIDEO_THREADS=N limits the threads of ffmpeg and OpenCV (default: all cores).
"""
import bisect
import hashlib
import json
import math
import os
import subprocess
import sys
import urllib.request
from collections import deque
from fractions import Fraction
from pathlib import Path

import numpy as np

MODEL_NAME = "face_detection_yunet_2023mar.onnx"
MODEL_URL = ("https://github.com/opencv/opencv_zoo/raw/main/models/"
             "face_detection_yunet/" + MODEL_NAME)
MODEL_SHA256 = "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4"

ANALYSIS_MAX_SIDE = 1280     # px, longest side of the frames searched for faces
SWITCH_RATIO = 1.25          # a challenger must score this much better than the subject
KNOWN_SWITCH_RATIO = 2.0     # ... or this much when the subject was recognised across a cut
SPEECH_MIN_GAIN = 0.5        # and, in speaking mode, be this many grey levels more active
SPEECH_WINDOW_S = 1.5        # centred window of the mouth-activity average
OPENING_S = 1.0              # the subject of a shot is chosen over its first second of faces, not one frame
TRACK_TTL_S = 2.0            # forget a face track unseen for this long
TRACK_SPEED = 3.0            # face widths per second a tracked face may move between samples
SAME_LOOK = 0.75             # colour-histogram overlap (head and clothes) of one person on both sides of a cut

CUT_WIDTH = 96               # px, width of the grey frames compared to find cuts
CUT_MIN_CHANGE = 1.0         # mean change in grey levels; a jump cut against a plain wall changes little
CUT_MIN_SHARE = 0.02         # ... over at least this share of the picture
CUT_RATIO = 3.0              # ... and this many times the motion around it (a whip pan stays high for many frames)
SAME_PLACE = 0.12            # face widths: a "cut" that leaves the face where it was needs no new framing

# Platform interfaces in 1080x1920 pixels, the same numbers as SAFE_ZONE_PRESETS in
# engine/remotion/clideo/lib/safeZones.ts (tests/faces.test.mjs compares them). `sides` tells whether the
# left and right margins are covered by the platform or are only a design margin.
ZONES = {
    "reels": {"top": 420, "bottom": 1500, "left": 48, "right": 1032, "rail_top": 1100, "rail_left": 840, "sides": False},
    "tiktok": {"top": 252, "bottom": 1216, "left": 120, "right": 960, "rail_top": 360, "rail_left": 840, "sides": True},
    "shorts": {"top": 240, "bottom": 1540, "left": 60, "right": 960, "rail_top": 720, "rail_left": 880, "sides": True},
    "all": {"top": 420, "bottom": 1216, "left": 120, "right": 960, "rail_top": 360, "rail_left": 840, "sides": True},
}
PLATFORM_ALIASES = {"instagram-reels": "reels", "youtube-shorts": "shorts", "all-platforms": "all"}
PLATFORMS = [*ZONES, "none"]
CAPTION_BAND = (920, 1000)   # one running caption card on the fixed baseline (layouts.md section 2)
UI_TOLERANCE = 40            # px of forehead or chin that may enter a platform zone (layouts.md: hairline >= 380 for 420)
CAPTION_TOLERANCE = 25       # px of chin that may touch the caption band
PLAN_SLACK = 0.4             # reframe plans with this share of the tolerance, so detector noise stays inside it


def platform_name(value):
    name = PLATFORM_ALIASES.get(value, value)
    if name not in PLATFORMS:
        raise ValueError(f"unknown platform {value!r}: {', '.join(PLATFORMS)}")
    return name


def parse_band(value):
    """"920:1000" -> (920.0, 1000.0) in 1080x1920 pixels; "none" -> None."""
    if value in (None, "none"):
        return None
    top, bottom = (float(v) for v in value.split(":"))
    if not 0 <= top < bottom <= 1920:
        raise ValueError(f"caption band {value!r}: use TOP:BOTTOM in 1080x1920 pixels, or none")
    return top, bottom


def is_vertical(width, height):
    """Close enough to 9:16 for the platform zones to mean something."""
    return abs(width / height - 9 / 16) < 0.02


def ffmpeg_threads():
    n = os.environ.get("CLIDEO_THREADS")
    return ["-threads", n] if n else []


# ---------------------------------------------------------------- where a face may sit

def safe_area(platform, captions):
    """Where a face may sit, as fractions of a 9:16 output: the platform zone, its button rail and the captions'
    top. None without a platform."""
    if platform == "none":
        return None
    z = ZONES[platform]
    return {"top": z["top"] / 1920, "bottom": z["bottom"] / 1920, "left": z["left"] / 1080, "right": z["right"] / 1080,
            "rail_top": z["rail_top"] / 1920, "rail_left": z["rail_left"] / 1080,
            "captions": captions[0] / 1920 if captions else None}


def punch_in(boxes, W, H, full, area, max_zoom, headroom=0.0):
    """Crop height that lets the whole face sit in the safe area on nearly every sample, and which area that is.

    The crop cannot leave the source, so a face near the source's edge needs a tighter crop to get away from
    the output's edge, and a big face needs a wide one. `headroom` is the share of the output's height that may
    be added above the source. Returns (height, "above-captions" | "safe" | "tight")."""
    fw, fh = full
    ratio = fw / fh
    x0, y0, w, h = np.array(boxes, float).T
    x1, y1 = x0 + w, y0 + h
    slack = PLAN_SLACK * UI_TOLERANCE / 1920
    tightest = fh / max_zoom
    fits = []
    limits = [("safe", area["bottom"] + slack)]
    if area["captions"]:
        limits.insert(0, ("above-captions", area["captions"] + PLAN_SLACK * CAPTION_TOLERANCE / 1920))
    for name, bottom in limits:
        top = area["top"] - slack
        left = max(0.0, area["left"] - slack)
        beside_rail = bottom > area["rail_top"] and top + np.percentile(h, 95) / fh > area["rail_top"]
        right = min(1.0, (area["rail_left"] if beside_rail else area["right"]) + slack)
        smallest = np.percentile(np.maximum(h / (bottom - top), w / ratio / (right - left)), 95)
        with np.errstate(divide="ignore", invalid="ignore"):
            rooms = [np.where(top > headroom, np.maximum(y0, 1) / max(top - headroom, 1e-9), np.inf), np.maximum(H - y1, 1) / (1 - bottom),
                     np.where(left > 0, np.maximum(x0, 1) / max(left, 1e-9) / ratio, np.inf),
                     np.maximum(W - x1, 1) / max(1 - right, 1e-9) / ratio]
        largest = min(fh, *(np.percentile(r, 5) for r in rooms))
        if max(smallest, tightest) <= largest:
            # a little tighter than the limit when there is room: the detector's box moves a few pixels
            return (largest if largest >= fh else max(smallest, tightest, 0.98 * largest)), name
        fits.append(smallest)
    # no crop makes it safe: a face too big for the area keeps the full height, one at the edge gets what the zoom allows
    return min(fh, max(min(fits), tightest)), "tight"


def face_limits(lo_edge, hi_edge, span, near, far, near_slack=1.0, far_slack=1.0):
    """Range of crop positions (lowest, highest) that keep [lo_edge, hi_edge] between near and far of the span.
    A face larger than that overflows both ends, in proportion to the slack each end allows."""
    lowest, highest = hi_edge - far * span, lo_edge - near * span
    split = lowest - (lowest - highest) * far_slack / (near_slack + far_slack)
    return np.where(lowest > highest, split, lowest), np.where(lowest > highest, split, highest)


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
    if os.environ.get("CLIDEO_THREADS"):
        cv2.setNumThreads(int(os.environ["CLIDEO_THREADS"]))
    return cv2


# ---------------------------------------------------------------- source cuts

def find_cuts(path, info):
    """First frame of every new shot. A cut is a one-frame jump that stays: large against the motion around
    it (a pan is not), and the picture two frames later is still different (a flash is not)."""
    w = CUT_WIDTH
    h = max(2, round(info["height"] * w / info["width"]))
    dec = subprocess.Popen(
        ["ffmpeg", "-v", "error", *ffmpeg_threads(), "-i", str(path), "-map", "0:v:0", "-vf",
         f"fps={info['fps']},scale={w}:{h}:flags=area", "-fps_mode", "passthrough",
         "-f", "rawvideo", "-pix_fmt", "gray", "-"], stdout=subprocess.PIPE)
    recent, step, share, stays = deque(maxlen=4), [0.0], [0.0], [0.0]
    while len(buf := dec.stdout.read(w * h)) == w * h:
        recent.append(np.frombuffer(buf, np.uint8).astype(np.int16))
        if len(recent) < 2:
            continue
        change = np.abs(recent[-1] - recent[-2])
        step.append(float(change.mean()))
        share.append(float((change > 12).mean()))
        stays.append(0.0)
        if len(recent) == 4:   # frames k-1, k, k+1, k+2: does the change at k last?
            stays[-3] = float(np.abs(recent[3] - recent[0]).mean())
    dec.wait()
    return cut_frames(np.array(step), np.array(share), np.array(stays), info["fps_value"])


def cut_frames(step, share, stays, fps):
    n, half = len(step), max(3, round(0.5 * fps))
    cuts = []
    for k in np.flatnonzero((step >= CUT_MIN_CHANGE) & (share >= CUT_MIN_SHARE)):
        k = int(k)
        around = np.r_[step[max(1, k - half):max(1, k - 1)], step[k + 2:k + half]]
        motion = float(np.percentile(around, 80)) if len(around) else 0.0
        if step[k] < CUT_RATIO * (motion + 0.2) or step[k] < step[max(0, k - 3):k + 4].max():
            continue
        if k < n - 2 and stays[k] < 0.6 * step[k]:
            continue
        cuts.append(k)
    return cuts


def framing_cuts(cuts, samples):
    """The cuts that matter to a camera following a face: not a flash, a caption or a lamp that left it in place."""
    at = {s["frame"]: s["faces"] for s in samples}
    largest = lambda faces: max(faces, key=lambda f: f["box"][2] * f["box"][3])["box"]
    out = []
    for c in cuts:
        if at.get(c - 1) and at.get(c):
            (ax, ay, aw, ah), (bx, by, bw, bh) = largest(at[c - 1]), largest(at[c])
            moved = max(abs(ax + aw / 2 - bx - bw / 2), abs(ay + ah / 2 - by - bh / 2), abs(aw - bw))
            if moved < SAME_PLACE * aw:
                continue
        out.append(c)
    return out


def shots_of(det):
    """[(first, last + 1)] frame ranges between the source cuts."""
    edges = [0, *[c for c in sorted(det.get("cuts", [])) if 0 < c < det["frames"]], det["frames"]]
    return list(zip(edges, edges[1:]))


# ---------------------------------------------------------------- faces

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


def look_of(cv2, img, box):
    """36 numbers describing the colours of the head and clothes: the same person before and after a cut."""
    x, y, w, h = box
    H, W = img.shape[:2]
    part = img[max(0, int(y - 0.2 * h)):min(H, int(y + 2.2 * h)), max(0, int(x - 0.5 * w)):min(W, int(x + 1.5 * w))]
    if part.size == 0:
        return None
    hsv = cv2.cvtColor(np.ascontiguousarray(part), cv2.COLOR_BGR2HSV)
    colour = cv2.calcHist([hsv], [0, 1], None, [8, 4], [0, 180, 0, 256]).ravel()
    light = cv2.calcHist([hsv], [2], None, [4], [0, 256]).ravel()
    hist = np.concatenate([colour, light])
    return [round(float(v), 3) for v in hist / hist.sum()]


def same_person(a, b):
    """Two faces on both sides of a cut: by colours when known, else by position and size."""
    if a.get("look") and b.get("look"):
        return sum(min(p, q) for p, q in zip(a["look"], b["look"])) >= SAME_LOOK
    (ax, ay, aw, ah), (bx, by, bw, bh) = a["box"], b["box"]
    near = math.hypot(ax + aw / 2 - bx - bw / 2, ay + ah / 2 - by - bh / 2) < 0.6 * max(aw, bw)
    return near and 0.6 < aw / bw < 1.6


def detect(path, info, detect_fps, min_score, cuts=(), speech=True):
    """Faces on every K-th frame, plus the last and first frame around each cut. With `speech`, frame k + 1
    is read too, to measure the mouth."""
    cv2 = import_cv2()
    W, H = info["width"], info["height"]
    scale = max(1.0, max(W, H) / ANALYSIS_MAX_SIDE)
    aw, ah = int(round(W / scale / 2)) * 2, int(round(H / scale / 2)) * 2
    sx, sy = W / aw, H / ah
    step = max(2 if speech else 1, int(round(info["fps_value"] / detect_fps)))
    edges = {f for c in cuts for f in (c - 1, c)}
    pair = 2 if speech else 1
    wanted = sorted({k + i for k in range(0, info["frames"] + 2 * step, step) for i in range(pair)} | edges)
    chosen = f"lt(mod(n\\,{step})\\,{pair})" + "".join(f"+eq(n\\,{f})" for f in sorted(edges))
    detector = cv2.FaceDetectorYN_create(str(ensure_model()), "", (aw, ah), min_score, 0.3, 50)
    # same fps filter as the render, so indices match
    dec = subprocess.Popen(
        ["ffmpeg", "-v", "error", *ffmpeg_threads(), "-i", str(path), "-map", "0:v:0", "-vf",
         f"fps={info['fps']},select='{chosen}',scale={aw}:{ah}",
         "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
        stdout=subprocess.PIPE)
    size = aw * ah * 3
    samples, pending = [], None
    for index in wanted:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        img = np.frombuffer(buf, np.uint8).reshape(ah, aw, 3)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        if pending is not None and index == pending["sample"]["frame"] + 1 and index not in cuts:
            for face, small in zip(pending["sample"]["faces"], pending["small"]):
                face["speech"] = round(mouth_activity(cv2, pending["gray"], gray, small), 3)
        pending = None
        if index % step and index not in edges:
            continue
        _, raw = detector.detect(img)
        faces, small_faces = [], []
        for r in ([] if raw is None else raw):
            points = r.reshape(-1)
            small_faces.append({
                "box": [float(v) for v in points[0:4]], "eyes": [points[4:6].tolist(), points[6:8].tolist()],
                "nose": points[8:10].tolist(), "mouth": [points[10:12].tolist(), points[12:14].tolist()]})
            on_source = lambda a, b: [round(float(a) * sx, 1), round(float(b) * sy, 1)]
            faces.append({
                "box": on_source(points[0], points[1]) + on_source(points[2], points[3]),
                "eyes": [on_source(*points[4:6]), on_source(*points[6:8])],
                "score": round(float(points[14]), 3), "speech": None,
                "look": look_of(cv2, img, points[0:4])})
        sample = {"frame": index, "faces": faces}
        samples.append(sample)
        if speech:
            pending = {"sample": sample, "small": small_faces, "gray": gray}
    dec.stdout.close()
    dec.wait()
    last = samples[-1]["frame"] if samples else 0
    return {"source": str(path), "width": W, "height": H, "fps": info["fps"], "fps_value": info["fps_value"],
            "frames": max(info["frames"], last + 1), "detect_step": step, "cuts": framing_cuts(sorted(cuts), samples), "samples": samples}


def load_detections(file):
    det = json.loads(Path(file).read_text())
    det.setdefault("fps_value", float(Fraction(str(det["fps"]))))
    return det


# ---------------------------------------------------------------- who to follow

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
    if mode in ("left", "right"):  # the outermost real person, not a tiny face behind
        return w * h * 1e-9 + (1.0 - (x + w / 2) / width if mode == "left" else (x + w / 2) / width)
    if mode == "center":
        return 1.0 - off_centre + 1e-9 * w * h
    auto = w * h * (1.0 - 0.5 * off_centre)
    if mode == "speaking":
        return speech_avg + 1e-9 * auto
    return auto


def track_faces(det):
    """Give every face a track id: greedy nearest-centre matching of similar sizes, with a gate
    that grows with the time since the track was last seen. Every cut starts new tracks.
    Returns per-sample {id: face} and the ids created at each sample."""
    fps, cuts = det["fps_value"], sorted(det.get("cuts", []))
    tracks, next_id, per_sample, created, shot = {}, 0, [], [], 0
    for sample in det["samples"]:
        t = sample["frame"] / fps
        here = bisect.bisect_right(cuts, sample["frame"])
        if here != shot:
            tracks, shot = {}, here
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
        a = np.array([np.nan if (v := per_sample[i][tid].get("speech")) is None else v for i in idx], float)
        for j, i in enumerate(idx):
            near = a[np.abs(t - t[j]) <= SPEECH_WINDOW_S / 2]
            near = near[~np.isnan(near)]
            averages[i][tid] = float(near.mean()) if len(near) else 0.0
    return averages


def select_subject(det, mode, hold_s, switch_after_s):
    """One face per sample (or None). Inside a shot: the best-scoring track, changed only when another one keeps
    scoring SWITCH_RATIO better for switch_after_s, or when the subject is gone. At a cut the choice starts again
    over the first second of the new shot, and a person recognised from the shot before is kept."""
    fps, W = det["fps_value"], det["width"]
    per_sample, created = track_faces(det)
    speech = speech_averages(det, per_sample)
    times = [s["frame"] / fps for s in det["samples"]]
    scores = [{tid: face_score(face, mode, W, talk[tid]) for tid, face in faces.items()}
              for faces, talk in zip(per_sample, speech)]
    chosen, switches, person, last_face = [None] * len(times), [], {}, None

    def opening(i, end):
        """Best track over the second of faces that starts at sample i, and whether it is a known person."""
        while i < end and not scores[i]:
            i += 1
        window = [k for k in range(i, end) if times[k] - times[i] <= OPENING_S]
        total = {}
        for k in window:
            for tid, score in scores[k].items():
                total[tid] = total.get(tid, 0.0) + score
        if not total:
            return None, False
        best = max(total, key=total.get)
        if last_face is not None and mode in ("auto", "largest", "center"):
            first = {tid: per_sample[k][tid] for k in reversed(window) for tid in per_sample[k]}
            known = [tid for tid in total if same_person(first[tid], last_face)
                     and KNOWN_SWITCH_RATIO * total[tid] >= total[best]]
            if known:
                return max(known, key=total.get), True
        return best, False

    for start_frame, end_frame in shots_of(det):
        i0 = bisect.bisect_left([s["frame"] for s in det["samples"]], start_frame)
        i1 = bisect.bisect_left([s["frame"] for s in det["samples"]], end_frame)
        subject, last_seen, challenger, challenger_since, ratio = None, None, None, None, SWITCH_RATIO
        for i in range(i0, i1):
            t, faces, score = times[i], per_sample[i], scores[i]
            before = subject
            best = max(score, key=score.get) if score else None
            if faces and (subject is None or (subject not in faces and t - last_seen > hold_s)):
                subject, known = opening(i, i1)     # nobody yet, or the subject is gone
                challenger, last_seen = None, t
                ratio = KNOWN_SWITCH_RATIO if known else SWITCH_RATIO
                if known:
                    person[subject] = switches[-1]["track"]
            elif subject is not None and subject not in faces:
                if created[i]:                      # a new face where none was: the subject moved fast
                    subject, challenger = max(created[i], key=score.get), None
            elif best is not None and best != subject:
                better = score[best] > ratio * score[subject]
                if mode == "speaking":
                    better = better and score[best] - score[subject] > SPEECH_MIN_GAIN
                if better and challenger == best:
                    if t - challenger_since >= switch_after_s:
                        subject, challenger, ratio = best, None, SWITCH_RATIO
                elif better:
                    challenger, challenger_since = best, t
                else:
                    challenger = None
            else:
                challenger = None
            if subject in faces:
                last_seen, last_face = t, faces[subject]
            if subject is not None and subject != before:
                who = person.setdefault(subject, subject)
                if not switches or switches[-1]["track"] != who:
                    switches.append({"frame": det["samples"][i]["frame"], "track": who})
            chosen[i] = faces.get(subject)
    return chosen, switches
