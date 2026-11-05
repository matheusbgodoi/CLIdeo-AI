"""Founder-aura reel compositor: 16:9 picture letterboxed in a 1080x1920 frame.

Reads artifacts/shots.json (edit), grade/grade_meta.json (Resolve-graded clip offsets),
artifacts/words_will.json (word timings for captions). Streams ProRes 4444 to renders/picture.mov.

Usage: python compose.py [--preview] [--from S] [--to S]
"""
import argparse, json, math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PLAN = json.loads((ROOT / "artifacts/shots.json").read_text())
META = {m["id"]: m for m in json.loads((ROOT / "grade/grade_meta.json").read_text())}
WORDS = [w for w in json.loads((ROOT / "artifacts/words_will.json").read_text()) if not w["w"].startswith("[")]
GRADED = ROOT / "grade/r3"
FPS = 30000 / 1001
W, H = 1080, 1920
WW, WH, WY = 1080, 608, 656          # 16:9 window
FILM_END = PLAN["shots"][-1]["t"][1]
ORANGE = (232, 110, 44)
FONT_SANS = "/System/Library/Fonts/SFNS.ttf"
FONT_SERIF_I = str(Path.home() / "Library/Fonts/CHAMBERIDISPLAY-SEMIBOLDITALIC.OTF")
FONT_SERIF = str(Path.home() / "Library/Fonts/CHAMBERIDISPLAY-REGULAR.OTF")
RNG = np.random.default_rng(1)

# ---------------------------------------------------------------- sources

def graded_file(src):
    return next(GRADED.glob(f"{src}_*.mov"))


class Reader:
    """Sequential frame reader for one shot (ffmpeg pipe, scaled, constant 29.97)."""

    def __init__(self, path, start, n, size, step_fps=None):
        w, h = size
        vf = f"fps={FPS},scale={w}:{h}:flags=lanczos"
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{max(0, start):.4f}", "-i", str(path),
                                   "-vf", vf, "-frames:v", str(n + 2), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                                  stdout=subprocess.PIPE)
        self.size, self.last = (w, h), None

    def read(self):
        w, h = self.size
        buf = self.p.stdout.read(w * h * 3)
        if len(buf) == w * h * 3:
            self.last = np.frombuffer(buf, np.uint8).reshape(h, w, 3).copy()
        return self.last

    def close(self):
        self.p.stdout.close(); self.p.wait()


def src_path_and_time(shot):
    s = shot["src"]
    if s in ("apollo", "earth"):
        return ROOT / f"assets/broll_dl/{s}/{s}.mp4", shot["in"]
    m = META[shot["id"]]
    return graded_file(s), shot["in"] - m["src_start_s"]


# ---------------------------------------------------------------- image helpers

def ease(x):
    x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)


def zoom_crop(img, z, cx=0.5, cy=0.5, out=(WW, WH)):
    h, w = img.shape[:2]
    cw, ch = w / z, h / z
    x0 = int(np.clip(cx * w - cw / 2, 0, w - cw)); y0 = int(np.clip(cy * h - ch / 2, 0, h - ch))
    return cv2.resize(img[y0:y0 + int(ch), x0:x0 + int(cw)], out, interpolation=cv2.INTER_AREA)


def luma(img):
    return (img[..., 0] * 0.2126 + img[..., 1] * 0.7152 + img[..., 2] * 0.0722) / 255.0


