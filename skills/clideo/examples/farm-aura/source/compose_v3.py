"""Founder-aura v3 compositor: cloned voice, Noir Cut paper titles, cobalt cut-paper 0,01 % counter, fixed-place
Clideo captions, no gratuitous flashes (only the final burst and the drop), sans slogan under the logo.

Usage: python compose_v3.py [--stills 1.0,2.0,...]
"""
import argparse, json, math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as k1
import compose_v2 as k2

ROOT = k1.ROOT
PLAN = json.loads((ROOT / "artifacts/shots_v3.json").read_text())
FPS, W, H, WW, WH, WY = k1.FPS, k1.W, k1.H, k1.WW, k1.WH, k1.WY
FILM_END = PLAN["shots"][-1]["t"][1]
LOGO_T0 = PLAN["shots"][-1]["t"][0]
k1.FILM_END, k1.PLAN = FILM_END, PLAN
STOP = PLAN["stop"]
PLAN["titles"] = []            # headlines now come from the Clideo editorial track (assets/titles_v3.mov)
TAKE = [w for w in json.loads((ROOT / "artifacts/words_clone_v3.json").read_text())
        if not (w["w"].startswith("[") or w["w"].endswith("]"))]
k2.GRADED.append(("C0107", next((ROOT / "grade/r5").glob("C0107_*.mov")), 854 / FPS, 944 / FPS))

MONT = str(Path.home() / "Library/Fonts/Montserrat-Black.ttf")
INTER_SB = str(Path.home() / "Library/Fonts/Inter-SemiBold.ttf")
INTER_R = str(Path.home() / "Library/Fonts/Inter-Regular.ttf")
PAPER = np.array([242, 239, 243], np.float32)      # Noir Cut measured palette (STYLE.md)
COBALT = np.array([52, 45, 223], np.float32)
YELLOW = np.array([247, 197, 11], np.float32)
INK = np.array([8, 5, 9], np.float32)


def resolve(shot, dur):
    s, i = shot["src"], shot["in"]
    for src, f, a, b in k2.GRADED:                       # graded A67 ranges, tolerant tail (reader holds last frame)
        if src == s and a - 0.02 <= i and i + dur <= b + 0.12:
            return f, i - a
    p, st, _ = k2.resolve(shot, dur)
    return p, st


# ---------------------------------------------------------------- Noir Cut paper type

_glyph_cache = {}


def _roughen(mask, px, seed):
    rng = np.random.default_rng(seed)
    n = cv2.GaussianBlur(rng.random(mask.shape).astype(np.float32), (0, 0), max(1.0, px * 0.5))
    n = (n - n.mean()) / (n.std() + 1e-6)
    d = cv2.GaussianBlur(mask, (0, 0), max(0.8, px * 0.35))
    return np.clip((d + n * 0.10 - 0.5) * 9 + 0.5, 0, 1)


def glyph(ch, size, fill, border, border_px, seed):
    """One cut-paper glyph: letter in `fill`, torn paper margin in `border` (or none). RGBA float 0-255."""
    key = (ch, size, tuple(fill), None if border is None else tuple(border), border_px, seed)
    if key in _glyph_cache: return _glyph_cache[key]
    f = ImageFont.truetype(MONT, size)
    l, t, r, b = f.getbbox(ch)
    pad = border_px * 2 + 10
    w, h = max(1, r - l) + pad * 2, max(1, b - t) + pad * 2
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).text((pad - l, pad - t), ch, font=f, fill=255)
    letter = np.asarray(m).astype(np.float32) / 255
    letter = _roughen(letter, 1.5, seed)
    out = np.zeros((h, w, 4), np.float32)
    if border is not None and border_px > 0:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (border_px * 2 + 1, border_px * 2 + 1))
        tile = _roughen(cv2.dilate(letter, k), border_px, seed + 7)
        grain = np.random.default_rng(seed + 3).normal(0, 6, (h, w, 1)).astype(np.float32)
        out[..., :3] = border + grain
        out[..., 3] = tile * 255
    out[..., :3] = out[..., :3] * (1 - letter[..., None]) + fill * letter[..., None]
    out[..., 3] = np.maximum(out[..., 3], letter * 255)
    _glyph_cache[key] = out
    return out


