#!/usr/bin/env python3
"""Hand-made layer of the reel: boiling ink sketches (redrawn 12 times a second), spray-paint lettering with
overspray and drips, and a two-colour halftone / paper-cut treatment for quick hits. Pure numpy + PIL + OpenCV.
All coordinates are in window pixels (1080x608) unless a function says otherwise.
"""
import math
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = Path.home() / "Library/Fonts"
MARKER = str(FONTS / "PermanentMarker-Regular.ttf")
CAVEAT = str(FONTS / "Caveat-VF.ttf")
ORANGE = (249, 115, 22)
PAPER = (250, 250, 249)
INK = (10, 10, 10)
BOIL_FPS = 12


def tick(t):
    return int(math.floor(t * BOIL_FPS))


def ease_out(x):
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


# ---------------------------------------------------------------- ink strokes
def _smooth(pts, rounds=2):
    p = np.asarray(pts, np.float32)
    for _ in range(rounds):                       # Chaikin corner cutting
        q = p[:-1] * 0.75 + p[1:] * 0.25
        r = p[:-1] * 0.25 + p[1:] * 0.75
        p = np.concatenate([p[:1], np.stack([q, r], 1).reshape(-1, 2), p[-1:]])
    return p


def stroke(d, pts, seed, width=5, color=PAPER, wobble=2.2, progress=1.0):
    """One hand-drawn line: the path is jittered (a new jitter per boil tick via `seed`) and drawn with a shadow pass."""
    rng = np.random.default_rng(seed)
    p = np.asarray(pts, np.float32)
    p = p + rng.normal(0, wobble, p.shape).astype(np.float32)
    p = _smooth(p)
    n = max(2, int(len(p) * min(1.0, max(0.0, progress))))
    xy = [tuple(v) for v in p[:n]]
    d.line([(x + 2, y + 2) for x, y in xy], fill=(0, 0, 0, 120), width=width + 1, joint="curve")
    d.line(xy, fill=color + (255,), width=width, joint="curve")
    r = width / 2
    for x, y in (xy[0], xy[-1]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=color + (255,))


def loop_pts(cx, cy, rx, ry, turns=1.12, start=-2.4, n=26):
    a = np.linspace(start, start + turns * 2 * math.pi, n)
    k = np.linspace(1.0, 0.93, n)
    return np.stack([cx + np.cos(a) * rx * k, cy + np.sin(a) * ry * k], 1)


def arrow(d, p0, p1, seed, bend=0.22, width=5, color=PAPER, progress=1.0, head=20):
    p0, p1 = np.asarray(p0, np.float32), np.asarray(p1, np.float32)
    v = p1 - p0
    nrm = np.array([-v[1], v[0]]) * bend
    pts = [p0 + v * s + nrm * math.sin(s * math.pi) for s in np.linspace(0, 1, 9)]
    stroke(d, pts, seed, width, color, progress=min(1, progress * 1.25))
    if progress > 0.8:
        ang = math.atan2(*(pts[-1] - pts[-2])[::-1])
        for da in (2.55, -2.55):
            tip = p1 + np.array([math.cos(ang + da), math.sin(ang + da)]) * head
            stroke(d, [p1, (p1 + tip) / 2, tip], seed + 7, width, color, wobble=1.2)


def underline(d, x0, x1, y, seed, width=6, color=ORANGE, progress=1.0):
    xs = np.linspace(x0, x1, 8)
    stroke(d, [(x, y + math.sin(i * 1.3) * 3) for i, x in enumerate(xs)], seed, width, color, progress=min(1, progress * 2))
    if progress > 0.5:
        xs = np.linspace(x1 - 10, x0 + (x1 - x0) * 0.22, 6)
        stroke(d, [(x, y + 14 + math.cos(i) * 2) for i, x in enumerate(xs)], seed + 3, max(3, width - 2), color, progress=(progress - 0.5) * 2)


def rays(d, cx, cy, r0, r1, n, seed, width=4, color=PAPER, progress=1.0, arc=(0, 2 * math.pi)):
    rng = np.random.default_rng(seed)
    for i in range(n):
        a = arc[0] + (arc[1] - arc[0]) * (i + 0.5) / n + rng.normal(0, 0.05)
        k0, k1 = r0 * rng.uniform(0.92, 1.08), r0 + (r1 - r0) * rng.uniform(0.55, 1.0) * progress
        stroke(d, [(cx + math.cos(a) * k0, cy + math.sin(a) * k0 * 0.8), (cx + math.cos(a) * k1, cy + math.sin(a) * k1 * 0.8)],
               seed + i, width, color, wobble=1.0)


def check(d, x, y, s, seed, width=7, color=ORANGE, progress=1.0):
    stroke(d, [(x, y), (x + s * 0.35, y + s * 0.38), (x + s * 0.42, y + s * 0.36), (x + s * 1.05, y - s * 0.55)], seed, width, color, wobble=1.4, progress=progress)


