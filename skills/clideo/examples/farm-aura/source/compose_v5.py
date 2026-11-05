"""Founder-aura v5 (from v4): Snapchat caption from frame 0; new ending — Noir Cut burst in orange, then every letter
morphs as cut paper through 3-4 typefaces and lands on the official Keymatic wordmark (no symbol), with only the
slogan underneath, clean and held to the end.
Usage: python compose_v5.py [--stills 1.0,2.0,...]
"""
import argparse, json, math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as k1
import compose_v3 as k3
import compose_v4 as k4

ROOT, FPS, W, H, WW, WH, WY = k1.ROOT, k1.FPS, k1.W, k1.H, k1.WW, k1.WH, k1.WY
k4.SNAP = dict(k4.SNAP, t=[0.0, 6.0])                       # the roast is on screen from the first frame
FONTS_DIR = Path.home() / "Library/Fonts"
STYLES = [  # (font, look) — each letter cycles through these before the official glyph
    (FONTS_DIR / "Montserrat-Black.ttf", "paper"),
    (FONTS_DIR / "BebasNeue-Regular.ttf", "tile"),
    (FONTS_DIR / "CHAMBERIDISPLAY-BLACKITALIC.OTF", "paper"),
    (FONTS_DIR / "Inter-Black.ttf", "tile"),
]
ORANGE = np.array([232, 110, 44], np.float32)
PAPER, INK = k3.PAPER, k3.INK
NOIR_IN, NOIR_LEN = 3.6, 1.7                               # burst -> explosion (ends on its white flash)
STEP = 0.17                                                 # one typeface per 0.17 s (on twos-ish at 12 fps)
STAGGER = 0.06

# official wordmark, split into letter pieces (A and T touch in the drawing, so they travel together)
_LAT = np.asarray(Image.open(ROOT / "assets/logo/lateral_branco.png").convert("RGBA"))
_cols = _LAT[..., 3].max(0) > 0
_runs, _in = [], False
for x, c in enumerate(_cols):
    if c and not _in: s0, _in = x, True
    if not c and _in: _runs.append((s0, x)); _in = False
if _in: _runs.append((s0, len(_cols)))
RUNS = _runs[1:]                                            # drop the symbol
CHARS = ["K", "E", "Y", "M", "AT", "I", "C"]
assert len(RUNS) == len(CHARS), RUNS
_rows = np.nonzero(_LAT[:, RUNS[0][0]:, 3].max(1))[0]
TOP, BOT = _rows[0], _rows[-1] + 1
WM_X0, WM_X1 = RUNS[0][0], RUNS[-1][1]
WM_W = 720.0
SCALE = WM_W / (WM_X1 - WM_X0)
CAP_H = (BOT - TOP) * SCALE
CY = WH * 0.44
SLOTS = []
for (a, b), ch in zip(RUNS, CHARS):
    piece = Image.fromarray(_LAT[TOP:BOT, a:b]).resize((max(1, round((b - a) * SCALE)), max(1, round(CAP_H))), Image.LANCZOS)
    cx = WW / 2 - WM_W / 2 + ((a + b) / 2 - WM_X0) * SCALE
    SLOTS.append({"ch": ch, "cx": cx, "piece": np.asarray(piece).astype(np.float32)})

_cache = {}


def styled_glyph(text, font_path, look, seed):
    """Cut-paper glyph whose cap height matches the wordmark. RGBA float."""
    key = (text, str(font_path), look, seed)
    if key in _cache: return _cache[key]
    probe = ImageFont.truetype(str(font_path), 200)
    l, t, r, b = probe.getbbox("H")
    f = ImageFont.truetype(str(font_path), max(8, int(200 * CAP_H / max(1, b - t))))
    l, t, r, b = f.getbbox(text)
    pad = 26
    w, h = r - l + pad * 2, b - t + pad * 2
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).text((pad - l, pad - t), text, font=f, fill=255)
    letter = k3._roughen(np.asarray(m).astype(np.float32) / 255, 1.4, seed)
    out = np.zeros((h, w, 4), np.float32)
    if look == "tile":                                      # white letter on a torn orange paper tile
        kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
        tile = k3._roughen(cv2.dilate(letter, kern), 7, seed + 5)
        out[..., :3] = ORANGE + np.random.default_rng(seed).normal(0, 6, (h, w, 1)).astype(np.float32)
        out[..., 3] = tile * 255
        fill = PAPER
    else:
        fill = PAPER
    out[..., :3] = out[..., :3] * (1 - letter[..., None]) + fill * letter[..., None]
    out[..., 3] = np.maximum(out[..., 3], letter * 255)
    _cache[key] = out
    return out


def shadow_of(g, color):
    s = g.copy(); s[..., :3] = color; return s


def letters_frame(t, base):
    """t: seconds since the letters phase began. base: float RGB window to draw on."""
    step_id = int(t * 12)
    for i, slot in enumerate(SLOTS):
        ts = t - i * STAGGER
        if ts < 0: continue
        k = int(ts / STEP)
        rng = np.random.default_rng(i * 131 + step_id)
        local = ts - k * STEP
        pop = 1 + 0.18 * max(0.0, 1 - local / 0.08)                 # each new face pops in
        if k < len(STYLES):
            font, look = STYLES[k]
            g = styled_glyph(slot["ch"], font, look, i * 7 + k)
            rot = rng.uniform(-6, 6)
            sh_color = ORANGE if look == "paper" else INK
            settle = 0.0
        else:                                                         # the official glyph
            g = slot["piece"].copy()
            settle = k1.ease((ts - len(STYLES) * STEP) / 0.25)
            rot = rng.uniform(-3, 3) * (1 - settle)
            sh_color = ORANGE
            pop = 1 + 0.12 * max(0.0, 1 - (ts - len(STYLES) * STEP) / 0.1)
        if pop != 1:
            g = cv2.resize(g, None, fx=pop, fy=pop, interpolation=cv2.INTER_LINEAR)
        gr = k3.rotate_rgba(g, rot)
        x = int(slot["cx"] - gr.shape[1] / 2); y = int(CY - gr.shape[0] / 2)
        off = int(CAP_H * 0.07)
        k3.paste_rgba(base, k3.rotate_rgba(shadow_of(g, sh_color), rot), x + off, y + off, 0.85 * (1 - settle))
        k3.paste_rgba(base, gr, x, y)
    return base