def paste_rgba(dst, src, x, y, alpha=1.0):
    """Alpha-composite float RGBA src onto float RGB dst at integer top-left (clipped)."""
    h, w = src.shape[:2]
    x0, y0 = max(0, x), max(0, y); x1, y1 = min(dst.shape[1], x + w), min(dst.shape[0], y + h)
    if x1 <= x0 or y1 <= y0: return
    s = src[y0 - y:y1 - y, x0 - x:x1 - x]
    a = s[..., 3:4] / 255 * alpha
    dst[y0:y1, x0:x1] = dst[y0:y1, x0:x1] * (1 - a) + s[..., :3] * a


def rotate_rgba(img, deg):
    if abs(deg) < 0.05: return img
    h, w = img.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), deg, 1.0)
    c, s = abs(M[0, 0]), abs(M[0, 1])
    nw, nh = int(h * s + w * c) + 2, int(h * c + w * s) + 2
    M[0, 2] += nw / 2 - w / 2; M[1, 2] += nh / 2 - h / 2
    return cv2.warpAffine(img, M, (nw, nh), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))


def paper_line(dst, text, size, cx, cy, t_rel, style, seed=0, alive=1.0):
    """Lay one line of cut-paper glyphs centred on (cx, cy). Animated on twos (12 fps) with a staggered drop-in."""
    step = int(t_rel * 12)
    rng = np.random.default_rng(seed * 1000 + step)
    f = ImageFont.truetype(MONT, size)
    adv = [f.getlength(c) for c in text]
    x = cx - sum(adv) / 2
    _, cap_t, _, cap_b = f.getbbox("H")
    ref_mid = (cap_t + cap_b) / 2                            # glyphs sit on the baseline, not centred one by one
    for i, ch in enumerate(text):
        if ch == " ":
            x += adv[i]; continue
        appear = 0.035 * i
        p = k1.ease((t_rel - appear) / 0.22)
        if p <= 0:
            x += adv[i]; continue
        if style == "noir":
            g = glyph(ch, size, PAPER, None, 0, seed * 97 + i)
            shadow = glyph(ch, size, COBALT, None, 0, seed * 97 + i)
        else:   # cobalt digits on a torn white paper tile
            g = glyph(ch, size, COBALT, PAPER, max(6, size // 14), seed * 97 + i)
            shadow = glyph(ch, size, INK, INK, max(6, size // 14), seed * 97 + i)
        rot = rng.uniform(-3.5, 3.5) + (1 - p) * (-18 if i % 2 else 14)
        dy = rng.uniform(-3, 3) - (1 - p) * size * 0.55
        gr = rotate_rgba(g, rot); sr = rotate_rgba(shadow, rot)
        _, gt, _, gb = f.getbbox(ch)
        gx = int(x + adv[i] / 2 - gr.shape[1] / 2); gy = int(cy + ((gt + gb) / 2 - ref_mid) - gr.shape[0] / 2 + dy)
        off = int(size * (0.07 if style == "noir" else 0.05))
        paste_rgba(dst, sr, gx + off, gy + off, 0.9 * min(1, p * 1.4) * alive)
        paste_rgba(dst, gr, gx, gy, min(1, p * 1.4) * alive)
        x += adv[i]


def noir_title(img, title, t_film):
    t0, t1 = title["t"]
    if not (t0 <= t_film <= t1): return img
    t = t_film - t0
    alive = 1 - k1.ease((t_film - (t1 - 0.25)) / 0.25)
    words = title["text"].split()
    half = math.ceil(len(words) / 2)
    lines = [" ".join(words[:half]), " ".join(words[half:])]
    f = img.astype(np.float32)
    f *= 1 - 0.28 * alive                                   # a touch of dark paper behind the type
    size = 96
    for k, ln in enumerate(lines):
        paper_line(f, ln, size, WW / 2, WH * 0.40 + (k - 0.5) * size * 1.05, t - k * 0.18, "noir", seed=hash(title["text"]) % 97 + k, alive=alive)
    return np.clip(f, 0, 255).astype(np.uint8)


def counter(img, t_film):
    line = next(v for v in PLAN["voice"] if v["line"].startswith("Zero"))
    a = line["src"][0]
    ws = [w for w in TAKE if line["src"][0] - 0.01 <= w["s"] <= line["src"][1]]
    steps = ["0", "0,", "0,0", "0,01", "0,01", "0,01%"]
    shown, since = None, 0.0
    for w, s in zip(ws, steps):
        st = line["at"] + w["s"] - a - 0.03
        if t_film >= st and s != shown: shown, since = s, st
    end = line["at"] + (line["src"][1] - a) + 0.35
    if shown is None or t_film > end + 0.25: return img
    alive = 1 - k1.ease((t_film - end) / 0.25)
    f = img.astype(np.float32) * (1 - 0.35 * alive)
    size = 210
    paper_line(f, shown, size, WW / 2, WH * 0.47, 10.0 + (t_film - line["at"]), "cobalt", seed=5, alive=alive)
    # yellow hand-drawn scribble under the number, drawn while the last glyph lands
    full = shown.endswith("%")
    if full:
        p = k1.ease((t_film - since) / 0.35)
        rng = np.random.default_rng(int(t_film * 12))
        n = 28; x0, x1 = WW / 2 - 300, WW / 2 - 300 + 600 * p
        pts = np.array([[x0 + (x1 - x0) * i / (n - 1), WH * 0.47 + size * 0.55 + math.sin(i * 0.9) * 7 + rng.uniform(-2, 2)] for i in range(n)], np.int32)
        layer = np.zeros_like(f)
        cv2.polylines(layer, [pts], False, YELLOW.tolist(), 13, cv2.LINE_AA)
        m = (layer.sum(2, keepdims=True) > 0).astype(np.float32) * alive
        f = f * (1 - m) + layer * m
    return np.clip(f, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- shots

def shot_frames(shot):
    t0, t1 = shot["t"]
    f0, f1 = round(t0 * FPS), round(t1 * FPS)
    n = f1 - f0
    fx = shot["fx"]
    if shot["src"] == "black":
        for k in range(n):
            t = k / FPS
            env = math.sin(math.pi * min(1, t / (n / FPS))) ** 0.7
            img = k1.burn_field(t, seed=9, intensity=0.45 + 0.9 * env)
            if k >= n - 2: img = img * 0.15 + 255 * 0.85
            yield f0 + k, np.clip(img, 0, 255).astype(np.uint8), {"grain": 9, "hal": 0.0}
        return
    if shot["src"] == "anim_logo":
        for k in range(n):
            yield f0 + k, k1.logo_frame(k / FPS), {"grain": 3, "hal": 0.0}
        return
    path, st = resolve(shot, n / FPS)
    sw, sh = k2.probe_size(path)
    big = (1296, 729) if sw >= sh else (1080, 1920)
    rd = k1.Reader(path, st, n, big)
    short = n / FPS < 0.35
    for k in range(n):
        t = k / FPS; tf = t0 + t
        fr = rd.read()
        if fr is None: break
        if fx == "papercut":
            yield f0 + k, k1.paper_cut(cv2.resize(k2.to_window(fr), (WW, WH)), t), {"grain": 4, "hal": 0.0}
            continue
        z, cx, cy = 1.0, 0.5, shot.get("cy", 0.5)
        if fx in ("pushin", "eye", "years"): z = 1.0 + 0.08 * k1.ease(t / (n / FPS))
        if fx == "climax": z = 1.02 + 0.14 * k1.ease(t / (n / FPS))
        if fx == "counter": z = 1.04 + 0.04 * k1.ease(t / (n / FPS))
        if fx in ("shutter", "drop") and not short: z = 1.0 + 0.05 * (1 - k1.ease(k / 8))
        img = k2.to_window(fr, z, cx, cy)
        if shot["src"].startswith("idol:") and fx in ("archive", "counter", "shutter"):
            img = k2.archive(img, 0.15 if shot["src"] in ("idol:jobs", "idol:earth") else 0.35)
        if shot["src"].startswith("traj:"):
            img = k2.traj_look(img)
        if fx in ("bw", "years"):
            img = k1.bw(img, 1.25, 0.04)
            if fx == "years": img = (img * 0.8).astype(np.uint8)
        if fx == "climax" and tf >= STOP:                       # the world stops: drains to B&W
            p = k1.ease((tf - STOP) / 0.4)
            g = k1.bw(img, 1.3, 0.05)
            img = (img * (1 - p) + g * p * (1 - 0.25 * k1.ease((tf - STOP) / 0.7))).astype(np.uint8)
        if fx == "counter":
            img = counter(img, tf)
        # flashes only where they mean something: the final burst and the drop
        if fx == "shutter" and short:
            if k == 0: img = (img * 0.3).astype(np.uint8)
            elif k == 1: img = np.clip(img.astype(np.float32) * 0.65 + 255 * 0.35, 0, 255).astype(np.uint8)
        if fx == "drop" and k < 12:
            img = k1.flash_overlay(img, k, 77)
        for title in PLAN["titles"]:
            img = noir_title(img, title, tf)
        yield f0 + k, img, {"grain": 10 if shot["src"].startswith("traj:") else 6.5,
                            "hal": 0.0 if fx in ("bw", "archive", "counter", "years") else 0.15}
    rd.close()


def end_card(canvas, t):
    tl = t - LOGO_T0
    if tl < 1.6: return
    d = ImageDraw.Draw(canvas)
    out = 1 - k1.ease((t - (FILM_END - 0.45)) / 0.35)
    a1 = k1.ease((tl - 1.6) / 0.5) * out
    f = ImageFont.truetype(INTER_SB, 44)
    s = "Mais tempo para o que só você faz."
    d.text(((W - d.textlength(s, font=f)) / 2, WY + WH / 2 + 96 + (1 - a1) * 10), s, font=f,
           fill=tuple(int(v * a1) for v in (240, 238, 232)))
    a2 = k1.ease((tl - 2.5) / 0.5) * out
    f2 = ImageFont.truetype(INTER_R, 29)
    s2 = "Comece de graça, sem cartão de crédito."
    d.text(((W - d.textlength(s2, font=f2)) / 2, WY + WH / 2 + 162), s2, font=f2, fill=tuple(int(v * a2) for v in (160, 158, 152)))


class Captions(k2.CaptionLayer):
    def __init__(self, path):
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"fps={FPS}",
                                   "-f", "rawvideo", "-pix_fmt", "rgba", "-"], stdout=subprocess.PIPE)
        self.i, self.last = -1, None


def compose_canvas(fi, img, opt, caps):
    t = fi / FPS
    win = k1.finish(img, fi, opt["grain"], opt["hal"])
    canvas = Image.new("RGB", (W, H), (0, 0, 0))
    canvas.paste(Image.fromarray(win), (0, WY))
    if t >= LOGO_T0: end_card(canvas, t)
    for layer in (caps if isinstance(caps, list) else [caps]):
        c = layer.at(fi) if layer else None
        if c is not None and c[..., 3].any():
            base = np.asarray(canvas).astype(np.float32)
            a = c[..., 3:4].astype(np.float32) / 255
            canvas = Image.fromarray((base * (1 - a) + c[..., :3].astype(np.float32) * a).astype(np.uint8))
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", default="")
    a = ap.parse_args()
    caps_path = ROOT / "assets/captions_v3.mov"
    stills = [round(float(s) * FPS) for s in a.stills.split(",") if s]
    out = ROOT / "renders/picture_v3.mov"
    enc = None if stills else subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-",
         "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", str(out)], stdin=subprocess.PIPE)
    caps = None if stills else [Captions(caps_path), Captions(ROOT / "assets/titles_v3.mov")]
    nxt = 0
    for shot in PLAN["shots"]:
        s0, s1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
        if stills and not any(s0 <= s < s1 for s in stills): continue
        for fi, img, opt in shot_frames(shot):
            if stills:
                if fi in stills:
                    layers = []
                    for src in (caps_path, ROOT / "assets/titles_v3.mov"):
                        cap = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{fi / FPS:.4f}", "-i", str(src),
                                              "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True).stdout
                        class One:
                            def __init__(self, b): self.b = b
                            def at(self, _): return np.frombuffer(self.b, np.uint8).reshape(H, W, 4) if len(self.b) == W * H * 4 else None
                        layers.append(One(cap))
                    compose_canvas(fi, img, opt, layers).save(ROOT / f"review/v3_{fi / FPS:06.2f}.png")
                continue
            while nxt < fi:
                enc.stdin.write(np.asarray(compose_canvas(nxt, np.zeros((WH, WW, 3), np.uint8), {"grain": 0, "hal": 0}, caps)).tobytes()); nxt += 1
            if fi < nxt: continue
            enc.stdin.write(np.asarray(compose_canvas(fi, img, opt, caps)).tobytes()); nxt += 1
            if fi % 90 == 0: print(f"  {fi / FPS:5.1f}s", flush=True)
    if enc:
        enc.stdin.close(); enc.wait(); print("wrote", out)


if __name__ == "__main__":
    sys.exit(main())