def sparkle(d, cx, cy, r, seed, width=4, color=ORANGE):
    """A four-point twinkle: one long cross and a shorter diagonal one."""
    rng = np.random.default_rng(seed)
    rot = rng.normal(0, 0.06)
    for ang, k in ((0, 1.0), (math.pi / 2, 1.0), (math.pi / 4, 0.42), (3 * math.pi / 4, 0.42)):
        a = ang + rot
        dx, dy = math.cos(a) * r * k, math.sin(a) * r * k
        stroke(d, [(cx - dx, cy - dy), (cx, cy), (cx + dx, cy + dy)], seed + int(ang * 10), max(2, int(width * (1 if k == 1 else 0.7))), color, wobble=0.9)


def squiggle(d, x0, x1, y, seed, width=5, color=ORANGE, progress=1.0, amp=7, waves=5):
    xs = np.linspace(x0, x1, waves * 4 + 1)
    stroke(d, [(x, y + math.sin(i * math.pi / 2) * amp) for i, x in enumerate(xs)], seed, width, color, wobble=1.2, progress=progress)


def hand_text(layer, text, x, y, size, seed, color=PAPER, anchor="la", weight=700, progress=1.0):
    """Hand lettering that boils: each tick nudges and tilts the word a little. `progress` writes it on left to right."""
    rng = np.random.default_rng(seed)
    f = ImageFont.truetype(CAVEAT, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    tmp = ImageDraw.Draw(layer)
    tw = int(tmp.textlength(text, font=f))
    pad = 24
    tile = Image.new("RGBA", (tw + pad * 2, int(size * 1.5) + pad * 2), (0, 0, 0, 0))
    td = ImageDraw.Draw(tile)
    td.text((pad + 2, pad + 3), text, font=f, fill=(0, 0, 0, 150))
    tile = tile.filter(ImageFilter.GaussianBlur(1.6))
    ImageDraw.Draw(tile).text((pad, pad), text, font=f, fill=color + (255,))
    if progress < 1:
        cut = int(pad + tw * max(0.0, progress))
        tile.paste((0, 0, 0, 0), (cut, 0, tile.width, tile.height))
    tile = tile.rotate(rng.normal(0, 0.7), resample=Image.BICUBIC, expand=False)
    ox = {"la": 0, "ma": -tw / 2, "ra": -tw}[anchor]
    layer.alpha_composite(tile, (int(x + ox - pad + rng.normal(0, 1.1)), int(y - pad + rng.normal(0, 1.1))))
    return tw


# ---------------------------------------------------------------- spray paint
_spray_cache = {}


def spray(text, size, color=ORANGE, seed=1, drips=5, tracking=0):
    """A spray-can tag: marker letterforms with a soft sprayed edge, overspray speckle and paint runs.
    Returns (rgba tile, drip list); drips are drawn per frame by `spray_frame` so they can grow."""
    key = (text, size, color, seed, drips)
    if key in _spray_cache:
        return _spray_cache[key]
    rng = np.random.default_rng(seed)
    f = ImageFont.truetype(MARKER, size)
    tmp = ImageDraw.Draw(Image.new("L", (8, 8)))
    tw = int(sum(tmp.textlength(ch, font=f) + tracking for ch in text))
    pad = int(size * 0.55)
    w, h = tw + pad * 2, int(size * 1.35) + pad * 2 + int(size * 1.1)
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    x = pad
    for ch in text:
        d.text((x, pad), ch, font=f, fill=255)
        x += tmp.textlength(ch, font=f) + tracking
    mask = np.asarray(m).astype(np.float32) / 255
    core = cv2.GaussianBlur(mask, (0, 0), size * 0.022)
    rough = cv2.GaussianBlur(rng.random((h, w)).astype(np.float32), (0, 0), 1.2)
    body = np.clip((core - 0.42 + (rough - 0.5) * 0.5) * 7, 0, 1)                 # ragged, fully opaque paint
    halo = cv2.GaussianBlur(mask, (0, 0), size * 0.10)
    speck = (rng.random((h, w)) < np.clip(halo * 0.55, 0, 0.5)).astype(np.float32)
    speck = cv2.GaussianBlur(speck, (0, 0), 0.8) * 1.6
    mist = cv2.GaussianBlur(mask, (0, 0), size * 0.05) * 0.35
    alpha = np.clip(np.maximum(body, np.maximum(speck * (1 - body), mist)), 0, 1)
    cols = np.where(mask[pad + int(size * 0.55):pad + int(size * 1.25)].sum(0) > size * 0.08)[0]
    runs = []
    if len(cols):
        for cx in rng.choice(cols, size=min(drips, len(cols)), replace=False):
            ys = np.where(mask[:, cx] > 0.5)[0]
            runs.append((int(cx), int(ys.max()) - 4, float(rng.uniform(0.25, 1.0) * size * 0.9), float(rng.uniform(0.035, 0.06) * size)))
    tile = np.zeros((h, w, 4), np.float32)
    tile[..., :3] = color
    tile[..., 3] = alpha * 255
    _spray_cache[key] = (tile, runs, pad)
    return _spray_cache[key]


def spray_frame(layer, text, cx, cy, size, age, color=ORANGE, seed=1, rot=-4.0, drips=5, reveal=0.22, tracking=0):
    """Composite the tag centred at (cx, cy). `age` seconds since it was sprayed: it wipes on, then the paint runs."""
    if age < 0:
        return
    tile, runs, pad = spray(text, size, color, seed, drips, tracking)
    h, w = tile.shape[:2]
    t = tile.copy()
    p = age / reveal
    if p < 1:                                                   # the can travels left to right
        xs = (np.arange(w) - pad) / max(1, w - 2 * pad)
        t[..., 3] *= np.clip((p * 1.25 - xs) * 6, 0, 1)[None, :]
    im = Image.fromarray(t.astype(np.uint8), "RGBA")
    d = ImageDraw.Draw(im)
    g = ease_out((age - reveal * 0.6) / 1.6)
    for x, y, length, wd in runs:
        if p * 1.1 < (x - pad) / max(1, w - 2 * pad):
            continue
        L = length * g
        if L > 2:
            d.rounded_rectangle([x - wd / 2, y, x + wd / 2, y + L], radius=wd / 2, fill=color + (255,))
            d.ellipse([x - wd * 0.72, y + L - wd * 0.9, x + wd * 0.72, y + L + wd * 0.55], fill=color + (255,))
    im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    layer.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2 + size * 0.28)))


