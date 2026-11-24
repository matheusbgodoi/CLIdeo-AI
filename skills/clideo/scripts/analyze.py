"""analyze.py VIDEO OUTDIR [--lang en] [--no-transcript] [--no-ocr] [--model medium]
Measured breakdown of a reference video ("make it like this"): numbers first, impressions never.
Writes OUTDIR/report.md, OUTDIR/analysis.json, OUTDIR/contact-sheet.png (one timestamped frame per shot),
OUTDIR/strip-1fps.png, OUTDIR/timeline.png (shot colours, pacing, loudness, speech, on-screen text) and,
with a transcript, OUTDIR/words.json. The source is only read. See references/analyze.md.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile, unicodedata
from pathlib import Path
import numpy as np
import cv2

SCRIPTS = Path(__file__).resolve().parent
FEATURE_SIDE = 160          # px, longest side of the frames every per-frame measure runs on
EDGE_SIDE = 320             # px, longest side of the frames the edge-change ratio runs on (type stays legible)
THUMB_SIDE = 48             # px, longest side of the frames the palettes are clustered from
TILE_SIDE = 320             # px, longest side of a contact-sheet tile
STRIP_SIDE = 160            # px, longest side of a 1 fps strip tile
OCR_SIDE = 1280             # px, longest side of the frames handed to OCR
MAX_FPS = 30                # analysis rate cap; cuts are located to one frame at this rate


# ---------------------------------------------------------------- probing and decoding

def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, check=True, **kw)


def probe(src):
    info = json.loads(run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', src]).stdout)
    video = next(s for s in info['streams'] if s['codec_type'] == 'video')
    audio = next((s for s in info['streams'] if s['codec_type'] == 'audio'), None)
    num, den = (int(x) for x in (video.get('avg_frame_rate') or video.get('r_frame_rate')).split('/'))
    fps = num / den if num and den else 30.0
    width, height = int(video['width']), int(video['height'])
    rotation = next((int(d.get('rotation', 0)) for d in video.get('side_data_list', []) if 'rotation' in d), 0)
    if abs(rotation) % 180 == 90:
        width, height = height, width
    rate = f'{num}/{den}' if fps <= MAX_FPS and num and den else str(min(fps, MAX_FPS))
    return {'duration': float(info['format']['duration']), 'width': width, 'height': height, 'sourceFps': round(fps, 3),
            'fps': min(fps, MAX_FPS), 'rate': rate, 'hasAudio': audio is not None,
            'orientation': 'vertical' if height > width else 'horizontal' if width > height else 'square'}


def fit(width, height, side):
    scale = side / max(width, height)
    return max(2, round(width * scale / 2) * 2), max(2, round(height * scale / 2) * 2)


def read_frames(src, rate, size, indices=None):
    """Yield (frame index, BGR frame) at the analysis rate; with indices, only those frames (one decode)."""
    w, h = size
    vf = f'fps={rate},scale={w}:{h}:flags=area'
    if indices is not None:
        indices = sorted(set(indices))
        if not indices:
            return
        vf += ",select='" + '+'.join(f'eq(n,{i})' for i in indices) + "'"
    cmd = ['ffmpeg', '-v', 'error', '-i', src, '-an', '-sn', '-vf', vf, '-fps_mode', 'passthrough',
           '-pix_fmt', 'bgr24', '-f', 'rawvideo', '-']
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    size_bytes, k = w * h * 3, 0
    try:
        while True:
            buf = proc.stdout.read(size_bytes)
            if len(buf) < size_bytes:
                break
            yield (indices[k] if indices is not None else k), np.frombuffer(buf, np.uint8).reshape(h, w, 3)
            k += 1
            if indices is not None and k >= len(indices):
                break
    finally:
        proc.stdout.close()
        proc.kill()
        proc.wait()


# ---------------------------------------------------------------- per-frame features

def textured(gray):
    """Pixels whose gradient is strong enough for optical flow to mean something (flat areas report zero flow)."""
    return np.hypot(cv2.Sobel(gray, cv2.CV_32F, 1, 0), cv2.Sobel(gray, cv2.CV_32F, 0, 1)) > 40


def global_motion(flow, mask, xs, ys):
    """Least-squares similarity (translation, zoom, rotation) of the flow on textured pixels, about the frame centre.
    Returns (tx, ty, zoom, median residual) in pixels per frame (zoom: relative scale change per frame)."""
    if mask.sum() < 30:
        return 0.0, 0.0, 0.0, 0.0
    u, v, x, y = flow[..., 0][mask], flow[..., 1][mask], xs[mask], ys[mask]
    one, zero = np.ones_like(x), np.zeros_like(x)
    design = np.concatenate([np.stack([one, zero, x, -y], 1), np.stack([zero, one, y, x], 1)])
    (tx, ty, zoom, rot), *_ = np.linalg.lstsq(design, np.concatenate([u, v]), rcond=None)
    resid = np.hypot(u - (tx + zoom * x - rot * y), v - (ty + zoom * y + rot * x))
    return float(tx), float(ty), float(zoom), float(np.median(resid))


def extract_features(src, meta):
    """One decode at FEATURE_SIDE: colour histogram, frame difference, global motion, luma stats, palette thumbs."""
    w, h = fit(meta['width'], meta['height'], FEATURE_SIDE)
    ys, xs = np.mgrid[0:h:4, 0:w:4].astype(np.float32)
    xs -= xs.mean(); ys -= ys.mean()
    ring = max(1, round(0.08 * min(w, h)))
    rows = {k: [] for k in ('hd', 'pd', 'ecr', 'luma', 'contrast', 'border', 'tx', 'ty', 'zoom', 'residual')}
    hists, thumbs, region_hd, region_pd = [], [], [], []
    halves = [(slice(0, h // 2), slice(None)), (slice(h // 2, h), slice(None)), (slice(None), slice(0, w // 2)), (slice(None), slice(w // 2, w))]
    prev = None
    for _, big in read_frames(src, meta['rate'], fit(meta['width'], meta['height'], EDGE_SIDE)):
        frame = cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA)
        gray = cv2.GaussianBlur(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY), (3, 3), 0)
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        hsv[..., 0][hsv[..., 1] < 64] = 0      # hue of near-grey pixels is noise: pool them by brightness only
        hist = cv2.calcHist([hsv], [0, 1, 2], None, [16, 4, 8], [0, 180, 0, 256, 0, 256]).ravel()
        hist /= max(hist.sum(), 1)
        parts = [cv2.calcHist([np.ascontiguousarray(hsv[r, c])], [0, 1, 2], None, [16, 4, 8], [0, 180, 0, 256, 0, 256]).ravel() for r, c in halves]
        parts = [x / max(x.sum(), 1) for x in parts]
        border = np.concatenate([gray[:ring].ravel(), gray[-ring:].ravel(), gray[:, :ring].ravel(), gray[:, -ring:].ravel()])
        edges = cv2.Canny(cv2.cvtColor(big, cv2.COLOR_BGR2GRAY), 60, 150) > 0
        near = cv2.dilate(edges.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        rows['luma'].append(gray.mean() / 255); rows['contrast'].append(gray.std() / 255)
        rows['border'].append(float(np.median(border)) / 255)
        if prev is None:
            for k in ('hd', 'pd', 'ecr', 'tx', 'ty', 'zoom', 'residual'):
                rows[k].append(0.0)
            region_hd.append([0.0] * 4); region_pd.append([0.0] * 4)
        else:
            pgray, phist, pedges, pnear, pparts = prev
            # the same jumps per half frame (top, bottom, left, right): a split-screen panel can cut on its own
            region_hd.append([float(cv2.compareHist(a, b, cv2.HISTCMP_BHATTACHARYYA)) for a, b in zip(pparts, parts)])
            region_pd.append([float(cv2.absdiff(gray[r, c], pgray[r, c]).mean()) / 255 for r, c in halves])
            # edge change ratio: share of edges that appear or vanish (text swaps on flat backgrounds move few pixels)
            n_new, n_old = int(edges.sum()), int(pedges.sum())
            entering = (edges & ~pnear).sum() / n_new if n_new >= 40 else 0.0
            exiting = (pedges & ~near).sum() / n_old if n_old >= 40 else 0.0
            rows['ecr'].append(float(min(entering, exiting)))   # a layout swap: edges both vanish and appear
            rows['pd'].append(float(cv2.absdiff(gray, pgray).mean()) / 255)
            rows['hd'].append(float(cv2.compareHist(phist, hist, cv2.HISTCMP_BHATTACHARYYA)))
            flow = cv2.calcOpticalFlowFarneback(pgray, gray, None, 0.5, 3, 15, 3, 5, 1.2, 0)
            tx, ty, zoom, resid = global_motion(flow[::4, ::4], textured(pgray)[::4, ::4], xs, ys)
            # translation in frame widths per frame, zoom as relative scale change per frame
            rows['tx'].append(tx / w); rows['ty'].append(ty / w); rows['zoom'].append(zoom)
            rows['residual'].append(resid / w)
        hists.append(hist)
        thumbs.append(cv2.resize(frame, fit(w, h, THUMB_SIDE), interpolation=cv2.INTER_AREA))
        prev = (gray, hist, edges, near, parts)
    feats = {k: np.array(v, np.float32) for k, v in rows.items()}
    feats['hist'] = np.array(hists, np.float32)
    feats['regionHd'] = np.array(region_hd, np.float32)
    feats['regionPd'] = np.array(region_pd, np.float32)
    feats['thumbs'] = thumbs
    feats['size'] = (w, h)
    return feats


# ---------------------------------------------------------------- cuts and shots
# Heuristics tuned on the two films in references/analyze.md (a kinetic-type launch film and a split-screen reel).
CUT_SCORE = 0.20        # a change measure (colour-histogram distance, 2 x grey difference, 0.6 x edge swap; whole frame
                        # or a half frame) at least this ...
CUT_RATIO = 3.0         # ... and this many times its median within +-0.5 s: motion is sustained, a cut is a spike
CUT_WINDOW_S = 0.5
MAX_TRANSITION_S = 0.4  # a burst of change longer than this is motion (a whip pan, a zoom), not an edit
MIN_SHOT_S = 0.12       # edits closer than this (4 frames) are one transition: a flash frame, a glitch, a whip into a cut
FLASH_S = 0.3           # ... and edits up to this far apart with the picture changing all the way between them
GRADUAL_D = 0.35        # dissolve: colour distance across +-0.5 s at least this ...
GRADUAL_SIDES = 0.4     # ... while each side changes less than this share of it (two steady states)


def bhattacharyya(a, b):
    return float(cv2.compareHist(a, b, cv2.HISTCMP_BHATTACHARYYA))


def change_signals(f):
    """Per-frame change measures, scaled so that a clear cut scores about 0.2 or more on at least one: colour
    histogram distance, grey difference and edge swap over the frame, then colour and grey per half frame."""
    out = [f['hd'].astype(np.float64), 2 * f['pd'].astype(np.float64), 0.6 * f['ecr'].astype(np.float64)]
    out += [f['regionHd'][:, i].astype(np.float64) for i in range(4)]
    out += [2 * f['regionPd'][:, i].astype(np.float64) for i in range(4)]
    for x in out:
        x[0] = 0
    return out


def local_baseline(x, half, guard=3):
    """Median of x around each frame, leaving out the frame and its close neighbours."""
    n, out = len(x), np.zeros(len(x))
    for i in range(n):
        lo, hi = max(1, i - half), min(n, i + half + 1)
        around = np.r_[x[lo:max(lo, i - guard)], x[min(hi, i + guard + 1):hi]]
        out[i] = np.median(around) if len(around) else 0
    return out


def runs(mask, bridge=1):
    """(first, last) index of each run of True, joining runs separated by <= bridge False frames."""
    out, i, n = [], 0, len(mask)
    while i < n:
        if not mask[i]:
            i += 1
            continue
        j = i
        while j + 1 < n and (mask[j + 1] or any(mask[j + 2:j + 2 + bridge])):
            j += 1
        out.append((i, j))
        i = j + 1
    return out


def detect_cuts(f, fps, score_min=CUT_SCORE, ratio_min=CUT_RATIO):
    hist, n = f['hist'], len(f['hd'])
    # each measure must spike on its own: busy edges (UI, foliage) must not mask a colour or brightness jump
    half = round(CUT_WINDOW_S * fps)
    signals = change_signals(f)
    ratios = [x / (local_baseline(x, half) + 0.03) for x in signals]
    passing = [np.where((x >= score_min) & (r >= ratio_min), x, 0) for x, r in zip(signals, ratios)]
    score = np.maximum.reduce(signals)
    strength = np.maximum.reduce(passing)
    ratio = np.maximum.reduce([np.where(p > 0, r, 0) for p, r in zip(passing, ratios)])
    hot = strength > 0
    cuts = []
    for a, b in runs(hot):
        if (b - a + 1) / fps > MAX_TRANSITION_S:
            continue
        k = a + int(np.argmax(strength[a:b + 1]))
        cuts.append({'frame': k, 'kind': 'cut' if a == b else 'fast transition', 'score': float(strength[k]),
                     'ratio': float(ratio[k]), 'frames': b - a + 1,
                     'change': bhattacharyya(hist[max(0, a - 1)], hist[min(n - 1, b + 1)])})
    # dissolves and slow wipes: two steady states joined by a gradual change
    k = max(2, round(0.5 * fps))
    across = np.zeros(n)
    for t in range(2 * k, n - 2 * k):
        d = bhattacharyya(hist[t - k], hist[t + k])
        if d >= GRADUAL_D and max(bhattacharyya(hist[t - 2 * k], hist[t - k]), bhattacharyya(hist[t + k], hist[t + 2 * k])) <= GRADUAL_SIDES * d:
            across[t] = d
    hard = [c['frame'] for c in cuts]
    for t in range(n):
        if across[t] and across[t] == across[max(0, t - k):t + k + 1].max() and not any(abs(t - h) <= 2 * k for h in hard):
            cuts.append({'frame': t, 'kind': 'dissolve', 'score': float(across[t]), 'ratio': None, 'frames': 2 * k, 'change': float(across[t])})
            hard.append(t)
    # one transition = one edit: edits closer than MIN_SHOT_S, or up to FLASH_S apart with the picture still changing
    # between them (a flash or a bloom fading out), are merged; a held picture between them is a shot of its own
    merged = []
    for c in sorted(cuts, key=lambda c: c['frame']):
        if merged:
            p = merged[-1]
            gap = (c['frame'] - p['frame']) / fps
            between = score[p['frame'] + 1:c['frame']]
            moving = len(between) and between.mean() >= 0.4 * min(p['score'], c['score'])
            if gap < MIN_SHOT_S or (gap < FLASH_S and moving):
                keep = dict(c if c['score'] > p['score'] else p)    # the edit point is the strongest jump
                keep.update(kind='fast transition', frames=c['frame'] - p['frame'] + c['frames'])
                merged[-1] = keep
                continue
        merged.append(c)
    return [c for c in merged if 0 < c['frame'] < n - 1], score


def make_shots(cuts, n, fps, duration):
    bounds = [0] + [c['frame'] for c in cuts] + [n]
    shots = []
    for i in range(len(bounds) - 1):
        a, b = bounds[i], bounds[i + 1]
        start, end = a / fps, (duration if i == len(bounds) - 2 else b / fps)
        shots.append({'index': i + 1, 'f0': a, 'f1': b, 'start': round(start, 3), 'end': round(end, 3),
                      'duration': round(end - start, 3), 'cutIn': cuts[i - 1]['kind'] if i else None})
    return shots


def pacing(shots, cuts, fps, duration):
    lengths = [s['duration'] for s in shots]
    times = [c['frame'] / fps for c in cuts]
    curve = []
    for sec in range(int(np.ceil(duration)) + 1):
        lo, hi = max(0.0, sec - 2.5), min(duration, sec + 2.5)
        if hi - lo > 0:
            curve.append({'t': sec, 'cutsPerMin': round(60 * sum(lo <= t < hi for t in times) / (hi - lo), 1)})
    inner = [p for p in curve if 2.5 <= p['t'] <= duration - 2.5] or curve
    fastest = max(inner, key=lambda p: p['cutsPerMin'])
    slowest = min(inner, key=lambda p: p['cutsPerMin'])
    return {'shots': len(shots), 'cuts': len(cuts), 'cutsPerMinute': round(60 * len(cuts) / duration, 1),
            'meanShot': round(float(np.mean(lengths)), 2), 'medianShot': round(float(np.median(lengths)), 2),
            'minShot': round(min(lengths), 2), 'maxShot': round(max(lengths), 2),
            'shotsUnder1s': round(sum(x < 1 for x in lengths) / len(lengths), 2),
            'cutsFirst5s': sum(t < 5 for t in times), 'cutsLast5s': sum(t >= duration - 5 for t in times),
            'fastestWindow': {'from': max(0, fastest['t'] - 2.5), 'to': min(duration, fastest['t'] + 2.5), 'cutsPerMin': fastest['cutsPerMin']},
            'slowestWindow': {'from': max(0, slowest['t'] - 2.5), 'to': min(duration, slowest['t'] + 2.5), 'cutsPerMin': slowest['cutsPerMin']},
            'curve': curve}


# ---------------------------------------------------------------- colour

def to_hex(bgr):
    b, g, r = (int(v) for v in bgr)
    return f'#{r:02X}{g:02X}{b:02X}'


def kmeans_palette(pixels, k, seed=7):
    """Dominant colours of BGR pixels: k-means in Lab, near-duplicates (dE < 10) merged, sorted by share."""
    pixels = np.ascontiguousarray(pixels.reshape(-1, 3), np.uint8)
    lab = cv2.cvtColor(pixels.reshape(-1, 1, 3), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    k = max(1, min(k, len(np.unique(pixels[:5000], axis=0))))
    cv2.setRNGSeed(seed)
    _, labels, centers = cv2.kmeans(lab, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
    shares = np.bincount(labels.ravel(), minlength=k) / len(labels)
    real = lambda c: np.array([c[0] * 100 / 255, c[1] - 128, c[2] - 128])
    groups = []
    for i in np.argsort(-shares):
        if shares[i] == 0:
            continue
        for g in groups:
            if np.linalg.norm(real(g['lab']) - real(centers[i])) < 10:
                w = g['share'] + shares[i]
                g['lab'] = (g['lab'] * g['share'] + centers[i] * shares[i]) / w
                g['share'] = w
                break
        else:
            groups.append({'lab': centers[i].copy(), 'share': float(shares[i])})
    out = []
    for g in sorted(groups, key=lambda g: -g['share']):
        bgr = cv2.cvtColor(np.clip(g['lab'], 0, 255).astype(np.uint8).reshape(1, 1, 3), cv2.COLOR_LAB2BGR)[0, 0]
        L, a, b = real(g['lab'])
        out.append({'hex': to_hex(bgr), 'share': round(g['share'], 3), 'lightness': round(float(L), 1),
                    'chroma': round(float(np.hypot(a, b)), 1)})
    return out


def shot_pixels(thumbs, a, b, frames=6):
    picks = np.linspace(a, b - 1, num=min(frames, b - a)).round().astype(int)
    return np.concatenate([thumbs[i].reshape(-1, 3) for i in picks])


FLAT_SHARE = 0.45   # a shot whose main colour covers this share of the frame has a flat (graphic) background


def tone(border_luma):
    return 'light' if border_luma >= 0.70 else 'dark' if border_luma <= 0.30 else 'mid'


# ---------------------------------------------------------------- motion

def classify_motion(energy, speed, zoom, residual, tx, ty):
    """Camera heuristics from the global (similarity) fit of the optical flow; speeds in frame widths per second."""
    if abs(zoom) >= 0.03 and abs(zoom) >= 0.5 * speed and abs(zoom) >= residual:
        return 'push in' if zoom > 0 else 'pull out'
    if speed >= 0.04 and speed >= 1.5 * residual:
        if abs(tx) >= abs(ty):
            return 'pan right' if tx < 0 else 'pan left'      # the picture drifts the other way
        return 'tilt down' if ty < 0 else 'tilt up'
    if energy < 0.5:
        return 'static hold'
    return 'static frame, motion inside'


def shot_measures(f, shots, fps):
    thumbs = f['thumbs']
    speed_all = np.hypot(f['tx'], f['ty'])
    for s in shots:
        a, b = s['f0'], s['f1']
        inner = np.arange(min(a + 2, b - 1), b) if b - a > 3 else np.arange(a + 1, max(a + 2, b))
        inner = inner[(inner > 0) & (inner < len(f['pd']))]
        med = lambda x: float(np.median(x[inner])) if len(inner) else 0.0
        energy = float(np.mean(f['pd'][inner])) * 100 if len(inner) else 0.0
        speed, zoom, resid = med(speed_all) * fps, med(f['zoom']) * fps, med(f['residual']) * fps
        tx, ty = med(f['tx']), med(f['ty'])
        border = float(np.median(f['border'][a:b]))
        s.update({'palette': kmeans_palette(shot_pixels(thumbs, a, b), 4),
                  'brightness': round(float(np.mean(f['luma'][a:b])), 3), 'contrast': round(float(np.mean(f['contrast'][a:b])), 3),
                  'background': tone(border), 'borderLuma': round(border, 3),
                  'motion': {'energy': round(energy, 2), 'globalSpeed': round(speed, 3), 'zoomRate': round(zoom, 3),
                             'localMotion': round(resid, 3), 'camera': classify_motion(energy, speed, zoom, resid, tx, ty)}})


# ---------------------------------------------------------------- frames for people and OCR

def collect_frames(src, meta, shots, n, workdir, sample_fps, extra=()):
    """One decode at OCR_SIDE: each shot's middle frame and a sample grid (sample_fps), saved as JPEGs."""
    fps = meta['fps']
    grid = sorted({min(n - 1, round(j * fps / sample_fps)) for j in range(int(n * sample_fps / fps) + 1)})
    mids = [(s['f0'] + s['f1'] - 1) // 2 for s in shots]
    side = min(OCR_SIDE, max(meta['width'], meta['height']))
    size = fit(meta['width'], meta['height'], side)
    paths = {}
    for i, frame in read_frames(src, meta['rate'], size, grid + mids + list(extra)):
        p = os.path.join(workdir, f'f{i:06d}.jpg')
        cv2.imwrite(p, frame, [cv2.IMWRITE_JPEG_QUALITY, 92])
        paths[i] = p
    return paths, grid, mids


def visual_segments(shots, fps):
    """Use shot boundaries and evenly sample the interior of each bounded segment."""
    segments = []
    window = max(1, round(6 * fps))
    for shot in shots:
        for first in range(shot['f0'], shot['f1'], window):
            last = min(first + window, shot['f1'])
            length = last - first
            count = min(length, 8, max(1, round(2 * length / fps)))
            frames = [first + (2 * i + 1) * length // (2 * count) for i in range(count)]
            segments.append({
                'shot': shot['index'], 'start': first / fps,
                'end': shot['end'] if last == shot['f1'] else last / fps,
                'frames': frames, 'sampleTimes': [i / fps for i in frames],
            })
    return segments


def run_vision(python, model, segments, paths, work):
    output = Path(work) / 'vision-result.json'
    groups = [[paths[frame] for frame in segment['frames']] for segment in segments]
    env = dict(os.environ, HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1',
               HF_HUB_DISABLE_TELEMETRY='1')
    cmd = [python, '-I', str(SCRIPTS / 'analyze_vision.py'), model, str(output)]
    subprocess.run(cmd, input=json.dumps(groups), text=True, stdout=sys.stderr, check=True, env=env)
    result = json.loads(output.read_text())
    result['segments'] = [segment | inference for segment, inference in
                          zip(segments, result['segments'], strict=True)]
    return result


VISION_LANG = {'pt': 'pt-BR', 'en': 'en-US', 'es': 'es-ES', 'fr': 'fr-FR', 'de': 'de-DE', 'it': 'it-IT'}


def run_ocr(paths, lang):
    """macOS Vision text recognition through scripts/ocr.swift; returns ({path: [lines]}, None) or (None, reason)."""
    if sys.platform != 'darwin':
        return None, 'OCR needs macOS Vision; not on macOS'
    if not shutil.which('swift'):
        return None, 'OCR needs the swift command (Xcode command line tools)'
    langs = ','.join(dict.fromkeys([VISION_LANG.get(lang, lang), 'en-US']))
    out = {}
    for i in range(0, len(paths), 150):
        try:
            r = run(['swift', str(SCRIPTS / 'ocr.swift'), '--langs', langs, *paths[i:i + 150]], timeout=600)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as e:
            return None, f'OCR failed: {getattr(e, "stderr", "") or e}'.strip()[:300]
        for item in json.loads(r.stdout or '[]'):
            out[item['path']] = item.get('lines', [])
    return out, None


def norm(text):
    text = unicodedata.normalize('NFKD', text.lower())
    return re.sub(r'[^a-z0-9 ]+', ' ', ''.join(c for c in text if not unicodedata.combining(c))).split()


def text_key(line):
    """Identity of a text line for spotting overlays that stay put: its words (2+ letters) and a coarse position."""
    return (' '.join(t for t in norm(line['text']) if len(t) >= 2), round(line['x'] * 5), round(line['y'] * 5))


def analyse_text(samples, ocr, words, meta, shot_of):
    """Sorts each sample's OCR lines into recurring overlays (a logo bug or watermark in place, or text on a prop that
    keeps coming back across shots), captions (text that matches the speech, over a picture) and type (everything
    else, including type that speaks the voice-over on a flat ground)."""
    short = min(meta['width'], meta['height'])
    placed, anywhere = {}, {}
    for s in samples:
        keys = {text_key(line) for line in ocr.get(s['path'], [])}
        for key in keys:
            placed[key] = placed.get(key, 0) + 1
        for text in {k[0] for k in keys}:
            anywhere.setdefault(text, []).append(shot_of(s['frame'])['index'])
    enough = len(samples) >= 4
    persistent = {k for k, c in placed.items() if k[0] and enough and c >= 0.4 * len(samples)}
    roaming = {t for t, shots_seen in anywhere.items()
               if t and enough and len(shots_seen) >= 0.15 * len(samples) and len(set(shots_seen)) >= 4}
    persistent |= {k for k in placed if k[0] in roaming}
    spoken_items = []
    for s in samples:
        spoken = set()
        for w in words or []:
            if s['t'] - 3.0 <= w['start'] <= s['t'] + 2.0:     # captions often show the whole phrase being spoken
                spoken.update(norm(w['word']))
        s['type'], s['captions'], s['overlay'] = [], [], []
        for line in ocr.get(s['path'], []):
            tokens = norm(line['text'])
            if line.get('confidence', 1) < 0.4 or len(''.join(tokens)) < 2:
                continue
            item = {'text': line['text'], 'height': round(line['h'] * meta['height'] / short, 4),
                    'heightPx': round(line['h'] * meta['height']), 'y': round(line['y'] + line['h'] / 2, 3)}
            if text_key(line) in persistent:
                s['overlay'].append(item)
            elif spoken and sum(t in spoken for t in tokens) >= 0.6 * len(tokens):
                item['spoken'] = True
                spoken_items.append((s, item))
            else:
                s['type'].append(item)
    echo = 0
    for s, item in spoken_items:
        if shot_of(s['frame'])['palette'][0]['share'] >= FLAT_SHARE:
            echo += 1
            s['type'].append(item)
        else:
            s['captions'].append(item)
    return {'persistent': sorted({k[0] for k in persistent}), 'spokenText': len(spoken_items), 'spokenTextOnFlat': echo}


HEADLINE = 0.035    # a type line at least this tall (share of the short side) is a headline, not UI or small print


def headlines(sample, n=3):
    """The sample's largest type lines (headline-sized only), largest first."""
    return sorted((l for l in sample.get('type', []) if l['height'] >= HEADLINE), key=lambda l: -l['height'])[:n]


def trigrams(text):
    t = ' '.join(norm(text))
    return {t[i:i + 3] for i in range(max(1, len(t) - 2))}


def type_beats(samples):
    """Times where new headline type appears (not captions, overlays or small print): the headline text differs
    from the last one shown (character-trigram overlap under 40 %, robust to OCR slips); a blank in between is ignored."""
    beats, prev = [], None
    for s in samples:
        cur = trigrams(' '.join(l['text'] for l in headlines(s)))
        if not cur or cur == {''}:
            continue
        if prev is not None and len(cur & prev) / len(cur | prev) < 0.4:
            beats.append(s['t'])
        prev = cur
    return beats


def shot_text(shots, samples, have_ocr):
    for s in shots:
        inside = [x for x in samples if s['f0'] <= x['frame'] < s['f1']]
        flat = s['palette'][0]['share'] >= FLAT_SHARE if s['palette'] else False
        if have_ocr:
            typed = [x for x in inside if x['type']]
            cap = [x for x in inside if x['captions']]
            heights = [l['height'] for x in typed for l in x['type']]
            texts = list(dict.fromkeys(' / '.join(l['text'] for l in headlines(x)) for x in typed if headlines(x)))
            share = len(typed) / len(inside) if inside else 0
            big = max(heights, default=0)
            if share >= 0.5 and big >= 0.06 and flat:
                kind = 'kinetic type'
            elif share >= 0.5:
                kind = 'text over picture'
            elif cap and len(cap) >= 0.5 * len(inside):
                kind = 'captions only'
            else:
                kind = 'no text'
            s['text'] = {'kind': kind, 'textShare': round(share, 2), 'maxHeight': round(big, 3), 'texts': texts[:4],
                         'changes': max(0, len(texts) - 1), 'captioned': bool(cap), 'measured': 'ocr'}
        else:
            still = s['motion']['camera'] in ('static hold', 'static frame, motion inside')
            s['text'] = {'kind': 'likely type card' if flat and still and s['contrast'] >= 0.08 else 'unknown',
                         'measured': 'heuristic (no OCR): flat background, still camera, contrast'}


# ---------------------------------------------------------------- audio

AUDIO_SR = 22050
PULSE_MIN = 0.1     # below this pulse clarity the tempo estimate is noise (heuristic: the speech-only reel scores ~0.05)


def decode_audio(src):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vn', '-ac', '1', '-ar', str(AUDIO_SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def loudness(src):
    err = subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-i', src, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summary = err[err.rfind('Summary:'):] if 'Summary:' in err else err
    grab = lambda pat: (lambda m: float(m.group(1)) if m and m.group(1) != '-inf' else None)(re.search(pat, summary))
    return {'integratedLufs': grab(r'I:\s+(-?[\d.]+|-inf) LUFS'), 'rangeLu': grab(r'LRA:\s+(-?[\d.]+) LU'),
            'truePeakDbfs': grab(r'Peak:\s+(-?[\d.]+|-inf) dBFS')}


def onset_envelope(x, hop=512, nfft=2048):
    """Spectral flux of the log spectrum: how much new energy each hop brings."""
    nf = max(0, (len(x) - nfft) // hop + 1)
    win = np.hanning(nfft).astype(np.float32)
    prev, env = None, np.zeros(nf)
    for c in range(0, nf, 512):
        idx = (np.arange(c, min(nf, c + 512)) * hop)[:, None] + np.arange(nfft)[None, :]
        mag = np.log1p(100 * np.abs(np.fft.rfft(x[idx] * win, axis=1)))
        if prev is not None:
            mag_all = np.vstack([prev[None], mag])
        else:
            mag_all = np.vstack([mag[:1], mag])
        env[c:c + len(mag)] = np.maximum(0, np.diff(mag_all, axis=0)).sum(axis=1)
        prev = mag[-1]
    rate = AUDIO_SR / hop
    smooth = np.convolve(env, np.ones(int(rate // 2)) / int(rate // 2), mode='same') if len(env) > rate else env.mean()
    return np.maximum(0, env - smooth), rate


def estimate_tempo(env, rate):
    """Tempo from the autocorrelation of the onset envelope, weighted by a log-normal prior around 120 BPM."""
    if len(env) < rate * 4 or not env.any():
        return None
    e = env - env.mean()
    spec = np.fft.rfft(e, 2 * len(e))
    ac = np.fft.irfft(np.abs(spec) ** 2)[:len(e)]
    ac /= ac[0] if ac[0] else 1
    lo, hi = int(60 * rate / 220), int(np.ceil(60 * rate / 50))
    cands = []
    for lag in range(lo, min(hi, len(ac) // 2)):
        bpm = 60 * rate / lag
        prior = np.exp(-0.5 * (np.log2(bpm / 120) / 0.9) ** 2)
        cands.append(((ac[lag] + 0.5 * ac[2 * lag]) * prior, lag))
    if not cands:
        return None
    _, lag = max(cands)
    a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
    frac = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) else 0
    period = lag + float(np.clip(frac, -0.5, 0.5))
    bpm = 60 * rate / period
    # beat phase: the offset whose grid collects the most onset energy
    phases = np.arange(0, period, 1.0)
    grid = lambda ph: np.arange(ph, len(env), period).round().astype(int)
    phase = max(phases, key=lambda ph: env[grid(ph)[grid(ph) < len(env)]].mean())
    beats = [round(float(i / rate), 3) for i in np.arange(phase, len(env), period)]
    return {'bpm': round(bpm, 1), 'pulseClarity': round(float(b), 3), 'beats': beats,
            'alternatives': [round(bpm / 2, 1), round(bpm * 2, 1)]}


def floor_under_voice(x, words):
    """Does something play under the voice? The quiet end (10th percentile) of the 100 ms level while the voice
    runs, against its median: a dry voice edit drops 25+ dB in its pauses, a voice over a bed only a few."""
    a, b = (words[0]['start'], words[-1]['end']) if words else (0, len(x) / AUDIO_SR)
    seg = x[int(a * AUDIO_SR):int(b * AUDIO_SR)]
    hop = int(AUDIO_SR * 0.1)
    n = len(seg) // hop
    if n < 10:
        return None
    level = 20 * np.log10(np.sqrt(np.mean(seg[:n * hop].reshape(n, hop) ** 2, axis=1)) + 1e-9)
    p10, p50 = float(np.percentile(level, 10)), float(np.median(level))
    return {'medianDbfs': round(p50, 1), 'floorDbfs': round(p10, 1), 'floorBelowMedianDb': round(p50 - p10, 1),
            'continuousBed': p10 > -45 and p50 - p10 < 18}


def envelope_db(x, step=0.1):
    hop = int(AUDIO_SR * step)
    n = len(x) // hop
    if not n:
        return []
    rms = np.sqrt(np.mean(x[:n * hop].reshape(n, hop) ** 2, axis=1))
    return [round(float(v), 1) for v in 20 * np.log10(rms + 1e-9)]


# ---------------------------------------------------------------- speech

def venv_python():
    cache = os.environ.get('XDG_CACHE_HOME') or os.path.join(os.path.expanduser('~'), '.cache')
    venv = os.environ.get('CLIDEO_VENV') or os.path.join(cache, 'clideo', 'venv')
    py = os.path.join(venv, 'bin', 'python')
    return py if os.path.exists(py) else sys.executable


def transcribe(src, out, lang, model):
    run([venv_python(), '-I', str(SCRIPTS / 'transcribe.py'), src, out, '--lang', lang, '--model', model], timeout=3600)
    return json.load(open(out))


def sentences(words, gap=0.6):
    out, cur = [], []
    flush = lambda: cur and out.append({'text': ' '.join(w['word'] for w in cur), 'start': cur[0]['start'],
                                        'end': cur[-1]['end'], 'words': len(cur)})
    for w in words:
        if cur and w['start'] - cur[-1]['end'] >= gap:
            flush(); cur = []
        cur.append(w)
        if re.search(r'[.!?…]["\')]*$', w['word']):
            flush(); cur = []
    flush()
    return out


CTA = {
    'en': r'\b(follow|subscribe|comment|save (this|it)|share|link in (the )?bio|sign up|try it|download|get started|learn more|visit|join|book a|start (your|for free)|available (now|today))\b',
    'pt': r'\b(segue|siga|me segue|comenta|comente|salva|salve|compartilh\w*|link na bio|baixe|baixa|teste|experimente|inscrev\w*|acesse|clica|clique|manda|chama)\b',
    'es': r'\b(sigue|s[ií]gueme|comenta|guarda|comparte|link en (la )?bio|descarga|prueba|suscr[ií]bete|visita)\b',
}


def speech_summary(words, lines, duration, lang):
    if not words:
        return None
    speaking = sum(l['end'] - l['start'] for l in lines)
    hook = lines[0]
    pattern = CTA.get(lang.split('-')[0], CTA['en'])
    late = [l for l in lines if l['end'] >= 0.7 * duration]
    cta = next((l for l in reversed(late) if re.search(pattern, l['text'], re.I)), None)
    return {'words': len(words), 'wpmOverall': round(60 * len(words) / duration, 1),
            'wpmWhileSpeaking': round(60 * len(words) / speaking, 1) if speaking else None,
            'speechShare': round(speaking / duration, 2), 'firstWordAt': words[0]['start'], 'lastWordAt': words[-1]['end'],
            'hook': hook, 'hookFirst3s': ' '.join(w['word'] for w in words if w['start'] < 3.0),
            'cta': cta, 'closingLine': lines[-1], 'ctaFound': cta is not None,
            'lowConfidenceWords': sum(w.get('probability', 1) < 0.5 for w in words)}


# ---------------------------------------------------------------- images

FONT = cv2.FONT_HERSHEY_SIMPLEX
INK, PAPER, BAND = (235, 235, 235), (30, 30, 30), (52, 52, 52)


def hex_bgr(h):
    return tuple(int(h[i:i + 2], 16) for i in (5, 3, 1))


def tile(path, side, label, sub=None, swatches=None):
    img = cv2.imread(path)
    h, w = img.shape[:2]
    tw, th = fit(w, h, side)
    img = cv2.resize(img, (tw, th), interpolation=cv2.INTER_AREA)
    band_h = 22 + (16 if sub else 0) + (10 if swatches else 0)
    band = np.full((band_h, tw, 3), BAND, np.uint8)
    cv2.putText(band, label, (6, 16), FONT, 0.45, INK, 1, cv2.LINE_AA)
    if sub:
        cv2.putText(band, sub, (6, 32), FONT, 0.38, (180, 180, 180), 1, cv2.LINE_AA)
    if swatches:
        x = 0
        for sw in swatches:
            x2 = x + max(1, round(sw['share'] * tw))
            band[-10:, x:x2] = hex_bgr(sw['hex'])
            x = x2
    return np.vstack([img, band])


def grid(tiles, cols, pad=4):
    th = max(t.shape[0] for t in tiles); tw = max(t.shape[1] for t in tiles)
    rows = (len(tiles) + cols - 1) // cols
    out = np.full((rows * (th + pad) + pad, cols * (tw + pad) + pad, 3), PAPER, np.uint8)
    for i, t in enumerate(tiles):
        y, x = pad + (i // cols) * (th + pad), pad + (i % cols) * (tw + pad)
        out[y:y + t.shape[0], x:x + t.shape[1]] = t
    return out


SHORT = {'static frame, motion inside': 'inner motion', 'static hold': 'hold', 'kinetic type': 'type',
         'text over picture': 'text', 'captions only': 'captions', 'likely type card': 'type?'}


def contact_sheet(shots, paths, meta, out):
    cols = 6 if meta['orientation'] == 'horizontal' else 10 if meta['orientation'] == 'vertical' else 8
    tiles = []
    for s in shots:
        mid = (s['f0'] + s['f1'] - 1) // 2
        kind = SHORT.get(s.get('text', {}).get('kind', ''), '')
        sub = ' | '.join(x for x in (s['background'], SHORT.get(s['motion']['camera'], s['motion']['camera']), kind) if x)
        chars = fit(meta['width'], meta['height'], TILE_SIDE)[0] // 7
        tiles.append(tile(paths[mid], TILE_SIDE, f"#{s['index']} {s['start']:.2f}-{s['end']:.2f}s", sub[:chars], s['palette']))
    cv2.imwrite(out, grid(tiles, cols))


def strip(grid_frames, paths, fps, meta, out):
    cols = 10 if meta['orientation'] == 'horizontal' else 15
    seconds = [i for i in grid_frames if abs(i / fps - round(i / fps)) < 0.5 / fps]
    tiles = [tile(paths[i], STRIP_SIDE, f'{i / fps:.0f}s') for i in seconds]
    cv2.imwrite(out, grid(tiles, cols))


def timeline(data, out, width=1400):
    dur = data['source']['duration']
    left, right = 120, 20
    pw = width - left - right
    x = lambda t: int(left + pw * min(max(t, 0), dur) / dur)
    rows = [('shots', 46), ('cuts/min', 80), ('loudness', 70), ('speech', 22), ('captions', 22), ('type', 22)]
    height = sum(h + 8 for _, h in rows) + 34
    img = np.full((height, width, 3), PAPER, np.uint8)
    y = 8
    for name, h in rows:
        cv2.putText(img, name, (8, y + h // 2 + 5), FONT, 0.45, INK, 1, cv2.LINE_AA)
        cv2.rectangle(img, (left, y), (left + pw, y + h), BAND, -1)
        if name == 'shots':
            for s in data['shots']:
                cv2.rectangle(img, (x(s['start']), y), (x(s['end']), y + h), hex_bgr(s['palette'][0]['hex']), -1)
                cv2.line(img, (x(s['start']), y), (x(s['start']), y + h), (0, 0, 0), 1)
        elif name == 'cuts/min':
            curve = data['pacing']['curve']
            top = max([p['cutsPerMin'] for p in curve] + [1])
            pts = np.array([[x(p['t']), y + h - int(h * p['cutsPerMin'] / top)] for p in curve], np.int32)
            cv2.polylines(img, [pts], False, (90, 200, 255), 2, cv2.LINE_AA)
            cv2.putText(img, f'{top:.0f}', (left + 4, y + 12), FONT, 0.38, INK, 1, cv2.LINE_AA)
        elif name == 'loudness' and data['audio'].get('envelopeDb'):
            env = data['audio']['envelopeDb']
            pts = np.array([[x(i * 0.1), y + h - int(h * (max(-60, v) + 60) / 60)] for i, v in enumerate(env)], np.int32)
            cv2.polylines(img, [pts], False, (140, 230, 140), 1, cv2.LINE_AA)
        elif name == 'speech':
            for l in (data.get('speech') or {}).get('lines', []):
                cv2.rectangle(img, (x(l['start']), y + 3), (max(x(l['start']) + 1, x(l['end'])), y + h - 3), (255, 190, 120), -1)
        elif name in ('captions', 'type'):
            key = 'captions' if name == 'captions' else 'type'
            step = 1 / data['text']['sampleFps'] if data['text'].get('sampleFps') else 0.5
            for smp in data['text'].get('samples', []):
                if smp.get(key):
                    cv2.rectangle(img, (x(smp['t'] - step / 2), y + 3), (x(smp['t'] + step / 2), y + h - 3),
                                  (120, 120, 255) if key == 'type' else (200, 160, 255), -1)
        y += h + 8
    for t in range(0, int(dur) + 1, 5):
        cv2.line(img, (x(t), y - 4), (x(t), y), INK, 1)
        cv2.putText(img, f'{t}s', (x(t) - 8, y + 16), FONT, 0.4, INK, 1, cv2.LINE_AA)
    cv2.imwrite(out, img)


# ---------------------------------------------------------------- structure and the derived recipe

def blocks(duration):
    edges = [0.0, min(3.0, duration)]
    end_start = max(edges[-1], duration - 5)
    t = edges[-1]
    while t + 10 < end_start - 2:
        t += 10
        edges.append(t)
    if end_start > edges[-1]:
        edges.append(end_start)
    if duration > edges[-1]:
        edges.append(duration)
    names = ['hook'] + ['body'] * (len(edges) - 3) + ['end'] if len(edges) > 2 else ['all']
    return [(names[i], edges[i], edges[i + 1]) for i in range(len(edges) - 1)]


def structure(data):
    out = []
    shots, samples = data['shots'], data['text'].get('samples', [])
    words = (data.get('speech') or {}).get('wordList', [])
    for name, a, b in blocks(data['source']['duration']):
        inside = [s for s in shots if s['start'] < b and s['end'] > a]
        cuts = [s for s in shots if a < s['start'] < b]
        seen = []
        for smp in samples:
            if a <= smp['t'] < b:
                for l in headlines(smp):
                    if l['text'] not in seen:
                        seen.append(l['text'])
        tones = {}
        for s in inside:
            overlap = min(b, s['end']) - max(a, s['start'])
            tones[s['background']] = tones.get(s['background'], 0) + overlap
        out.append({'part': name, 'from': round(a, 2), 'to': round(b, 2), 'cuts': len(cuts),
                    'cutsPerMin': round(60 * len(cuts) / (b - a), 1) if b > a else 0,
                    'background': max(tones, key=tones.get) if tones else None,
                    'onScreen': seen[:4], 'spoken': ' '.join(w['word'] for w in words if a <= w['start'] < b)[:160]})
    return out


def runtime_share(shots, key):
    total = sum(s['duration'] for s in shots) or 1
    share = {}
    for s in shots:
        k = key(s)
        share[k] = share.get(k, 0) + s['duration'] / total
    return {k: round(v, 2) for k, v in sorted(share.items(), key=lambda kv: -kv[1])}


def recipe(data):
    """Suggestions derived from the measurements: how to make something that measures the same."""
    p, src, out = data['pacing'], data['source'], []
    out.append(f"Pace: cut every {p['medianShot']:.2f} s on median (mean {p['meanShot']:.2f} s, {p['cutsPerMinute']:.0f} cuts/min); "
               f"{p['shotsUnder1s']:.0%} of shots are under 1 s. The fastest 5 s run at {p['fastestWindow']['cutsPerMin']:.0f}/min "
               f"({p['fastestWindow']['from']:.0f}-{p['fastestWindow']['to']:.0f} s), the slowest at {p['slowestWindow']['cutsPerMin']:.0f}/min.")
    if p['cutsFirst5s']:
        out.append(f"Open hot: {p['cutsFirst5s']} cuts in the first 5 s ({12 * p['cutsFirst5s']:.0f}/min against {p['cutsPerMinute']:.0f}/min overall).")
    last = data['shots'][-1]
    end_card = data['text'].get('endCard')
    out.append(f"Hold the last shot {last['duration']:.1f} s ({last['background']} background" +
               (f", end card: {' / '.join(end_card)}" if end_card else '') + ').')
    tb = data['text'].get('typeBeatsPerMinute')
    if tb and tb > p['cutsPerMinute']:
        out.append(f"Type moves faster than the picture: on-screen text changes {tb:.0f} times/min against {p['cutsPerMinute']:.0f} cuts/min - "
                   f"animate words in and out inside a shot rather than cutting for every line.")
    pal = data['palette']['overall']
    base = [c['hex'] for c in pal if c['chroma'] < 15][:3]
    accents = [c['hex'] for c in pal if c['chroma'] >= 30][:3]
    listed = ', '.join('{} ({:.0%})'.format(c['hex'], c['share']) for c in pal[:6])
    out.append(f"Palette: {listed}." +
               (f" Neutrals {', '.join(base)}" if base else '') + (f"; accents {', '.join(accents)}." if accents else ''))
    bg = data['palette']['backgroundShare']
    out.append('Backgrounds: ' + ', '.join(f'{k} {v:.0%}' for k, v in bg.items()) + ' of the runtime.')
    tk = data['text'].get('kindShare')
    if tk:
        out.append('Text on screen: ' + ', '.join(f'{k} {v:.0%}' for k, v in tk.items()) + ' of the runtime.' +
                   (f" Headline type {data['text']['typeHeightPx']['median']} px tall on median (p90 {data['text']['typeHeightPx']['p90']} px, "
                    f"{data['text']['typeHeightPx']['shortSideShare']:.0%} of the short side) at {src['width']}x{src['height']}."
                    if data['text'].get('typeHeightPx') else ''))
    cap = data['text'].get('captionPlacement')
    if cap:
        out.append(f"Captions sit at {cap['yCenter']:.0%} of the frame height, {cap['heightPx']} px tall lines ({cap['samples']} samples).")
    cam = data['motionShare']
    out.append('Camera: ' + ', '.join(f'{k} {v:.0%}' for k, v in cam.items()) + ' of the runtime.')
    a = data['audio']
    if a.get('integratedLufs') is not None:
        out.append(f"Master to {a['integratedLufs']:.0f} LUFS integrated (true peak {a['truePeakDbfs']} dBFS, range {a['rangeLu']} LU).")
    t = a.get('tempo')
    if t:
        if t['pulseClarity'] < PULSE_MIN:
            out.append(f"No steady musical pulse to cut to (pulse clarity {t['pulseClarity']:.2f} < {PULSE_MIN}); the {t['bpm']:.0f} BPM estimate is not reliable.")
            t = None
    if t:
        msg = f"Music pulse: {t['bpm']:.0f} BPM (pulse clarity {t['pulseClarity']:.2f}; half/double {t['alternatives'][0]:.0f}/{t['alternatives'][1]:.0f})."
        al = a.get('cutsOnBeat')
        if al:
            verdict = 'cut on the beat' if al['share'] >= 1.5 * al['chance'] and al['share'] >= 0.3 else 'cuts are not locked to the beat'
            msg += f" {al['share']:.0%} of cuts land within {al['toleranceS'] * 1000:.0f} ms of a beat (chance {al['chance']:.0%}): {verdict}."
        out.append(msg)
    sp = data.get('speech')
    if sp:
        out.append(f"Voice: {sp['wpmWhileSpeaking']:.0f} words/min while speaking, speech over {sp['speechShare']:.0%} of the runtime, first word at {sp['firstWordAt']:.1f} s.")
        out.append(f"Hook ({sp['hook']['start']:.1f}-{sp['hook']['end']:.1f} s): \"{sp['hook']['text']}\".")
        if sp['cta']:
            out.append(f"CTA ({sp['cta']['start']:.1f}-{sp['cta']['end']:.1f} s): \"{sp['cta']['text']}\".")
        else:
            out.append(f"No spoken CTA keyword; it closes on \"{sp['closingLine']['text']}\" at {sp['closingLine']['start']:.1f} s.")
        bed = a.get('bedUnderVoice')
        if bed:
            msg = f"Under the voice: the level never drops more than {bed['floorBelowMedianDb']:.0f} dB below its median (floor {bed['floorDbfs']:.0f} dBFS)"
            if not bed['continuousBed']:
                msg += ' - the pauses fall to near silence (a dry voice edit).'
            elif sp['speechShare'] >= 0.85:
                msg += f" - but speech covers {sp['speechShare']:.0%} of the runtime, so a bed and a pause-free edit look the same here; listen before copying."
            else:
                msg += ' - a continuous bed (music/ambience) runs under the speech.'
            out.append(msg)
    else:
        out.append('No transcript, so speech presence, pace and the hook/CTA lines were not measured.')
    return out


# ---------------------------------------------------------------- report

def fmt_palette(pal, n=4):
    return ' '.join(f"`{c['hex']}` {c['share']:.0%}" for c in pal[:n])


def report(data):
    src, p, a = data['source'], data['pacing'], data['audio']
    L = [f"# Reference analysis: {Path(src['path']).name}", '',
         f"{src['width']}x{src['height']} ({src['orientation']}), {src['duration']:.2f} s, {src['sourceFps']} fps "
         f"(analysed at {data['params']['analysisFps']:.3f} fps). Images: `contact-sheet.png` (one frame per shot), "
         f"`strip-1fps.png`, `timeline.png`.", '',
         '## Measurements', '',
         '### Shots and pacing', '',
         f"- Shots: **{p['shots']}** ({p['cuts']} edits: " + ', '.join(f'{v} {k}' for k, v in data['cutKinds'].items()) + ')',
         f"- Shot length: median **{p['medianShot']} s**, mean {p['meanShot']} s, min {p['minShot']} s, max {p['maxShot']} s; {p['shotsUnder1s']:.0%} under 1 s",
         f"- Cuts per minute: **{p['cutsPerMinute']}**; first 5 s: {p['cutsFirst5s']} cuts, last 5 s: {p['cutsLast5s']}",
         f"- Fastest 5 s: {p['fastestWindow']['from']:.1f}-{p['fastestWindow']['to']:.1f} s at {p['fastestWindow']['cutsPerMin']}/min; "
         f"slowest: {p['slowestWindow']['from']:.1f}-{p['slowestWindow']['to']:.1f} s at {p['slowestWindow']['cutsPerMin']}/min",
         '- Pacing curve (cuts/min, 5 s window, every 5 s): ' + ' '.join(f"{c['t']}s:{c['cutsPerMin']:.0f}" for c in p['curve'][::5]), '',
         '| # | start | end | dur | cut in | background | palette | motion (energy) | text |', '|---|---|---|---|---|---|---|---|---|']
    for s in data['shots']:
        t = s.get('text', {})
        texts = '; '.join(t.get('texts', [])[:2]).replace('|', '/')
        L.append(f"| {s['index']} | {s['start']:.2f} | {s['end']:.2f} | {s['duration']:.2f} | {s['cutIn'] or '-'} | {s['background']} | "
                 f"{fmt_palette(s['palette'], 3)} | {s['motion']['camera']} ({s['motion']['energy']:.1f}) | {t.get('kind', '-')}{': ' + texts[:60] if texts else ''} |")
    pal = data['palette']
    L += ['', '### Colour and light', '',
          f"- Overall palette (duration-weighted): {fmt_palette(pal['overall'], 6)}",
          '- Backgrounds by runtime: ' + ', '.join(f'{k} {v:.0%}' for k, v in pal['backgroundShare'].items()),
          f"- Brightness (mean luma): {pal['brightness']:.2f}; contrast (luma SD): {pal['contrast']:.2f}", '',
          '### Motion', '',
          '- Camera by runtime: ' + ', '.join(f'{k} {v:.0%}' for k, v in data['motionShare'].items()),
          f"- Motion energy (mean frame difference, % of full scale): median shot {data['motionEnergy']['median']}, max {data['motionEnergy']['max']}", '',
          '### Text on screen', '']
    tx = data['text']
    if tx.get('ocr'):
        L += [f"- OCR: {tx['ocr']} on {len(tx['samples'])} frames ({tx['sampleFps']} per second + one per shot)",
              '- Shots by text kind (runtime): ' + ', '.join(f'{k} {v:.0%}' for k, v in tx['kindShare'].items()),
              f"- Type beats (on-screen type changes): {len(tx['typeBeats'])} ({tx['typeBeatsPerMinute']}/min)"]
        if tx.get('typeHeightPx'):
            L.append(f"- Headline height (largest type line per frame): median {tx['typeHeightPx']['median']} px "
                     f"({tx['typeHeightPx']['shortSideShare']:.0%} of the short side), p90 {tx['typeHeightPx']['p90']} px")
        if tx.get('spokenText'):
            L.append(f"- Text lines that match the words spoken around them: {tx['spokenText']}, of which {tx['spokenTextOnFlat']} on flat "
                     f"backgrounds (counted as type that speaks the voice-over) and the rest over a picture (counted as captions)")
        if tx.get('captionPlacement'):
            c = tx['captionPlacement']
            L.append(f"- Captions (text matching the speech): {c['samples']} samples, centred at {c['yCenter']:.0%} of the height, lines {c['heightPx']} px")
        if tx.get('persistent'):
            L.append('- Recurring text left out of the type measures (logo bug, watermark, a prop): ' + ', '.join(f'"{t}"' for t in tx['persistent']))
    else:
        L.append(f"- OCR skipped: {tx.get('skipped')}. Shots flagged `likely type card` come from a heuristic (flat background, still camera, contrast).")
    sp = data.get('speech')
    L += ['', '### Audio', '']
    if a.get('present'):
        L += [f"- Loudness: {a['integratedLufs']} LUFS integrated, range {a['rangeLu']} LU, true peak {a['truePeakDbfs']} dBFS"]
        t = a.get('tempo')
        if t:
            L.append(f"- Tempo: {t['bpm']} BPM (pulse clarity {t['pulseClarity']}: autocorrelation of the onsets at the beat lag; under {PULSE_MIN} = no usable pulse); half/double: {t['alternatives']}")
        if a.get('cutsOnBeat'):
            c = a['cutsOnBeat']
            L.append(f"- Cuts within {c['toleranceS'] * 1000:.0f} ms of a beat: {c['share']:.0%} (chance: {c['chance']:.0%})")
        if a.get('bedUnderVoice'):
            b = a['bedUnderVoice']
            L.append(f"- Level floor (10th percentile of 100 ms RMS{' while the voice runs' if sp else ''}): {b['floorDbfs']} dBFS, "
                     f"{b['floorBelowMedianDb']} dB under the median {b['medianDbfs']} dBFS -> {'continuous bed' if b['continuousBed'] else 'drops to near silence'}")
    else:
        L.append('- No audio stream.')
    L += ['', '### Speech', '']
    if sp:
        L += [f"- {sp['words']} words; {sp['wpmWhileSpeaking']} words/min while speaking ({sp['wpmOverall']} over the whole runtime); speech covers {sp['speechShare']:.0%}",
              f"- First word at {sp['firstWordAt']} s, last word ends at {sp['lastWordAt']} s; {sp['lowConfidenceWords']} low-confidence words",
              f"- Hook line ({sp['hook']['start']:.2f}-{sp['hook']['end']:.2f} s): \"{sp['hook']['text']}\"",
              f"- Spoken in the first 3 s: \"{sp['hookFirst3s']}\"",
              (f"- CTA line ({sp['cta']['start']:.2f}-{sp['cta']['end']:.2f} s): \"{sp['cta']['text']}\"" if sp['cta']
               else f"- No CTA keyword in the last 30 %; closing line ({sp['closingLine']['start']:.2f} s): \"{sp['closingLine']['text']}\""),
              '', '<details><summary>Lines</summary>', '']
        L += [f"- {l['start']:.2f}-{l['end']:.2f} {l['text']}" for l in sp['lines']]
        L += ['', '</details>']
    else:
        L.append(f"- No transcript ({data.get('speechSkipped') or 'skipped'}): speech presence, words per minute and hook/CTA lines not measured.")
    L += ['', '### Structure by time', '', '| part | from-to (s) | cuts/min | background | on screen | spoken |', '|---|---|---|---|---|---|']
    for b in data['structure']:
        L.append(f"| {b['part']} | {b['from']:.1f}-{b['to']:.1f} | {b['cutsPerMin']} | {b['background']} | "
                 f"{' / '.join(b['onScreen'])[:70].replace('|', '/')} | {b['spoken'][:80].replace('|', '/')} |")
    if visual := data.get('visual'):
        L += ['', '## Local visual descriptions', '',
              f"Model: `{visual['model']}`. Review these descriptions against the sampled frames and original footage.", '',
              '| Shot | Range (s) | Sample times (s) | Description |', '|---|---|---|---|']
        for segment in visual['segments']:
            times = ', '.join(f'{t:.2f}' for t in segment['sampleTimes'])
            description = segment['description'].replace('|', r'\|').replace('<', '&lt;')
            L.append(f"| {segment['shot']} | {segment['start']:.2f}–{segment['end']:.2f} | {times} | {description} |")
    L += ['', '---', '', '## How to recreate this (derived from the numbers above - suggestions, not measurements)', '']
    L += [f'- {r}' for r in data['recipe']]
    L += ['', '## Method and limits', '',
          f"- Cuts: a frame whose change score (max of HSV-histogram Bhattacharyya distance, 2 x grey difference, 0.6 x edge-swap ratio) is "
          f">= {data['params']['cutScore']} and >= {data['params']['cutRatio']} x the median change within +-{CUT_WINDOW_S} s; bursts up to {MAX_TRANSITION_S} s "
          f"are one transition; dissolves need a colour distance >= {GRADUAL_D} across +-0.5 s between two steady states; edits closer than {MIN_SHOT_S} s merge.",
          '- Animated type that builds on the same background is not a cut: it shows up as type beats (OCR), not shots.',
          '- Camera labels come from a similarity fit of optical flow (160 px frames); flat graphics read as static. All thresholds are heuristics.',
          '- Tempo is an autocorrelation estimate of the whole mix; under a voice the pulse clarity drops and the BPM is less reliable.']
    return '\n'.join(L) + '\n'


# ---------------------------------------------------------------- main

def jsonable(x):
    if isinstance(x, dict):
        return {k: jsonable(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [jsonable(v) for v in x]
    if isinstance(x, (np.floating,)):
        return round(float(x), 4)
    if isinstance(x, (np.integer,)):
        return int(x)
    if isinstance(x, float):
        return round(x, 4)
    return x


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument('video'); ap.add_argument('outdir')
    ap.add_argument('--lang', default='en', help='spoken language (ISO 639-1) for the transcript and OCR, default en')
    ap.add_argument('--no-transcript', action='store_true', help='skip speech recognition')
    ap.add_argument('--no-ocr', action='store_true', help='skip on-screen text recognition')
    ap.add_argument('--model', default='medium', help='Whisper model for the transcript (small, medium, large-v3)')
    ap.add_argument('--words', help='reuse an existing words.json instead of transcribing')
    ap.add_argument('--cut-score', type=float, default=CUT_SCORE, help=f'cut threshold on the change score (default {CUT_SCORE})')
    ap.add_argument('--cut-ratio', type=float, default=CUT_RATIO, help=f'cut threshold over the local median (default {CUT_RATIO})')
    ap.add_argument('--sample-fps', type=float, default=2.0, help='OCR/text sampling rate (default 2 per second)')
    ap.add_argument('--vision', choices=('256m', '500m'), help='describe frame groups with cached SmolVLM2 weights on MLX')
    a = ap.parse_args(argv)
    vision_python = None
    if a.vision:
        cache = Path(os.environ.get('XDG_CACHE_HOME') or Path.home() / '.cache')
        vision_python = os.environ.get('CLIDEO_VISION_PYTHON') or str(cache / 'clideo/vision-venv/bin/python')
        if not os.access(vision_python, os.X_OK):
            sys.exit('Visual analysis requires the optional MLX environment. See references/analyze.md.')
    src = os.path.abspath(a.video)
    out = Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
    say = lambda m: print(m, file=sys.stderr, flush=True)

    meta = probe(src)
    fps = meta['fps']
    say(f"analyze: {meta['width']}x{meta['height']} {meta['duration']:.1f}s @ {fps:.2f} fps")
    f = extract_features(src, meta)
    n = len(f['hd'])
    cuts, score = detect_cuts(f, fps, a.cut_score, a.cut_ratio)
    shots = make_shots(cuts, n, fps, meta['duration'])
    shot_measures(f, shots, fps)
    say(f'analyze: {len(shots)} shots')

    words, speech_skipped = None, None
    if a.words:
        words = json.load(open(a.words))
    elif a.no_transcript or not meta['hasAudio']:
        speech_skipped = '--no-transcript' if a.no_transcript else 'no audio stream'
    else:
        say(f'analyze: transcribing ({a.lang}, {a.model})')
        try:
            words = transcribe(src, str(out / 'words.json'), a.lang, a.model)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as e:
            speech_skipped = f'transcription failed: {(getattr(e, "stderr", "") or str(e)).strip()[-300:]}'
            say(f'analyze: {speech_skipped}')
    lines = sentences(words) if words else []

    visual = None
    segments = visual_segments(shots, fps) if a.vision else []
    with tempfile.TemporaryDirectory(prefix='clideo-analyze-') as work:
        vision_frames = {frame for segment in segments for frame in segment['frames']}
        paths, sample_frames, mids = collect_frames(src, meta, shots, n, work, a.sample_fps, vision_frames)
        if a.vision:
            say(f'analyze: describing {len(segments)} segments with local SmolVLM2 {a.vision}')
            try:
                visual = run_vision(vision_python, a.vision, segments, paths, work)
            except (OSError, subprocess.CalledProcessError, KeyError, ValueError) as error:
                sys.exit(f'Local visual analysis failed: {error}')
        samples = [{'frame': i, 't': round(i / fps, 3), 'path': paths[i]} for i in sorted(set(sample_frames) | set(mids)) if i in paths]
        ocr, skipped = (None, '--no-ocr') if a.no_ocr else run_ocr([s['path'] for s in samples], a.lang)
        text = {'ocr': 'macOS Vision (accurate)' if ocr is not None else None, 'skipped': skipped, 'sampleFps': a.sample_fps}
        if ocr is not None:
            shot_at = lambda i: next(s for s in shots if s['f0'] <= i < s['f1'])
            text.update(analyse_text(samples, ocr, words, meta, shot_at))
            beats = type_beats([s for s in samples if s['frame'] in set(sample_frames)])
            heights = [max(l['heightPx'] for l in s['type']) for s in samples if s['type']]   # each frame's headline
            caps = [l for s in samples for l in s['captions']]
            text.update({'typeBeats': beats, 'typeBeatsPerMinute': round(60 * len(beats) / meta['duration'], 1),
                         'typeHeightPx': {'median': int(np.median(heights)), 'p90': int(np.percentile(heights, 90)),
                                          'shortSideShare': round(float(np.median(heights)) / min(meta['width'], meta['height']), 3)} if heights else None,
                         'captionPlacement': {'samples': len({id(c) for c in caps}), 'yCenter': round(float(np.median([c['y'] for c in caps])), 3),
                                              'heightPx': int(np.median([c['heightPx'] for c in caps]))} if len(caps) >= 3 else None})
        shot_text(shots, samples, ocr is not None)
        if ocr is not None:
            last_text = next((x for x in reversed(samples) if headlines(x)), None)
            text['endCard'] = [l['text'] for l in headlines(last_text)] if last_text and last_text['t'] >= shots[-1]['start'] else []
        if ocr is not None:
            text['kindShare'] = runtime_share(shots, lambda s: s['text']['kind'])
        text['samples'] = [{'t': s['t'], 'frame': s['frame'], **({k: s.get(k, []) for k in ('type', 'captions')} if ocr is not None else {})}
                           for s in samples]
        contact_sheet(shots, paths, meta, str(out / 'contact-sheet.png'))
        strip(sample_frames, paths, fps, meta, str(out / 'strip-1fps.png'))

    audio = {'present': meta['hasAudio']}
    if meta['hasAudio']:
        x = decode_audio(src)
        audio.update(loudness(src))
        audio['envelopeDb'] = envelope_db(x)
        env, rate = onset_envelope(x)
        tempo = estimate_tempo(env, rate)
        if tempo:
            tol = 0.07
            cut_times = [c['frame'] / fps for c in cuts]
            beats = np.array(tempo['beats'])
            near = [float(np.min(np.abs(beats - t))) <= tol for t in cut_times] if len(beats) else []
            audio['cutsOnBeat'] = {'toleranceS': tol, 'share': round(sum(near) / len(near), 2) if near else 0,
                                   'chance': round(min(1.0, 2 * tol * tempo['bpm'] / 60), 2)} if near else None
            audio['tempo'] = tempo
        audio['bedUnderVoice'] = floor_under_voice(x, words)

    pal_pixels = []
    rng = np.random.default_rng(7)
    for s in shots:
        px = shot_pixels(f['thumbs'], s['f0'], s['f1'])
        take = max(100, int(6000 * s['duration'] / meta['duration']))
        pal_pixels.append(px[rng.integers(0, len(px), take)])
    data = {
        'source': {'path': src, **meta},
        'params': {'analysisFps': fps, 'featureSide': FEATURE_SIDE, 'cutScore': a.cut_score, 'cutRatio': a.cut_ratio,
                   'cutWindowS': CUT_WINDOW_S, 'maxTransitionS': MAX_TRANSITION_S, 'minShotS': MIN_SHOT_S,
                   'gradualDistance': GRADUAL_D, 'gradualSides': GRADUAL_SIDES},
        'cuts': [{**c, 'time': round(c['frame'] / fps, 3)} for c in cuts],
        'cutKinds': {k: sum(c['kind'] == k for c in cuts) for k in ('cut', 'fast transition', 'dissolve') if any(c['kind'] == k for c in cuts)},
        'shots': [{k: v for k, v in s.items() if k not in ('f0', 'f1')} | {'frames': [s['f0'], s['f1']]} for s in shots],
        'pacing': pacing(shots, cuts, fps, meta['duration']),
        'palette': {'overall': kmeans_palette(np.concatenate(pal_pixels), 8),
                    'backgroundShare': runtime_share(shots, lambda s: s['background']),
                    'brightness': round(float(np.mean(f['luma'])), 3), 'contrast': round(float(np.mean(f['contrast'])), 3)},
        'motionShare': runtime_share(shots, lambda s: s['motion']['camera']),
        'motionEnergy': {'median': round(float(np.median([s['motion']['energy'] for s in shots])), 2),
                         'max': round(max(s['motion']['energy'] for s in shots), 2)},
        'text': text, 'audio': audio,
        'speech': ({**speech_summary(words, lines, meta['duration'], a.lang), 'lines': lines, 'wordList': words} if words else None),
        'speechSkipped': speech_skipped,
        'frameChange': [round(float(v), 3) for v in score],
    }
    if visual is not None:
        data['visual'] = visual
    data['structure'] = structure(data)
    data['recipe'] = recipe(data)
    data['outputs'] = {k: str(out / v) for k, v in (('report', 'report.md'), ('analysis', 'analysis.json'),
                       ('contactSheet', 'contact-sheet.png'), ('strip', 'strip-1fps.png'), ('timeline', 'timeline.png'))}
    timeline(data, str(out / 'timeline.png'))
    (out / 'report.md').write_text(report(data))
    slim = {k: v for k, v in data.items()}
    if slim.get('speech'):
        slim['speech'] = {k: v for k, v in slim['speech'].items() if k != 'wordList'}
    (out / 'analysis.json').write_text(json.dumps(jsonable(slim), ensure_ascii=False, indent=1))
    p = data['pacing']
    print(f"{p['shots']} shots, median {p['medianShot']} s, {p['cutsPerMinute']} cuts/min -> {out / 'report.md'}")


if __name__ == '__main__':
    main()
