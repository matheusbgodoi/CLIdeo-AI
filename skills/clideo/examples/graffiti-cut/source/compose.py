#!/usr/bin/env python3
"""Compositor of the Consta / Hackathon HCFMUSP farm-aura reel.

1080x1920 canvas, the picture in a 16:9 window (1080x608 at y 656) on black bars. Plan: artifacts/shots.json.
Optional alpha layer with the spoken captions: assets/captions.mov (Clideo CaptionTrack, ProRes 4444).
Usage: compose.py [--stills 1.0,2.5,...] [--out renders/picture.mp4]
"""
import argparse, json, math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent))
import art
import annotations
from annotations import ART

ROOT = Path(__file__).resolve().parents[1]
PLAN = json.loads((ROOT / "artifacts/shots.json").read_text())
FPS = PLAN["fps"]
BEAT, BAR = PLAN["beat"], PLAN["bar"]
W, H = 1080, 1920
WW, WH, WY = 1080, 608, 656
EV = PLAN["events"]
FONTS = Path.home() / "Library/Fonts"
INTER_BOLD = str(FONTS / "Inter-Bold.ttf")
INTER_SEMI = str(FONTS / "Inter-SemiBold.ttf")
INTER_REG = str(FONTS / "Inter-Regular.ttf")
INTER_MED = str(FONTS / "Inter-Medium.ttf")
DM_MONO = str(ROOT / "assets/fonts/DMMono-Medium.ttf")
HAND = "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf"
ORANGE = (249, 115, 22)        # Consta brand accent #F97316
INK = (10, 10, 10)             # Consta black #0A0A0A
PAPER = (250, 250, 249)        # Consta white #FAFAF9
GRAY = (120, 113, 108)         # Consta gray 500


def font(path, size):
    return ImageFont.truetype(path, size)


def ease_out(x):
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


def spring(t, f=3.2, z=0.55):
    """Step response of an under-damped spring (0 -> 1 with a small overshoot)."""
    if t <= 0:
        return 0.0
    w = 2 * math.pi * f
    wd = w * math.sqrt(1 - z * z)
    return 1 - math.exp(-z * w * t) * (math.cos(wd * t) + z * w / wd * math.sin(wd * t))


# ---------------------------------------------------------------- finish
rng = np.random.default_rng(7)
GRAIN = [cv2.GaussianBlur(rng.standard_normal((WH, WW)).astype(np.float32), (0, 0), 0.7) for _ in range(12)]
yy, xx = np.mgrid[0:WH, 0:WW].astype(np.float32)
VIG = 1 - 0.30 * np.clip(((xx - WW / 2) / (WW / 2)) ** 2 * 0.55 + ((yy - WH / 2) / (WH / 2)) ** 2 * 0.45, 0, 1) ** 1.4


def luma(img):
    f = img.astype(np.float32) / 255
    return f[..., 0] * 0.2126 + f[..., 1] * 0.7152 + f[..., 2] * 0.0722


def finish(img, fi, grain=6.0, halation=0.14, vignette=True):
    f = img.astype(np.float32)
    if halation:
        hi = np.clip((luma(img) - 0.74) / 0.26, 0, 1).astype(np.float32)
        f += cv2.GaussianBlur(hi, (0, 0), 9)[..., None] * np.array([255, 95, 40], np.float32) * halation
    if vignette:
        f *= VIG[..., None]
    f += (GRAIN[fi % len(GRAIN)] * grain)[..., None]
    return np.clip(f, 0, 255).astype(np.uint8)


def bw(img, contrast=1.4, crush=0.06):
    L = np.clip((luma(img) - crush) / (1 - crush), 0, 1)
    L = np.clip(0.5 + (L - 0.5) * contrast, 0, 1)
    L = L * L * (3 - 2 * L) * 0.6 + L * 0.4
    out = (L * 255).astype(np.uint8)
    return np.dstack([out, out, out])


def zoom_crop(fr, z=1.0, cx=0.5, cy=0.5):
    """Any 16:9 frame -> the 1080x608 window, zoomed z around (cx, cy)."""
    h, w = fr.shape[:2]
    cw, ch = w / z, h / z
    x0 = float(np.clip(cx * w - cw / 2, 0, w - cw))
    y0 = float(np.clip(cy * h - ch / 2, 0, h - ch))
    m = np.array([[WW / cw, 0, -x0 * WW / cw], [0, WH / ch, -y0 * WH / ch]], np.float32)
    return cv2.warpAffine(fr, m, (WW, WH), flags=cv2.INTER_AREA if cw > WW else cv2.INTER_CUBIC)


def band_16x9(fr, cy=0.5):
    """Portrait or odd-shaped frame -> its widest 16:9 band centred at cy."""
    h, w = fr.shape[:2]
    if w / h > 16 / 9:
        bw_ = int(h * 16 / 9)
        x0 = (w - bw_) // 2
        return fr[:, x0:x0 + bw_]
    bh = int(w * 9 / 16)
    y0 = int(np.clip(cy * h - bh / 2, 0, h - bh))
    return fr[y0:y0 + bh]


# ---------------------------------------------------------------- sources
class Clip:
    def __init__(self, path):
        self.cap = cv2.VideoCapture(str(path))
        self.cap.set(cv2.CAP_PROP_ORIENTATION_AUTO, 0)      # C0152 carries a wrong -90 flag; frames are used as stored
        self.last = None

    def next(self):
        ok, fr = self.cap.read()
        if ok:
            self.last = cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)
        return self.last