# ---------------------------------------------------------------- halftone / paper cut
def halftone(img, ink=INK, ground=ORANGE, cut=PAPER, cell=10, angle=24, seed=0, papercut=True):
    """Two inks on a ground: a jagged paper cut-out behind the dark shapes, then the picture as halftone dots."""
    h, w = img.shape[:2]
    L = cv2.GaussianBlur(img.astype(np.float32) @ np.array([0.2126, 0.7152, 0.0722], np.float32) / 255, (0, 0), 1.5)
    lo, hi = np.percentile(L, 4), np.percentile(L, 96)
    L = np.clip((L - lo) / max(0.05, hi - lo), 0, 1) ** 0.7          # stretch, then open the mids so the ground shows
    out = np.empty((h, w, 3), np.float32)
    out[:] = ground
    if papercut:
        dark = (cv2.GaussianBlur(L, (0, 0), 9) < 0.42).astype(np.uint8)
        dark = cv2.dilate(dark, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
        cs, _ = cv2.findContours(dark, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        m = np.zeros((h, w), np.uint8)
        for c in cs:
            if cv2.contourArea(c) > 2500:
                cv2.fillPoly(m, [cv2.approxPolyDP(c, 16, True)], 255)          # straight scissor cuts
        out[m > 0] = cut
    a = math.radians(angle)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = (xx * math.cos(a) + yy * math.sin(a)) / cell
    v = (-xx * math.sin(a) + yy * math.cos(a)) / cell
    dist = np.hypot(u - np.floor(u) - 0.5, v - np.floor(v) - 0.5)
    dot = np.clip((np.sqrt(1 - L) * 0.64 - dist) * cell * 0.9 + 0.5, 0, 1)
    out = out * (1 - dot[..., None]) + np.array(ink, np.float32) * dot[..., None]
    rng = np.random.default_rng(seed)
    out += cv2.GaussianBlur(rng.normal(0, 9, (h, w)).astype(np.float32), (0, 0), 0.8)[..., None]   # print grain
    return np.clip(out, 0, 255).astype(np.uint8)


def torn_wipe(a, b, p, seed=5, band=26):
    """Page turn: picture `b` arrives behind a torn paper edge sweeping left to right over `a` (p 0 -> 1)."""
    h, w = a.shape[:2]
    rng = np.random.default_rng(seed)
    jag = np.cumsum(rng.normal(0, 7, h)).astype(np.float32)
    jag = (jag - jag.mean()) * 0.6 + rng.normal(0, 3, h).astype(np.float32)
    x_edge = (-80 + (w + 240) * p) + jag - (np.arange(h) - h / 2) * 0.22        # slightly diagonal
    xx = np.arange(w)[None, :].astype(np.float32)
    left = xx < x_edge[:, None] - band
    paper = (xx >= x_edge[:, None] - band) & (xx < x_edge[:, None])
    out = a.copy()
    out[left] = b[left]
    out[paper] = PAPER
    sh = np.clip(1 - (xx - x_edge[:, None]) / 46, 0, 1) * (xx >= x_edge[:, None])
    return np.clip(out.astype(np.float32) * (1 - 0.45 * sh[..., None]), 0, 255).astype(np.uint8)