GRAIN = [cv2.resize(RNG.standard_normal((WH // 2, WW // 2)).astype(np.float32), (WW, WH), interpolation=cv2.INTER_CUBIC)
         for _ in range(10)]
YY, XX = np.mgrid[0:WH, 0:WW]
VIG = (1 - 0.30 * np.clip(((XX - WW / 2) / (WW / 2)) ** 2 * 0.6 + ((YY - WH / 2) / (WH / 2)) ** 2 * 0.9, 0, 1) ** 1.3).astype(np.float32)


def finish(img, fi, grain=7.0, halation=0.16):
    f = img.astype(np.float32)
    if halation:
        L = luma(img)
        hi = np.clip((L - 0.72) / 0.28, 0, 1).astype(np.float32)
        glow = cv2.GaussianBlur(hi, (0, 0), 10)
        f += glow[..., None] * np.array([255, 95, 40], np.float32) * halation
    f *= VIG[..., None]
    g = GRAIN[fi % len(GRAIN)] * grain
    f += g[..., None]
    return np.clip(f, 0, 255).astype(np.uint8)


def bw(img, contrast=1.35, crush=0.06):
    L = luma(img)
    L = np.clip((L - crush) / (1 - crush), 0, 1)
    L = 0.5 + (L - 0.5) * contrast
    L = np.clip(L, 0, 1)
    L = L * L * (3 - 2 * L) * 0.6 + L * 0.4
    out = (L * 255).astype(np.uint8)
    return np.dstack([out, out, out])


# ---------------------------------------------------------------- paper cut newspaper

def _load_rgba(p, size=None):
    im = Image.open(p).convert("RGBA")
    if size: im = im.resize(size, Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255


CRUMPLE = cv2.cvtColor((_load_rgba(ROOT / "assets/paper/TornPaper_24.png", (WW, WH))[..., :3] * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
STAIN = cv2.cvtColor((_load_rgba(ROOT / "assets/paper/Texture_1.png", (WW, WH))[..., :3] * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
_p = 6.0
_xr, _yr = (XX + YY) / math.sqrt(2), (XX - YY) / math.sqrt(2)
SCREEN = ((np.cos(2 * np.pi * _xr / _p) + np.cos(2 * np.pi * _yr / _p)) / 4 + 0.5).astype(np.float32)
PAPER = np.array([233, 226, 207], np.float32)
INK = np.array([26, 22, 19], np.float32)


def torn_mask(seed, inset=34):
    r = np.random.default_rng(seed)
    m = np.zeros((WH, WW), np.uint8)
    def edge(n, amp):
        v = np.cumsum(r.normal(0, amp, n)); v -= np.linspace(v[0], v[-1], n); return v
    top = inset + edge(WW, 0.9); bot = WH - inset + edge(WW, 0.9)
    lef = inset + edge(WH, 0.9); rig = WW - inset + edge(WH, 0.9)
    pts = [(x, top[x]) for x in range(0, WW, 4)] + [(rig[y], y) for y in range(0, WH, 4)] + \
          [(x, bot[x]) for x in range(WW - 1, 0, -4)] + [(lef[y], y) for y in range(WH - 1, 0, -4)]
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255)
    return m.astype(np.float32) / 255


def paper_cut(img, t):
    step = int(t * 10)                      # animated on threes (10 fps), stop-motion feel
    r = np.random.default_rng(step)
    L = luma(img)
    lo, hi = np.percentile(L, 3), np.percentile(L, 97)
    L = np.clip((L - lo) / max(0.05, hi - lo), 0, 1) ** 0.75   # auto-levels: newsprint reads light
    post = np.round(L * 3) / 3              # cut-paper tonal layers
    tone = np.where(post > 0.9, 1.0, np.where(post < 0.1, 0.0, (L > SCREEN).astype(np.float32) * 0.85 + 0.15 * post))
    tone = cv2.GaussianBlur(tone.astype(np.float32), (0, 0), 0.6)
    col = INK + (PAPER - INK) * tone[..., None]
    col *= (0.82 + 0.18 * CRUMPLE)[..., None]
    col *= (0.75 + 0.25 * STAIN)[..., None]
    piece = col
    mask = torn_mask(step % 4)
    ang = r.uniform(-1.4, 1.4); dx, dy = r.uniform(-5, 5, 2)
    M = cv2.getRotationMatrix2D((WW / 2, WH / 2), ang, 1.0); M[:, 2] += (dx, dy)
    piece = cv2.warpAffine(piece, M, (WW, WH), borderMode=cv2.BORDER_REFLECT)
    mask = cv2.warpAffine(mask, M, (WW, WH))
    shadow = cv2.GaussianBlur(np.roll(mask, (10, 8), (0, 1)), (0, 0), 9) * 0.7
    bg = np.full((WH, WW, 3), 14, np.float32)
    bg *= (1 - shadow[..., None])
    out = bg * (1 - mask[..., None]) + piece * mask[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- film burn / flashes

def burn_field(t, seed=5, intensity=1.0):
    r = np.random.default_rng(seed)
    base = [cv2.resize(r.random((6, 10)).astype(np.float32), (WW, WH), interpolation=cv2.INTER_CUBIC) for _ in range(4)]
    k = t * 3.0; i = int(k) % 3; f = k - int(k)
    n = base[i] * (1 - f) + base[i + 1] * f
    n = np.clip((n - 0.45) * 2.4 * intensity, 0, 1)
    ramp = np.stack([np.clip(n * 1.6, 0, 1), np.clip(n * 1.25 - 0.25, 0, 1) * 0.8, np.clip(n * 1.4 - 0.75, 0, 1)], -1)
    return (ramp * 255).astype(np.float32)


def flash_overlay(img, k, seed):
    """k = frames since cut. 0: shutter closed, 1-3: overexposed flash, then warm burn leak fading."""
    f = img.astype(np.float32)
    if k == 0:
        return (f * 0.08).astype(np.uint8)
    if k <= 3:
        a = [0, 0.85, 0.5, 0.25][k]
        f = f * (1 - a) + 255 * a
    leak_a = max(0.0, 1 - k / 11)
    if leak_a > 0:
        side = np.random.default_rng(seed).integers(0, 2)
        g = (XX / WW) if side else (1 - XX / WW)
        g = np.clip(g * 1.6 - 0.55, 0, 1) ** 1.5
        f += (g[..., None] * np.array([255, 120, 40]) * 0.9 * leak_a).astype(np.float32)
    return np.clip(f, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- animated b-roll: comments

COMMENTS = [("@ana.sales", "quero!"), ("@brunocria", "link?"), ("@lojadaju", "como funciona?"), ("@pedro.fit", "manda o link"),
            ("@mari.afiliada", "eu quero"), ("@caio.dev", "qual o valor?"), ("@studio.lu", "LINK pfv"), ("@rafa.store", "tem cupom?"),
            ("@bia.makes", "quero saber mais"), ("@joao.vendas", "me manda"), ("@ctrlshop", "como compra?"), ("@nina.art", "link aqui"),
            ("@tiago.br", "onde acha?"), ("@loja.vibe", "funciona pra loja?"), ("@duda.co", "quero o link"), ("@leo.creator", "chama no direct?"),
            ("@vivi.style", "valor??"), ("@gu.santos", "eu!!"), ("@pri.loja", "link"), ("@marcos.tech", "quero tbm"),
            ("@isa.moda", "manda pra mim"), ("@kadu", "como faço?"), ("@lari.shop", "quero!!"), ("@dan.edit", "link?")] * 2
AVA = [(120, 96, 160), (70, 120, 150), (160, 100, 80), (90, 140, 110), (150, 80, 120), (100, 100, 100)]


def comments_frame(t, dur):
    sc = 2
    im = Image.new("RGB", (WW * sc, WH * sc), (6, 6, 7))
    d = ImageDraw.Draw(im)
    fn = ImageFont.truetype(FONT_SANS, 21 * sc); ft = ImageFont.truetype(FONT_SANS, 26 * sc)
    fsmall = ImageFont.truetype(FONT_SANS, 20 * sc)
    speed = (t / dur) ** 2.2                       # accelerating scroll = hours slipping away
    off = (t * 70 + speed * 2600) * sc
    cw, ch, gap = 600 * sc, 78 * sc, 14 * sc
    x0 = (WW * sc - cw) // 2 - 120 * sc
    for i, (u, c) in enumerate(COMMENTS):
        y = int(WH * sc * 0.18 + i * (ch + gap) - off)
        if y < -ch or y > WH * sc: continue
        d.rounded_rectangle((x0, y, x0 + cw, y + ch), radius=16 * sc, fill=(20, 20, 22), outline=(38, 38, 42), width=sc)
        d.ellipse((x0 + 16 * sc, y + 17 * sc, x0 + 60 * sc, y + 61 * sc), fill=AVA[i % len(AVA)])
        d.text((x0 + 76 * sc, y + 12 * sc), u, font=fn, fill=(140, 140, 148))
        d.text((x0 + 76 * sc, y + 38 * sc), c, font=ft, fill=(236, 236, 236))
        d.text((x0 + cw - 120 * sc, y + 28 * sc), "Responder", font=fsmall, fill=(88, 88, 96))
    # clock (time passing) on the right
    mins = int(23 * 60 + 41 + (t / dur) ** 1.6 * 200) % (24 * 60)
    clock = f"{mins // 60:02d}:{mins % 60:02d}"
    fc = ImageFont.truetype(FONT_SERIF, 74 * sc)
    d.text((WW * sc - 300 * sc, WH * sc * 0.40), clock, font=fc, fill=(235, 235, 235))
    d.text((WW * sc - 296 * sc, WH * sc * 0.40 + 92 * sc), "respondendo um por um", font=fsmall, fill=(120, 120, 128))
    img = np.asarray(im.resize((WW, WH), Image.LANCZOS))
    if speed > 0.15:                                # vertical motion blur when the scroll runs away
        k = int(3 + speed * 26) | 1
        ker = np.zeros((k, 1), np.float32); ker[:] = 1 / k
        blurred = cv2.filter2D(img, -1, ker)
        left = img.copy(); left[:, :int(WW * 0.68)] = blurred[:, :int(WW * 0.68)]
        img = left
    return img


# ---------------------------------------------------------------- logo morph with TV glow

SYMBOL = Image.open(ROOT / "assets/logo/simbolo.png").convert("RGBA")
_LAT = Image.open(ROOT / "assets/logo/lateral_branco.png").convert("RGBA")
_cols = np.asarray(_LAT)[..., 3].max(0)
_gap_start = next(x for x in range(200, _LAT.width) if _cols[x] == 0)
_word_x = next(x for x in range(_gap_start, _LAT.width) if _cols[x] > 0)
WORD = _LAT.crop((_word_x, 0, _LAT.width, _LAT.height))
_rows = np.asarray(WORD)[..., 3].max(1); _wy = np.nonzero(_rows)[0]
WORD = WORD.crop((0, _wy[0], WORD.width, _wy[-1] + 1))
SYM_LAT_H = np.nonzero(np.asarray(_LAT.crop((0, 0, _gap_start, _LAT.height)))[..., 3].max(1))[0]
WORD_RATIO = WORD.height / (SYM_LAT_H[-1] - SYM_LAT_H[0] + 1)   # wordmark height relative to symbol height


def rounded_poly(x0, y0, x1, y1, radii, n=24):
    tl, tr, br, bl = radii
    pts = []
    for (cx, cy, r, a0) in [(x0 + tl, y0 + tl, tl, 180), (x1 - tr, y0 + tr, tr, 270), (x1 - br, y1 - br, br, 0), (x0 + bl, y1 - bl, bl, 90)]:
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def logo_frame(t):
    """t from 0 (segment start). Returns 1080x608 RGB."""
    sc = 2
    im = Image.new("RGBA", (WW * sc, WH * sc), (0, 0, 0, 255))
    S = 190 * sc                                           # final symbol height in the centred phase
    cx, cy = WW * sc / 2, WH * sc / 2
    # phases
    p_dot = ease(t / 0.30)
    p_morph = ease((t - 0.30) / 0.55)
    p_k = ease((t - 0.80) / 0.20)
    p_slide = ease((t - 0.98) / 0.60)
    # layout of the final lockup
    sym_h_final = 120 * sc
    sym_w_final = sym_h_final * SYMBOL.width / SYMBOL.height
    word_h = sym_h_final * WORD_RATIO
    word_w = word_h * WORD.width / WORD.height
    gap = 46 * sc
    total = sym_w_final + gap + word_w
    sym_cx_final = cx - total / 2 + sym_w_final / 2
    size = S + (sym_h_final - S) * p_slide
    scx = cx + (sym_cx_final - cx) * p_slide
    if p_morph <= 0:
        r = 6 * sc + (size / 2 - 6 * sc) * 0  # dot
        rad = 10 * sc * p_dot
        d = ImageDraw.Draw(im)
        d.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=ORANGE + (255,))
    else:
        w = size * SYMBOL.width / SYMBOL.height
        cur = 20 * sc + (size - 20 * sc) * p_morph
        cw_ = 20 * sc + (w - 20 * sc) * p_morph
        R = cur / 2 * (1 - p_morph) + cur * 0.19 * p_morph
        radii = (R, R, R, R * (1 - p_morph))
        shape = Image.new("L", im.size, 0)
        ImageDraw.Draw(shape).polygon(rounded_poly(scx - cw_ / 2, cy - cur / 2, scx + cw_ / 2, cy + cur / 2, radii), fill=255)
        solid = Image.new("RGBA", im.size, ORANGE + (255,))
        im.paste(solid, (0, 0), shape)
        if p_k > 0:
            sym = SYMBOL.resize((int(w), int(size)), Image.LANCZOS)
            layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
            layer.paste(sym, (int(scx - w / 2), int(cy - size / 2)))
            im = Image.blend(im, Image.alpha_composite(im, layer), p_k)
    if p_slide > 0:
        wd = WORD.resize((int(word_w), int(word_h)), Image.LANCZOS)
        reveal = ease((t - 1.10) / 0.55)
        wx = int(cx - total / 2 + sym_w_final + gap); wy = int(cy - word_h / 2)
        m = np.asarray(wd)[..., 3].astype(np.float32) * (np.arange(wd.width) < reveal * wd.width * 1.15)[None, :] / 255
        a = Image.fromarray((m * 255 * min(1, reveal * 2)).astype(np.uint8))
        wd.putalpha(a)
        if reveal < 1:
            wd = wd.filter(ImageFilter.GaussianBlur((1 - reveal) * 6 * sc))
        im.alpha_composite(wd, (wx, wy))
    img = np.asarray(im.convert("RGB").resize((WW, WH), Image.LANCZOS)).astype(np.float32)
    # TV glow: bloom, scanlines, slight RGB split, flicker, CRT power-on line
    hot = np.clip(img - 150, 0, None) * 1.6               # bloom only from the brightest parts
    bloom = cv2.GaussianBlur(hot, (0, 0), 12) * 0.30 + cv2.GaussianBlur(img, (0, 0), 40) * 0.22
    img = img + bloom
    img[:, :, 0] = np.roll(img[:, :, 0], 2, 1); img[:, :, 2] = np.roll(img[:, :, 2], -2, 1)
    img *= np.where((YY % 3) == 0, 0.80, 1.0)[..., None]
    img *= 1 + 0.035 * math.sin(t * 61) * math.sin(t * 17)
    if t < 0.18:
        line = np.exp(-((YY - WH / 2) / (2 + 120 * t)) ** 2) * np.clip(1 - np.abs(XX - WW / 2) / (WW * (0.15 + 3 * t)), 0, 1)
        img += (line * 255 * (1 - t / 0.18))[..., None]
    fade_out = ease((FILM_END - (PLAN["shots"][-1]["t"][0] + t)) / 0.5)
    return np.clip(img * fade_out, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- captions

KEY = {"madrugadas.", "não", "para.", "construir.", "construiu.", "Direct.", "Brasil.", "construção.", "Keymatic."}
IMPACT = {"Então a gente construiu.", "É construção.", "Keymatic."}


def caption_lines():
    out = []
    for i, line in enumerate(PLAN["voice"]):
        a, b = line["src"]
        ws = [w for w in WORDS if a - 0.02 <= w["s"] <= b - 0.01]
        start = line["at"]
        nxt = PLAN["voice"][i + 1]["at"] if i + 1 < len(PLAN["voice"]) else FILM_END
        end = min(nxt - 0.05, start + (b - a) + 0.9)
        if i == len(PLAN["voice"]) - 1: end = FILM_END - 0.3
        out.append({"text": line["line"], "start": start, "end": end,
                    "words": [(w["w"], start + w["s"] - a) for w in ws], "impact": line["line"] in IMPACT})
    return out


CAPS = caption_lines()
_font_cache = {}


def font(path, size):
    k = (path, size)
    if k not in _font_cache: _font_cache[k] = ImageFont.truetype(path, size)
    return _font_cache[k]


def draw_caption(canvas, t):
    d = ImageDraw.Draw(canvas)
    for c in CAPS:
        if c["text"] == "Keymatic.": continue               # the logo itself says it
        if not (c["start"] - 0.05 <= t <= c["end"] + 0.15): continue
        out_a = 1 - ease((t - c["end"]) / 0.15)
        f = font(FONT_SERIF_I, 54) if c["impact"] else font(FONT_SANS, 38)
        words = c["words"]
        # wrap to max 600 px centred (x 240-840): clear of the Reels button rail (x > 840 below y 1100)
        lines, cur = [], []
        for w in words:
            trial = " ".join(x[0] for x in cur + [w])
            if cur and d.textlength(trial, font=f) > 600: lines.append(cur); cur = [w]
            else: cur.append(w)
        if cur: lines.append(cur)
        y = 1312
        for ln in lines:
            full = " ".join(x[0] for x in ln)
            x = (W - d.textlength(full, font=f)) / 2
            for wd, ws in ln:
                a = ease((t - ws + 0.04) / 0.14) * out_a
                if a <= 0:
                    x += d.textlength(wd + " ", font=f); continue
                col = ORANGE if wd in KEY else (240, 238, 232)
                rise = int((1 - a) * 8)
                d.text((x, y + rise), wd, font=f, fill=tuple(int(v * a) for v in col))
                x += d.textlength(wd + " ", font=f)
            y += int(f.size * 1.3)
    # closing line under the tagline
    t0 = 41.0
    if t >= t0:
        a = ease((t - t0) / 0.4) * (1 - ease((t - (FILM_END - 0.35)) / 0.3))
        f = font(FONT_SANS, 30)
        for k, s in enumerate(["Comece de graça,", "sem cartão de crédito."]):
            x = (W - d.textlength(s, font=f)) / 2
            d.text((x, 1400 + k * 40), s, font=f, fill=tuple(int(v * a) for v in (200, 198, 192)))


def draw_top(canvas, t):
    """Complementary visual hook above the picture, during the opening only."""
    if not (0.45 <= t <= 9.9): return
    a = ease((t - 0.45) / 0.35) * (1 - ease((t - 9.5) / 0.4))
    d = ImageDraw.Draw(canvas)
    f = font(FONT_SERIF_I, 40)
    s = "a parte que ninguém posta."
    x = (W - d.textlength(s, font=f)) / 2
    d.text((x, 572), s, font=f, fill=tuple(int(v * a) for v in (225, 222, 214)))


# ---------------------------------------------------------------- shot renderer

def shot_frames(shot):
    t0, t1 = shot["t"]
    f0, f1 = round(t0 * FPS), round(t1 * FPS)
    n = f1 - f0
    fx = shot["fx"]
    if shot["src"] == "black":
        for k in range(n):
            t = k / FPS
            env = math.sin(math.pi * min(1, t / (n / FPS))) ** 0.7
            img = burn_field(t, intensity=0.6 + 0.9 * env)
            if k >= n - 2: img = img * 0.2 + 255 * 0.8
            yield f0 + k, np.clip(img, 0, 255).astype(np.uint8), {"grain": 9, "hal": 0.0}
        return
    if shot["src"] == "anim_comments":
        for k in range(n):
            yield f0 + k, comments_frame(k / FPS, n / FPS), {"grain": 5, "hal": 0.08}
        return
    if shot["src"] == "anim_logo":
        for k in range(n):
            yield f0 + k, logo_frame(k / FPS), {"grain": 3, "hal": 0.0}
        return
    path, st = src_path_and_time(shot)
    big = (1296, 729)
    rd = Reader(path, st, n, big)
    tail = shot.get("tail")
    tail_n = round(tail[1] * FPS) - f1 if tail else 0
    held = prev = None
    for k in range(n + tail_n):
        t = k / FPS
        if k < n:
            fr = rd.read()
            held = fr
        else:
            fr = held
        if fx == "papercut":
            fr = cv2.resize(rd.last if k < n else held, (WW, WH))
            img = paper_cut(fr, t)
            yield f0 + k, img, {"grain": 4, "hal": 0.0}
            continue
        z = 1.0
        if fx == "pushin": z = 1.0 + 0.07 * ease(t / (n / FPS))
        if fx == "shutter": z = 1.0 + 0.05 * (1 - ease(k / 8))
        if fx == "freeze_bw_tail" and k >= n: z = 1.02 + 0.05 * ease((k - n) / max(1, tail_n))
        if fx == "noir" and k % 2 and prev is not None:   # noir runs on twos
            fr = prev
        prev = fr
        img = zoom_crop(fr, z)
        if fx == "noir":
            img = bw(img, 1.55, 0.10)
            img = np.clip(img.astype(np.float32) * (0.93 + 0.07 * RNG.random()), 0, 255).astype(np.uint8)
        elif fx in ("bw", "bw_zoom"):
            if fx == "bw_zoom":                              # crop off the source's corner credit, slow drift
                img = zoom_crop(fr, 1.18 + 0.04 * ease(t / (n / FPS)), cx=0.56, cy=0.58)
            img = bw(img, 1.25, 0.04)
        elif fx == "night":
            img = np.clip(img.astype(np.float32) * np.array([0.86, 0.93, 1.05]) * 0.92, 0, 255).astype(np.uint8)
        elif fx == "freeze_bw_tail" and k >= n:
            p = ease((k - n) / 9)
            g = bw(img, 1.3, 0.05)
            img = (img * (1 - p) + g * p * (1 - 0.35 * ease((k - n) / max(1, tail_n)))).astype(np.uint8)
            if k >= n + tail_n - 2: img = (img * 0.2 + 255 * 0.8).astype(np.uint8)
        elif fx == "bw_fade":
            fo = ease((n - k) / 11)
            img = (img * fo).astype(np.uint8)
        if fx == "shutter" or shot["id"] in ("S00", "S08"):
            if k < 12: img = flash_overlay(img, k, hash(shot["id"]) % 1000)
        yield f0 + k, img, {"grain": 10 if fx == "noir" else 6.5, "hal": 0.0 if fx in ("noir", "bw") else 0.16}
    rd.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--from", dest="t_from", type=float, default=0)
    ap.add_argument("--to", dest="t_to", type=float, default=FILM_END)
    ap.add_argument("--stills", type=str, default="", help="comma list of seconds to dump as PNG instead of a movie")
    a = ap.parse_args()
    total = round(FILM_END * FPS)
    stills = [round(float(s) * FPS) for s in a.stills.split(",") if s]
    out = ROOT / ("renders/picture_preview.mp4" if a.preview else "renders/picture.mov")
    out.parent.mkdir(exist_ok=True)
    enc = None
    if not stills:
        sz = "540x960" if a.preview else f"{W}x{H}"
        codec = ["-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p"] if a.preview else \
                ["-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le"]
        enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                                "-r", "30000/1001", "-i", "-", "-vf", f"scale={sz}", *codec, str(out)], stdin=subprocess.PIPE)
    fa, fb = round(a.t_from * FPS), round(a.t_to * FPS)
    frames = {}
    for shot in PLAN["shots"]:
        s0 = round(shot["t"][0] * FPS); s1 = round((shot.get("tail") or shot["t"])[1] * FPS)
        if s1 <= fa or s0 >= fb: continue
        if stills and not any(s0 <= s < s1 for s in stills): continue
        for fi, img, opt in shot_frames(shot):
            if fi < fa or fi >= fb: continue
            if stills:
                if fi in stills: frames[fi] = (img, opt)
                continue
            emit(enc, fi, (img, opt), fa)
    for fi in sorted(frames):
        if stills:
            canvas = compose_canvas(fi, *frames[fi])
            canvas.save(ROOT / f"review/still_{fi / FPS:06.2f}.png")
    if enc:
        enc.stdin.close(); enc.wait(); print("wrote", out)


_emitted = {"next": None}


def compose_canvas(fi, img, opt):
    t = fi / FPS
    win = finish(img, fi, opt["grain"], opt["hal"])
    canvas = Image.new("RGB", (W, H), (0, 0, 0))
    canvas.paste(Image.fromarray(win), (0, WY))
    draw_top(canvas, t)
    draw_caption(canvas, t)
    return canvas


def emit(enc, fi, item, fa):
    if _emitted["next"] is None: _emitted["next"] = fa
    while _emitted["next"] < fi:                       # gaps (e.g. head before first shot) are black
        black = Image.new("RGB", (W, H), (0, 0, 0))
        draw_top(black, _emitted["next"] / FPS); draw_caption(black, _emitted["next"] / FPS)
        enc.stdin.write(np.asarray(black).tobytes()); _emitted["next"] += 1
    if fi < _emitted["next"]: return                    # overlap (tail vs next shot): first writer wins
    enc.stdin.write(np.asarray(compose_canvas(fi, *item)).tobytes()); _emitted["next"] += 1
    if fi % 60 == 0: print(f"  {fi / FPS:5.1f}s", flush=True)


if __name__ == "__main__":
    sys.exit(main())