def load_photo(name, max_side=2200):
    im = ImageOps.exif_transpose(Image.open(ROOT / name)).convert("RGB")
    im.thumbnail((max_side, max_side), Image.LANCZOS)
    return np.asarray(im)


def photo_look(img):
    """Camera JPEGs next to graded film: a touch less saturation, lifted blacks, cool-green shadows."""
    f = img.astype(np.float32)
    g = (f[..., 0] * 0.2126 + f[..., 1] * 0.7152 + f[..., 2] * 0.0722)[..., None]
    f = g + (f - g) * 0.86
    f = f * 0.93 + 10
    sh = np.clip(1 - g / 110, 0, 1)
    f += sh * np.array([-4, 3, 2], np.float32)
    return np.clip(f, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- overlays inside the window
def blur_in_text(img, text, t, y, size=58, path=INTER_BOLD, per_word=0.11, tracking=-0.5, xc=None):
    """An 'Edits'-style title: plain bold white sans, each word arriving out of a short blur."""
    f = font(path, size)
    words = text.split(" ")
    space = f.getlength(" ")
    widths = [f.getlength(w) + tracking * len(w) for w in words]
    x = (WW if xc is None else 2 * xc) / 2 - (sum(widths) + space * (len(words) - 1)) / 2
    base = Image.fromarray(img).convert("RGBA")
    for i, wd in enumerate(words):
        p = ease_out((t - i * per_word) / 0.32)
        if p > 0:
            pad = 40
            tile = Image.new("RGBA", (int(widths[i]) + pad * 2, size + pad * 2), (0, 0, 0, 0))
            d = ImageDraw.Draw(tile)
            d.text((pad + 2, pad + 3), wd, font=f, fill=(0, 0, 0, 110))
            tile = tile.filter(ImageFilter.GaussianBlur(5))
            ImageDraw.Draw(tile).text((pad, pad), wd, font=f, fill=(255, 255, 255, 255))
            if p < 1:
                tile = tile.filter(ImageFilter.GaussianBlur(9 * (1 - p)))
                tile.putalpha(tile.getchannel("A").point(lambda a, p=p: int(a * p)))
            base.alpha_composite(tile, (int(x) - pad, int(y - (1 - p) * -10) - pad))
        x += widths[i] + space
    return np.asarray(base.convert("RGB"))


DAYS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"]
VERMILION = (230, 57, 70)       # Consta "crítico" #E63946
CLOCK = {"shown": None}


def timer(img, shot, k):
    """The real countdown, big in the middle of the picture, on the few shots that carry `timer` = [from, to] seconds.
    It shows the time left to the deadline when this shot was recorded and runs at the shot's own speed; it never rolls."""
    from datetime import datetime
    a, b = shot["timer"]
    t = k / FPS
    if not (a <= t < b):
        return img
    now = shot["clock"] + t * shot.get("speed", 1.0)
    left = EV["deadline"] - now
    d = datetime.fromtimestamp(now)
    if left > 0:
        sec = int(left)
        col = VERMILION if left < 3600 else ORANGE
        lab, num = "FALTAM", f"{sec // 3600:02d}:{sec % 3600 // 60:02d}:{sec % 60:02d}"
    else:
        col, lab, num = ORANGE, "ANTES DO PITCH", f"{DAYS[d.weekday()]} {d:%H:%M}"
    im = Image.fromarray(img).convert("RGBA")
    lay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(lay)
    fn, fl = font(DM_MONO, 118), font(INTER_BOLD, 26)
    tw = dr.textlength(num, font=fn)
    x, y = (WW - tw) / 2, WH / 2 - 78
    dr.text((x + 3, y + 5), num, font=fn, fill=(0, 0, 0, 170))
    lay = lay.filter(ImageFilter.GaussianBlur(7))
    dr = ImageDraw.Draw(lay)
    dr.text((x, y), num, font=fn, fill=PAPER + (255,))
    lw = sum(dr.textlength(ch, font=fl) + 7 for ch in lab)
    lx = (WW - lw) / 2 + 12
    dr.ellipse([lx - 26, y - 30, lx - 10, y - 14], fill=col + (255,))
    for ch in lab:
        dr.text((lx, y - 38), ch, font=fl, fill=col + (255,))
        lx += dr.textlength(ch, font=fl) + 7
    stamp = f"{DAYS[d.weekday()]} {d:%H:%M}" if left > 0 else ""
    fs = font(DM_MONO, 26)
    dr.text(((WW - dr.textlength(stamp, font=fs)) / 2, y + 138), stamp, font=fs, fill=PAPER + (220,))
    im.alpha_composite(lay)
    return np.asarray(im.convert("RGB"))


# ---------------------------------------------------------------- film burn (light leak on chapter cuts)
def burn(img, k, seed=0, frames=9):
    if k >= frames:
        return img
    rng = np.random.default_rng(seed)
    p = 1 - k / frames
    yy_, xx_ = np.mgrid[0:WH, 0:WW].astype(np.float32)
    f = img.astype(np.float32)
    for _ in range(3):
        cx, cy = rng.uniform(0, WW) + k * rng.uniform(-40, 40), rng.uniform(0, WH)
        r = rng.uniform(260, 520)
        g = np.exp(-(((xx_ - cx) / r) ** 2 + ((yy_ - cy) / (r * 0.7)) ** 2))
        f += g[..., None] * np.array([255, 120, 30], np.float32) * 1.25 * p ** 1.5
    f += 255 * 0.25 * p ** 3
    return np.clip(f, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- polaroids (full canvas)
PHOTO_W, PHOTO_H, BORDER, STRIP = 620, 465, 34, 118
CARD_W, CARD_H = PHOTO_W + 2 * BORDER, PHOTO_H + BORDER + STRIP
#           centre x, centre y, rotation, handwritten note
SLOTS = [(540, 800, -3.0, "pódio!"), (405, 705, 5.5, "Consta Care"), (675, 760, -6.5, "valeu, mentores"), (430, 880, 3.5, "time"),
         (650, 690, -4.0, "depois de 24h"), (400, 780, -7.0, "parceria"), (560, 860, 2.5, "foi daqui que saiu")]
NOTES = {"8343": "pódio!", "2165": "Consta Care", "2150": "valeu, mentores", "2172": "time", "2157": "parceria", "2168": "24h depois",
         "8238": "foi daqui que saiu", "2144": "eu", "2146": "Nicolas"}
_cards = {}
_blur = {}


def blur_bg(i):
    """The photo itself, blown up, blurred and darkened, as the ground behind its polaroid."""
    if i not in _blur:
        ph = load_photo(EV["polaroids"][i]["photo"], 900)
        h, w = ph.shape[:2]
        k = max(W / w, H / h)
        ph = cv2.resize(ph, (int(w * k) + 1, int(h * k) + 1), interpolation=cv2.INTER_LINEAR)
        y0, x0 = (ph.shape[0] - H) // 2, (ph.shape[1] - W) // 2
        _blur[i] = (cv2.GaussianBlur(ph[y0:y0 + H, x0:x0 + W], (0, 0), 28).astype(np.float32) * 0.42).astype(np.uint8)
    return _blur[i]


def card(i, develop=1.0):
    key = (i, round(develop, 2), False)
    if key in _cards:
        return _cards[key]
    spec = EV["polaroids"][i]
    ph = load_photo(spec["photo"], 1600)
    h, w = ph.shape[:2]
    tw = int(h * PHOTO_W / PHOTO_H)
    if tw <= w:
        x0 = (w - tw) // 2
        ph = ph[:, x0:x0 + tw]
    else:
        th = int(w * PHOTO_H / PHOTO_W)
        y0 = int(np.clip(0.42 * h - th / 2, 0, h - th))
        ph = ph[y0:y0 + th]
    ph = cv2.resize(ph, (PHOTO_W, PHOTO_H), interpolation=cv2.INTER_AREA).astype(np.float32)
    if spec.get("bw"):                               # the fast flashes alternate with black and white prints
        ph = np.repeat(np.clip((ph @ np.array([0.2126, 0.7152, 0.0722], np.float32) - 128) * 1.25 + 128, 0, 255)[..., None], 3, 2)
    if develop < 1:                                   # undeveloped film: dark, flat, warm -> the picture
        g = ph.mean(2, keepdims=True)
        flat = g * 0.25 + np.array([52, 44, 38], np.float32)
        k = develop ** 1.6
        ph = flat * (1 - k) + (g + (ph - g) * min(1, develop * 1.3)) * k
    im = Image.new("RGBA", (CARD_W, CARD_H), (247, 245, 240, 255))
    im.paste(Image.fromarray(np.clip(ph, 0, 255).astype(np.uint8)), (BORDER, BORDER))
    d = ImageDraw.Draw(im)
    d.rectangle([BORDER, BORDER, BORDER + PHOTO_W - 1, BORDER + PHOTO_H - 1], outline=(0, 0, 0, 40))
    note = NOTES.get(Path(spec["photo"]).stem[-4:], "")
    f = font(HAND, 46)
    d.text(((CARD_W - d.textlength(note, font=f)) / 2, BORDER + PHOTO_H + 30), note, font=f, fill=(34, 34, 38, 235))
    _cards[key] = im
    return im


def stamp_img():
    if "stamp" in _cards:
        return _cards["stamp"]
    f = font(INTER_BOLD, 96)
    txt = "2º LUGAR"
    tmp = ImageDraw.Draw(Image.new("L", (10, 10)))
    tw = int(tmp.textlength(txt, font=f) + 6 * (len(txt) - 1))
    w, h = tw + 90, 190
    a = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(a)
    d.rounded_rectangle([6, 6, w - 7, h - 7], radius=22, outline=255, width=9)
    x = 45
    for ch in txt:
        d.text((x, 34), ch, font=f, fill=255)
        x += d.textlength(ch, font=f) + 6
    noise = cv2.GaussianBlur(np.random.default_rng(3).random((h, w)).astype(np.float32), (0, 0), 1.6)
    worn = np.clip((noise - 0.36) * 9, 0.25, 1)       # uneven ink
    alpha = (np.asarray(a).astype(np.float32) * worn).astype(np.uint8)
    im = Image.new("RGBA", (w, h), ORANGE + (0,))
    im.putalpha(Image.fromarray(alpha))
    _cards["stamp"] = im
    return im


def paste_rot(canvas, im, cx, cy, rot, scale=1.0, shadow=True, alpha=1.0):
    if scale != 1.0:
        im = im.resize((max(2, int(im.width * scale)), max(2, int(im.height * scale))), Image.LANCZOS)
    r = im.rotate(rot, expand=True, resample=Image.BICUBIC)
    if alpha < 1:
        r.putalpha(r.getchannel("A").point(lambda a: int(a * alpha)))
    x, y = int(cx - r.width / 2), int(cy - r.height / 2)
    if shadow:
        sh = Image.new("RGBA", (r.width + 120, r.height + 120), (0, 0, 0, 0))
        sh.paste((0, 0, 0, 150), (60, 60), r.getchannel("A"))
        canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)), (x - 60 + 6, y - 60 + 16))
    canvas.alpha_composite(r, (x, y))