def wordmark_glow(img, t_settled):
    f = img.astype(np.float32)
    hot = np.clip(f - 150, 0, None) * 1.4
    f = f + cv2.GaussianBlur(hot, (0, 0), 10) * 0.30 + cv2.GaussianBlur(f, (0, 0), 36) * 0.18
    f *= np.where((k1.YY % 3) == 0, 0.86, 1.0)[..., None]
    f *= 1 + 0.025 * math.sin(t_settled * 61) * math.sin(t_settled * 17)
    return np.clip(f, 0, 255).astype(np.uint8)


def paper_bg(fi):
    rng = np.random.default_rng(fi // 3)                    # grain holds ~3 frames (Noir Cut measurement)
    g = cv2.resize(rng.normal(0, 1, (WH // 3, WW // 3)).astype(np.float32), (WW, WH))
    return np.clip(np.full((WH, WW, 3), INK, np.float32) + g[..., None] * 3.5, 0, 255)


def ending_frames(shot):
    f0, f1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
    n_noir = round(NOIR_LEN * FPS)
    rd = k1.Reader(k4.NOIR, NOIR_IN, n_noir, (WW, WH))
    settle_at = (len(SLOTS) - 1) * STAGGER + len(STYLES) * STEP + 0.25
    for k in range(f1 - f0):
        t = k / FPS
        if k < n_noir:
            fr = rd.read()
            img = k4.orange_noir(fr) if fr is not None else np.zeros((WH, WW, 3), np.uint8)
        else:
            tl = t - NOIR_LEN
            base = paper_bg(f0 + k)
            img = letters_frame(tl, base)
            if k - n_noir < 4:                                # out of the explosion's white flash
                a = 1 - (k - n_noir) / 4
                img = img * (1 - a) + 255 * a * 0.85
            img = np.clip(img, 0, 255).astype(np.uint8)
            if tl >= settle_at: img = wordmark_glow(img, tl - settle_at)
        yield f0 + k, img, {"grain": 3, "hal": 0.0}
    rd.close()


def end_card(canvas, t):
    """Only the slogan: clean, under the wordmark, held to the end."""
    shot = k4.PLAN["shots"][-1]
    start = shot["t"][0] + NOIR_LEN + (len(SLOTS) - 1) * STAGGER + len(STYLES) * STEP + 0.45
    if t < start: return
    a = k1.ease((t - start) / 0.6) * (1 - k1.ease((t - (k4.FILM_END - 0.3)) / 0.3))
    d = ImageDraw.Draw(canvas)
    f = ImageFont.truetype(str(FONTS_DIR / "Inter-Medium.ttf"), 38)
    s = "Mais tempo para o que só você faz."
    d.text(((W - d.textlength(s, font=f)) / 2, WY + CY + CAP_H / 2 + 46 + (1 - a) * 8), s, font=f,
           fill=tuple(int(v * a) for v in (228, 226, 220)))


k4.ending_frames = ending_frames
k4.end_card = end_card
k4.LOGO_AT = k4.PLAN["shots"][-1]["t"][0]                   # end_card decides its own start


def main():
    out_name = "picture_v5.mov"
    k4_main_out = k4.ROOT / "renders" / out_name
    ap = argparse.ArgumentParser(); ap.add_argument("--stills", default=""); a = ap.parse_args()
    stills = [round(float(s) * FPS) for s in a.stills.split(",") if s]
    enc = None if stills else subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-",
         "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", str(k4_main_out)], stdin=subprocess.PIPE)
    layers = None if stills else [k3.Captions(p) for p in k4.LAYERS]
    nxt = 0
    for shot in k4.PLAN["shots"]:
        s0, s1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
        if stills and not any(s0 <= s < s1 for s in stills): continue
        for fi, img, opt in k4.shot_frames(shot):
            if stills:
                if fi in stills:
                    one = []
                    for p in k4.LAYERS:
                        cap = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{fi / FPS:.4f}", "-i", str(p), "-frames:v", "1",
                                              "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True).stdout
                        class One:
                            def __init__(self, b): self.b = b
                            def at(self, _): return np.frombuffer(self.b, np.uint8).reshape(H, W, 4) if len(self.b) == W * H * 4 else None
                        one.append(One(cap))
                    k4.compose_canvas(fi, img, opt, one).save(ROOT / f"review/v5_{fi / FPS:06.2f}.png")
                continue
            while nxt < fi:
                enc.stdin.write(np.asarray(k4.compose_canvas(nxt, np.zeros((WH, WW, 3), np.uint8), {"grain": 0, "hal": 0}, layers)).tobytes()); nxt += 1
            if fi < nxt: continue
            enc.stdin.write(np.asarray(k4.compose_canvas(fi, img, opt, layers)).tobytes()); nxt += 1
            if fi % 90 == 0: print(f"  {fi / FPS:5.1f}s", flush=True)
    if enc:
        enc.stdin.close(); enc.wait(); print("wrote", k4_main_out)


if __name__ == "__main__":
    sys.exit(main())