def polaroid_canvas(t):
    """The whole 1080x1920 frame for acts G0/G (polaroids over black, outside the 16:9 window)."""
    live = [i for i, sp_ in enumerate(EV["polaroids"]) if t >= sp_["at"]]
    c = Image.fromarray(blur_bg(live[-1]) if live else np.zeros((H, W, 3), np.uint8)).convert("RGBA")
    flash = 0.0
    for i in live[-4:]:                                  # the last four stay on the pile
        spec = EV["polaroids"][i]
        dt = t - spec["at"]
        dev = 1.0
        if "develop" in spec:
            a, b = spec["develop"]
            dev = 0.0 if t < a else min(1.0, (t - a) / (b - a))
        cx, cy, rot, _ = SLOTS[i % len(SLOTS)]
        s = spring(dt, 3.4, 0.62)
        scale = 1.30 - 0.30 * s
        drift = 1 + 0.012 * min(dt, 6)
        paste_rot(c, card(i, dev), cx, cy + (1 - min(1, s)) * -70, rot + (1 - min(1, s)) * 7, scale * drift, alpha=min(1, dt / 0.06))
        if i > 0 and dt < 0.10:
            flash = max(flash, (1 - dt / 0.10) ** 2)
    if "medal" in EV and t >= EV["medal"][0]:
        m0, m1 = EV["medal"]
        big = t < m1
        mx_, my_, r = (540, 800, 170) if big else (905, 505, 62)
        dm_ = t - m0
        k = art.tick(t)
        d = ImageDraw.Draw(c)
        if big:
            veil = Image.new("RGBA", (W, H), (0, 0, 0, int(150 * min(1, dm_ / 0.15))))
            c.alpha_composite(veil)
            d = ImageDraw.Draw(c)
        w_ = 9 if big else 5
        art.stroke(d, [(mx_ - r * 0.55, my_ - r * 2.1), (mx_ - r * 0.2, my_ - r * 0.95)], seed=1300 + k, width=w_, color=art.PAPER, progress=min(1, dm_ / 0.2))
        art.stroke(d, [(mx_ + r * 0.55, my_ - r * 2.1), (mx_ + r * 0.2, my_ - r * 0.95)], seed=1310 + k, width=w_, color=art.PAPER, progress=min(1, dm_ / 0.2))
        if dm_ > 0.15:
            art.stroke(d, art.loop_pts(mx_, my_, r, r, turns=1.08), seed=1320 + k, width=w_ + 2, color=ORANGE, progress=min(1, (dm_ - 0.15) / 0.3))
            art.stroke(d, art.loop_pts(mx_, my_, r * 0.8, r * 0.8, turns=1.02, start=-1.2), seed=1330 + k, width=max(3, w_ - 4), color=art.PAPER, progress=min(1, (dm_ - 0.25) / 0.3))
        if dm_ > 0.45:                                  # the 2, dead centre in the medal
            f2 = ImageFont.truetype(art.MARKER, int(r * 1.15))
            d2 = ImageDraw.Draw(c)
            jx, jy = np.random.default_rng(1350 + k).normal(0, 1.2, 2)
            d2.text((mx_ + jx + 3, my_ + jy + 4), "2", font=f2, fill=(0, 0, 0, 150), anchor="mm")
            d2.text((mx_ + jx, my_ + jy), "2", font=f2, fill=ORANGE + (255,), anchor="mm")
        if big and dm_ > 0.7:
            for j, (ax, ay) in enumerate([(-1.55, -0.9), (1.5, -1.0), (-1.6, 0.7), (1.6, 0.8)]):
                art.sparkle(ImageDraw.Draw(c), mx_ + ax * r, my_ + ay * r, 26, seed=1340 + k + j, width=5, color=art.PAPER if j % 2 else ORANGE)
    ds = t - EV["stamp"]
    if ds >= 0:
        art.spray_frame(c, "2º LUGAR", 560, 1350, 140, ds, seed=11, rot=-6, drips=6, reveal=0.20)
        d = ImageDraw.Draw(c)
        k = art.tick(t)
        if ds > 0.35:
            art.sparkle(d, 930, 520, 40, seed=40 + k, width=5)
        if ds > 0.60:
            art.sparkle(d, 150, 1130, 28, seed=60 + k, width=4, color=art.PAPER)
    out = np.asarray(c.convert("RGB")).astype(np.float32)
    out += 255 * 0.45 * flash                          # a flash as each photo lands
    return np.clip(out, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- signature (full canvas)
_glyphs = {}


def glyph_contours(size=168, track=0.06, n=96):
    """DM Mono 500 outlines of CONSTA as resampled contours [(letter index, Nx2 points)], plus the dot centre and radius."""
    if _glyphs:
        return _glyphs["c"], _glyphs["dot"], _glyphs["w"]
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.pens.basePen import decomposeQuadraticSegment
    f = TTFont(DM_MONO)
    gs, cmap, k = f.getGlyphSet(), f.getBestCmap(), size / f["head"].unitsPerEm
    out, x = [], 0.0
    for li, ch in enumerate("CONSTA"):
        g = gs[cmap[ord(ch)]]
        pen = DecomposingRecordingPen(gs)
        g.draw(pen)
        cur, start, pts = None, None, []
        for op, args in pen.value:
            if op == "moveTo":
                pts = [args[0]]; cur = start = args[0]
            elif op == "lineTo":
                pts.append(args[0]); cur = args[0]
            elif op == "qCurveTo":
                for c1, p2 in decomposeQuadraticSegment(args):
                    for u in np.linspace(0.125, 1, 8):
                        pts.append(((1 - u) ** 2 * cur[0] + 2 * (1 - u) * u * c1[0] + u * u * p2[0], (1 - u) ** 2 * cur[1] + 2 * (1 - u) * u * c1[1] + u * u * p2[1]))
                    cur = p2
            elif op in ("closePath", "endPath") and len(pts) > 2:
                p = np.array(pts + [pts[0]], np.float32)
                seg = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
                u = np.linspace(0, seg[-1], n, endpoint=False)
                q = np.stack([np.interp(u, seg, p[:, 0]), np.interp(u, seg, p[:, 1])], 1)
                q = np.roll(q, -int(np.argmin(q[:, 0])), axis=0)                 # start at the leftmost point
                out.append((li, np.stack([x + q[:, 0] * k, -q[:, 1] * k], 1)))
        x += g.width * k + size * track
    dot_r = size * 0.088
    _glyphs.update(c=out, dot=(x + dot_r * 0.6, -dot_r), w=x + dot_r * 2)
    return out, _glyphs["dot"], _glyphs["w"]


def signature_canvas(t0, t):
    """Light ground. The orange dot crosses the frame pulling a thin wire; the wire's stretch under the word splits into
    strips that swell into the DM Mono letters, left to right; the dot settles as the wordmark's full stop."""
    dt = t - t0
    cons, (dx, dy), ww = glyph_contours()
    ox, base = (W - ww) / 2, 990
    travel, morph, stagger = 0.75, 0.62, 0.11
    c = Image.new("RGB", (W, H), PAPER)
    arr = np.asarray(c).copy()
    end_x = ox + dx
    p = ease_out(dt / travel)
    head_x = -40 + (end_x + 40) * p
    done = max(0.0, (dt - travel - 5 * stagger - morph) / 0.25)
    if done < 1:                                                               # the wire, left of the word, retracting at the end
        x0 = ox * min(1, max(0, (dt - travel) / 0.5)) if dt > travel else -40
        x1 = min(head_x, ox if dt > travel else head_x)
        if x1 > x0:
            cv2.line(arr, (int(x0), base - 2), (int(x1), base - 2), INK, 4, cv2.LINE_AA)
    for li in range(6):
        u = ease_out((dt - travel - li * stagger) / morph)
        polys = []
        for lj, q in cons:
            if lj != li:
                continue
            xa, xb = q[:, 0].min() + ox, q[:, 0].max() + ox
            if head_x < xa:
                continue
            n = len(q)
            ua = np.arange(n) / n
            sx = np.where(ua < 0.5, xa + (xb - xa) * ua * 2, xb - (xb - xa) * (ua - 0.5) * 2)
            sx = np.minimum(sx, head_x)
            up = q[:, 1][: n // 2].mean() < q[:, 1][n // 2:].mean()
            sy = np.where((ua < 0.5) == up, base - 4.0, base)
            tgt = np.stack([q[:, 0] + ox, q[:, 1] + base], 1)
            polys.append(np.round(np.stack([sx, sy], 1) * (1 - u) + tgt * u).astype(np.int32))
        if polys:
            cv2.fillPoly(arr, polys, INK, cv2.LINE_AA)                          # even-odd: counters stay open
    r = 168 * 0.088
    if dt < travel:
        cxp, cyp = head_x, base - 2
    else:
        v = ease_out((dt - travel) / 0.45)
        cxp, cyp = end_x, (base - 2) * (1 - v) + (base + dy) * v
    rr = r * (1 + 0.5 * math.exp(-max(0, dt - travel - 0.45) * 9) * (dt > travel + 0.45))
    cv2.circle(arr, (int(round(cxp)), int(round(cyp))), int(round(rr)), ORANGE, -1, cv2.LINE_AA)
    c = Image.fromarray(arr)
    t_txt = travel + 5 * stagger + morph + 0.15
    lines = [("Gestão de ativos e manutenção hospitalar.", INTER_SEMI, 40, INK, t_txt, base + 62),
             ("2º lugar · Hackathon Saúde HCFMUSP 2026", INTER_SEMI, 30, ORANGE, t_txt + 0.55, base + 132),
             ("Matheus · Pedro · Antonio · Nicolas", INTER_MED, 28, GRAY, t_txt + 1.0, base + 186)]
    for txt, path, size, col, at, yy_ in lines:
        q = ease_out((dt - at) / 0.45)
        if q <= 0:
            continue
        fl = font(path, size)
        lay = Image.new("RGBA", (W, 90), (0, 0, 0, 0))
        dl = ImageDraw.Draw(lay)
        dl.text(((W - dl.textlength(txt, font=fl)) / 2, 20), txt, font=fl, fill=col + (int(255 * q),))
        if q < 1:
            lay = lay.filter(ImageFilter.GaussianBlur(6 * (1 - q)))
        c.paste(lay, (0, int(yy_ + 10 * (1 - q)) - 20), lay)
    return np.asarray(c)


# ---------------------------------------------------------------- introductions (freeze, paper cut-out, name sprayed)
_stickers = {}


def sticker(sid, frame):
    """The person cut out of the frozen frame like paper: scissor-straight orange edge around the Vision matte."""
    if sid in _stickers:
        return _stickers[sid]
    m = np.asarray(Image.open(ROOT / f"assets/intro/m{sid[1:]}.png").convert("L").resize((WW, WH), Image.LANCZOS))
    hard = (m > 110).astype(np.uint8)
    edge = np.zeros((WH, WW), np.uint8)
    cs, _ = cv2.findContours(cv2.dilate(hard, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (27, 27))), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for c in cs:
        if cv2.contourArea(c) > 3000:
            cv2.fillPoly(edge, [cv2.approxPolyDP(c, 5.0, True)], 255)
    rgba = np.zeros((WH, WW, 4), np.uint8)
    rgba[..., :3] = ORANGE
    rgba[..., 3] = edge
    a = (cv2.GaussianBlur(m, (0, 0), 0.8).astype(np.float32) / 255)[..., None]
    rgba[..., :3] = (rgba[..., :3] * (1 - a) + frame.astype(np.float32) * a).astype(np.uint8)
    ys, xs = np.where(edge > 0)
    box = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    _stickers[sid] = (Image.fromarray(rgba, "RGBA"), box, (float(xs.mean()), float(ys.mean())))
    return _stickers[sid]


def intro_card(shot, frame, tf, fi):
    """One frame of the freeze: halftone ground, the person as a boiling paper cut-out, name in spray, role by hand."""
    sid, name, role = shot["id"], shot["name"], shot["role"]
    tf *= shot.get("pace", 1.0)                          # short cards run their build faster
    k = art.tick(tf)
    st, box, (mx, my) = sticker(sid, frame)
    ground = art.halftone(frame, ink=(38, 38, 40), ground=PAPER, papercut=False, cell=9, seed=3)
    ground = (ground.astype(np.float32) * 0.5 + 255 * 0.5).astype(np.uint8)          # pushed back: pale print
    c = Image.fromarray(ground).convert("RGBA")
    rng = np.random.default_rng(1000 + k)
    pop = 1 + 0.045 * spring(tf, 3.0, 0.5)
    left = mx > WW / 2                                   # lettering goes to the emptier side...
    want = 470                                           # ...and the cut-out slides over to leave it this much room
    room = box[0] if left else WW - box[2]
    slide = int(min(max(0, want - room), (WW - box[2] + 60) if left else (box[0] + 60)) * (1 if left else -1) * min(1, spring(tf, 2.4, 0.7)))
    im = st.resize((int(WW * pop), int(WH * pop)), Image.LANCZOS).rotate(rng.normal(0, 0.25), resample=Image.BICUBIC)
    ox = int(-mx * (pop - 1) + slide + rng.normal(0, 0.9))
    oy = int(-(WH - 10) * (pop - 1) + rng.normal(0, 0.9))                              # grows from the bottom edge
    sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
    sh.paste((0, 0, 0, 120), (0, 0), im.getchannel("A"))
    c.alpha_composite(sh.filter(ImageFilter.GaussianBlur(7)), (ox + 10, oy + 12))
    c.alpha_composite(im, (ox, oy))
    d = ImageDraw.Draw(c)
    full = int(min(max(0, want - room), (WW - box[2] + 60) if left else (box[0] + 60)) * (1 if left else -1))
    bx0, bx1 = box[0] + full, box[2] + full
    x0, x1 = (26, bx0 - 34) if left else (bx1 + 34, WW - 26)
    cx = (x0 + x1) / 2
    f = ImageFont.truetype(art.MARKER, 100)
    size = int(min(150, 100 * (x1 - x0) / max(1, f.getlength(name) * 1.12)))
    art.spray_frame(c, name, cx, 150, size, tf - 0.18, seed=20 + int(sid[1:]), rot=-4.5, drips=5, reveal=0.2)
    fr_ = ImageFont.truetype(art.CAVEAT, 100)
    rsize = int(min(62, 100 * (x1 - x0 - 20) / max(1, fr_.getlength(role))))
    if tf > 0.75:
        w = art.hand_text(c, role, cx, 300, rsize, seed=900 + k, color=INK, anchor="ma", progress=min(1, (tf - 0.75) / 0.35))
        if tf > 0.95:
            art.squiggle(d, cx - w / 2, cx + w / 2, 300 + rsize * 1.32, seed=920 + k, progress=min(1, (tf - 0.95) / 0.25), width=5)
    if tf > 1.15:
        tip = (bx0 + 30, my + 40) if left else (bx1 - 30, my + 40)
        start = (cx, 300 + rsize * 1.32 + 40)
        art.arrow(d, start, tip, seed=940 + k, bend=(0.28 if left else -0.28), color=INK, progress=min(1, (tf - 1.15) / 0.25), width=5)
        art.sparkle(d, x0 + 34 if left else x1 - 34, 60, 22, seed=980 + k, width=4, color=INK)
        art.sparkle(d, (bx0 - 6) if left else (bx1 + 6), max(50, box[1] + 30), 30, seed=960 + k, width=5)
    out = np.asarray(c.convert("RGB")).astype(np.float32)
    if tf < 0.10:
        out += 255 * 0.6 * (1 - tf / 0.10) ** 2
    return finish(np.clip(out, 0, 255).astype(np.uint8), fi, grain=4, halation=0, vignette=False)


# ---------------------------------------------------------------- tracking (so arrows and loops stay on their target)
_paths = {}
CTX = {"shot": None, "k": 0}


def follow(x, y, t_ref=0.0):
    """Current position of the point that was at (x, y) of this shot's window t_ref seconds in (Lucas-Kanade, median flow)."""
    shot, k = CTX["shot"], CTX["k"]
    key = (shot["id"], x, y, t_ref)
    if key not in _paths:
        frames = [cv2.cvtColor(f, cv2.COLOR_RGB2GRAY) for f in plain_frames(shot)]
        kr = min(len(frames) - 1, int(round(t_ref * FPS)))
        path = np.zeros((len(frames), 2), np.float32)
        path[kr] = (x, y)
        box = np.zeros_like(frames[kr])
        cv2.circle(box, (int(x), int(y)), 75, 255, -1)
        p0 = cv2.goodFeaturesToTrack(frames[kr], 60, 0.01, 6, mask=box)
        if p0 is None or len(p0) < 6:
            gx, gy = np.meshgrid(np.linspace(x - 50, x + 50, 6), np.linspace(y - 50, y + 50, 6))
            p0 = np.stack([gx.ravel(), gy.ravel()], 1).astype(np.float32).reshape(-1, 1, 2)
        for step in (1, -1):
            pts, pos, i = p0.copy(), np.array([x, y], np.float32), kr
            while 0 <= i + step < len(frames):
                nxt, stt, _ = cv2.calcOpticalFlowPyrLK(frames[i], frames[i + step], pts, None, winSize=(31, 31), maxLevel=3)
                ok = stt.ravel() == 1
                if ok.sum() >= 4:
                    pos = pos + np.median((nxt - pts)[ok].reshape(-1, 2), 0)
                    pts = nxt[ok].reshape(-1, 1, 2)
                i += step
                path[i] = pos
        for a in (0, 1):                                  # steady the path a little; the boil adds the life
            path[:, a] = np.convolve(np.pad(path[:, a], 3, mode="edge"), np.ones(7) / 7, mode="valid")
        _paths[key] = path
    p = _paths[key]
    return float(p[min(k, len(p) - 1)][0]), float(p[min(k, len(p) - 1)][1])


annotations.follow = follow


def plain_frames(shot):
    """The shot's window frames exactly as framed in the film, before finish and overlays."""
    t0, t1 = shot["t"]
    n = round(t1 * FPS) - round(t0 * FPS)
    clip = Clip(ROOT / f"assets/grade/{shot['id']}.mp4")
    for k in range(n):
        z0, z1 = shot.get("zoom", [1.0, 1.0])
        fr = clip.next()
        if shot.get("rot") == 90:
            fr = band_16x9(cv2.rotate(fr, cv2.ROTATE_90_COUNTERCLOCKWISE), cy=0.38)
        yield zoom_crop(fr, z0 + (z1 - z0) * k / max(1, n - 1), shot.get("cx", 0.5), shot.get("cy", 0.5))


# ---------------------------------------------------------------- shots
WIPE_FRAMES = 5
LAST = {"img": None}
def shot_frames(shot):
    """Yield (film frame, 1080x1920 canvas or 1080x608 window, is_full_canvas)."""
    t0, t1 = shot["t"]
    f0, f1 = round(t0 * FPS), round(t1 * FPS)
    fx, src = shot["fx"], shot["src"]
    n = f1 - f0
    clip = photo = None
    if src.startswith("C0"):
        clip = Clip(ROOT / f"assets/grade/{shot['id']}.mp4")
    elif src.startswith("photo:"):
        photo = photo_look(band_16x9(load_photo(f"assets/photos/{src[6:]}.JPG"), cy=0.36))
    for k in range(n):
        fi = f0 + k
        t = fi / FPS
        if fx == "black":
            yield fi, np.zeros((WH, WW, 3), np.uint8), False
            continue
        if fx in ("polaroid_develop", "polaroid_stack"):
            yield fi, polaroid_canvas(t), True
            continue
        if fx == "signature":
            yield fi, signature_canvas(t0, t), True
            continue
        p = k / max(1, n - 1)
        z0, z1 = shot.get("zoom", [1.0, 1.04] if clip is None else [1.0, 1.0])
        z = z0 + (z1 - z0) * p
        if fx == "intro":
            na, nf = round(shot["play"] * FPS), round(shot["freeze"] * FPS)
            if na <= k < na + nf:                      # frozen: the paper cut-out card
                if k == na:
                    held = zoom_crop(clip.last, 1.0)
                img = intro_card(shot, held, (k - na) / FPS, fi)
                if k == n - 1:
                    LAST["img"] = img
                yield fi, img, False
                continue
        if clip is not None:
            fr = clip.next()
            if shot.get("rot") == 90:                  # a vertical recording: shown whole, full screen, never cropped to a band
                up = cv2.resize(cv2.rotate(fr, cv2.ROTATE_90_COUNTERCLOCKWISE), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)
                up += (np.resize(GRAIN[fi % len(GRAIN)], (H, W)) * 5)[..., None]
                yield fi, np.clip(up, 0, 255).astype(np.uint8), True
                continue
        else:
            fr = photo
        img = zoom_crop(fr, z, shot.get("cx", 0.5), shot.get("cy", 0.5))
        if fx == "bw":
            img = finish(bw(img), fi, grain=9, halation=0)
        elif shot.get("mono"):                         # voice over the picture: black and white, so the lips are not expected to match
            lift = (255 * (img.astype(np.float32) / 255) ** 0.58).astype(np.uint8)       # dim rooms: open the mids first
            img = finish(bw(lift, contrast=1.12, crush=0.02), fi, grain=8, halation=0)
        elif fx == "raw":
            img = finish(img, fi, grain=2.5, halation=0, vignette=False)
        else:
            img = finish(img, fi)
        if shot.get("title"):
            for j, ln in enumerate(shot["title"]):         # stacked on the left, clear of the sign
                img = blur_in_text(img, ln, t - t0 - 0.35 - 0.3 * j, WH / 2 - 96 + 76 * j, size=62, xc=735)
        ht = shot.get("halftone")
        if fx == "intro" and 0 <= k - (round(shot["play"] * FPS) + round(shot["freeze"] * FPS)) < 2:
            img = art.halftone(img, seed=fi)
        if ht and k < len(ht):                         # a quick two-colour print hit on the beat
            img = art.halftone(img, seed=fi) if ht[k] == "o" else art.halftone(img, ground=art.PAPER, cut=art.ORANGE, seed=fi)
        if shot.get("wipe_in") and k < WIPE_FRAMES and LAST["img"] is not None:
            img = art.torn_wipe(LAST["img"], img, (k + 1) / (WIPE_FRAMES + 1), seed=shot["wipe_in"])
        elif shot["id"] in ART:
            CTX["shot"], CTX["k"] = shot, k
            lay = Image.new("RGBA", (WW, WH), (0, 0, 0, 0))
            ART[shot["id"]](lay, ImageDraw.Draw(lay), t - t0, art.tick(t), t1 - t0)
            base = Image.fromarray(img).convert("RGBA")
            base.alpha_composite(lay)
            img = np.asarray(base.convert("RGB"))
        if shot.get("burn"):
            img = burn(img, k, seed=round(t0 * 10))
        if shot.get("timer"):
            img = timer(img, shot, k)
        if k == n - 1:
            LAST["img"] = img
        yield fi, img, False


def to_canvas(img, full, shot=None, k=0):
    if full:
        return img
    c = np.zeros((H, W, 3), np.uint8)
    c[WY:WY + WH] = img
    return c


class Layer:
    """A ProRes 4444 alpha layer read sequentially (the caption track)."""

    def __init__(self, path, start=0):
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{start / FPS:.4f}", "-i", str(path), "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
                                  stdout=subprocess.PIPE)

    def next(self):
        b = self.p.stdout.read(W * H * 4)
        return np.frombuffer(b, np.uint8).reshape(H, W, 4) if len(b) == W * H * 4 else None


def over(canvas, rgba):
    if rgba is None:
        return canvas
    a = rgba[..., 3:4].astype(np.float32) / 255
    return (canvas.astype(np.float32) * (1 - a) + rgba[..., :3].astype(np.float32) * a).astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", default="")
    ap.add_argument("--out", default="renders/picture.mp4")
    ap.add_argument("--tag", default="still")
    ap.add_argument("--nocaps", action="store_true")
    a = ap.parse_args()
    stills = sorted(round(float(s) * FPS) for s in a.stills.split(",") if s)
    caps = ROOT / ("assets/none.mov" if "--nocaps" in sys.argv else "assets/captions.mov")
    if stills:
        for shot in PLAN["shots"]:
            s0, s1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
            if not any(s0 <= s < s1 for s in stills):
                continue
            for fi, img, full in shot_frames(shot):
                if fi in stills:
                    c = to_canvas(img, full, shot, fi - s0)
                    if caps.exists():
                        c = over(c, Layer(caps, fi).next())
                    Image.fromarray(c).save(ROOT / f"review/{a.tag}_{fi / FPS:06.2f}.png")
        return
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-",
                            "-c:v", "libx264", "-crf", "13", "-preset", "medium", "-pix_fmt", "yuv420p", str(ROOT / a.out)], stdin=subprocess.PIPE)
    layer = Layer(caps) if caps.exists() else None
    for shot in PLAN["shots"]:
        for fi, img, full in shot_frames(shot):
            c = to_canvas(img, full, shot, fi - round(shot["t"][0] * FPS))
            if layer:
                c = over(c, layer.next())
            enc.stdin.write(c.tobytes())
            if fi % 150 == 0:
                print(f"  {fi / FPS:5.1f}s", flush=True)
    enc.stdin.close()
    enc.wait()
    print("wrote", a.out)


if __name__ == "__main__":
    sys.exit(main())
