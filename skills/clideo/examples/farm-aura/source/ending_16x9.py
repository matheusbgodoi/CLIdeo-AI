"""Keymatic logo sting, 16:9 (1920x1080), standalone for his own videos.

Noir Cut "keymatic" title (calibrated render, cobalt -> Keymatic orange): burst, explosion, the word assembling.
Then, with the word LOCKED in Noir's own box (x 550-1369, letters centred on y 550 — no growth, no movement),
each letter, left to right, swaps in place through cut-paper typefaces and lands on the official wordmark letter in
orange; the slogan fades in underneath and holds.
Outputs: renders/keymatic_sting_16x9.mp4 (with the Noir sound) and renders/keymatic_sting_16x9_mudo.mp4.
"""
import math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as k1
import compose_v3 as k3
import compose_v4 as k4
import compose_v5 as k5

ROOT = k1.ROOT
FPS = 30000 / 1001
W, H = 1920, 1080
NOIR = ROOT / "assets/noir/keymatic_1920.mp4"
NOIR_IN, NOIR_OUT = 4.2, 7.4
DUR = 7.2
STEP, STAGGER = 0.12, 0.05
ORANGE = np.array([232, 110, 44], np.float32)
FONTS = Path.home() / "Library/Fonts"

# the locked box (measured on the Noir frame at 7.4 s)
BOX_X0, BOX_X1, CY = 550, 1369, 550
LAT = np.asarray(Image.open(ROOT / "assets/logo/lateral_branco.png").convert("RGBA"))
RUNS = k5.RUNS
WM_X0, WM_X1 = RUNS[0][0], RUNS[-1][1]
SCALE = (BOX_X1 - BOX_X0) / (WM_X1 - WM_X0)
TOP, BOT = k5.TOP, k5.BOT
CAP_H = (BOT - TOP) * SCALE
k5.CAP_H = CAP_H                                     # typeface glyphs sized to the wordmark's cap height
PIECES = []
for (a, b), ch in zip(RUNS, k5.CHARS):
    p = Image.fromarray(LAT[TOP:BOT, a:b]).resize((max(1, round((b - a) * SCALE)), max(1, round(CAP_H))), Image.LANCZOS)
    arr = np.asarray(p).astype(np.float32); arr[..., :3] = ORANGE
    PIECES.append({"ch": ch, "x0": BOX_X0 + (a - WM_X0) * SCALE, "x1": BOX_X0 + (b - WM_X0) * SCALE, "img": arr})

# Noir's own letter columns ("keymatic" in Montserrat Black fitted to the box) — erased one by one as each morphs
_f = ImageFont.truetype(str(FONTS / "Montserrat-Black.ttf"), 200)
_s = (BOX_X1 - BOX_X0) / _f.getlength("keymatic")
_adv = [_f.getlength(c) * _s for c in "keymatic"]
NOIR_COLS = [(BOX_X0 + sum(_adv[:i]), BOX_X0 + sum(_adv[:i + 1])) for i in range(8)]
SLOT = [0, 1, 2, 3, 4, 4, 5, 6]                     # noir letter -> wordmark piece (a and t share "AT")


def bg(fi):
    rng = np.random.default_rng(fi // 3)
    g = cv2.resize(rng.normal(0, 1, (H // 3, W // 3)).astype(np.float32), (W, H))
    return np.clip(np.full((H, W, 3), k3.INK, np.float32) + g[..., None] * 3.5, 0, 255)


def tv(img, t, amount=1.0):
    """TV look over the whole sting: bloom, scanlines, slight RGB split, flicker. `amount` 0..1."""
    if amount <= 0: return img
    f = img.astype(np.float32)
    hot = np.clip(f - 120, 0, None) * 1.3
    fx = f + cv2.GaussianBlur(hot, (0, 0), 16) * 0.32 + cv2.GaussianBlur(f, (0, 0), 60) * 0.16
    fx[..., 0] = np.roll(fx[..., 0], 2, 1); fx[..., 2] = np.roll(fx[..., 2], -2, 1)
    yy = np.arange(H)[:, None, None]
    fx *= np.where((yy % 3) == 0, 0.88, 1.0)
    fx *= 1 + 0.02 * math.sin(t * 61) * math.sin(t * 17)
    return np.clip(f + (fx - f) * amount, 0, 255).astype(np.uint8)


def clean_plate(frozen):
    """Noir's own background with its letters inpainted away, so erased letters leave no box behind."""
    f8 = np.clip(frozen, 0, 255).astype(np.uint8)
    gray = cv2.cvtColor(f8, cv2.COLOR_RGB2GRAY)
    mask = np.zeros_like(gray)
    band = gray[360:720, BOX_X0 - 60:BOX_X1 + 60] > 45
    mask[360:720, BOX_X0 - 60:BOX_X1 + 60] = band.astype(np.uint8) * 255
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    return cv2.inpaint(f8, mask, 7, cv2.INPAINT_TELEA).astype(np.float32)


PLATE = {}


def morph(tm, frozen, fi):
    """tm: seconds since the hand-off. frozen: last Noir frame (float). Box and size never change."""
    if "p" not in PLATE: PLATE["p"] = clean_plate(frozen)
    rng = np.random.default_rng(fi // 3)                 # keep the paper grain alive after the hand-off
    grain = cv2.resize(rng.normal(0, 1, (H // 3, W // 3)).astype(np.float32), (W, H))[..., None] * 3.0
    base = PLATE["p"] + grain
    rng_step = int(tm * 12)
    started = [tm - i * STAGGER >= 0 for i in range(8)]
    for i, (x0, x1) in enumerate(NOIR_COLS):            # Noir's letters stay, untouched, until their turn
        if not started[i]:
            xa, xb = int(x0) - 6, int(x1) + 6
            base[360:720, xa:xb] = frozen[360:720, xa:xb] + grain[360:720, xa:xb]
    settled_all = True
    drawn = set()
    for i in range(8):
        ts = tm - i * STAGGER
        if ts < 0: settled_all = False; continue
        k = int(ts / STEP); local = ts - k * STEP
        rng = np.random.default_rng(i * 53 + rng_step)
        piece = PIECES[SLOT[i]]
        if k < 3:                                        # three cut-paper faces, same size, same place
            font, look = k5.STYLES[k + 1]
            g = k5.styled_glyph("keymatic"[i].upper(), font, look, i * 7 + k)
            cx = (NOIR_COLS[i][0] + NOIR_COLS[i][1]) / 2
            rot = rng.uniform(-6, 6)
            sh = k5.ORANGE if look == "paper" else k3.INK
            pop = 1 + 0.12 * max(0.0, 1 - local / 0.07)
            settle = 0.0
            settled_all = False
        else:
            if SLOT[i] in drawn: continue
            drawn.add(SLOT[i])
            g = piece["img"]
            cx = (piece["x0"] + piece["x1"]) / 2
            after = ts - 3 * STEP
            settle = k1.ease(after / 0.22)
            if settle < 1: settled_all = False
            rot = rng.uniform(-3, 3) * (1 - settle)
            sh = k3.INK
            pop = 1 + 0.08 * max(0.0, 1 - after / 0.08)
        if pop != 1: g = cv2.resize(g, None, fx=pop, fy=pop, interpolation=cv2.INTER_LINEAR)
        gr = k3.rotate_rgba(g, rot)
        x, y = int(cx - gr.shape[1] / 2), int(CY - gr.shape[0] / 2)
        off = int(CAP_H * 0.07)
        k3.paste_rgba(base, k3.rotate_rgba(k5.shadow_of(g, sh), rot), x + off, y + off, 0.85 * (1 - settle))
        k3.paste_rgba(base, gr, x, y)
    return base, settled_all


PHI = (1 + 5 ** 0.5) / 2
SLOGAN_TEXT = "Mais tempo para o que só você faz."
SLOGAN_TRACK = 0.02                  # +2 % tracking: small type under a logo breathes


def _slogan_layout():
    """Golden-ratio lockup measured on INK, not font boxes: slogan ink width = wordmark width / phi, gap between the
    wordmark's ink bottom and the slogan's cap top = wordmark cap height / phi^2, centred on the wordmark's ink axis."""
    wm_w = BOX_X1 - BOX_X0
    target_w = wm_w / PHI * (506.2 / 501.0)      # measured on the render: small type's visible ink runs ~5 px narrower than its font bbox
    path = str(FONTS / "Inter-Medium.ttf")
    def ink_width(size):
        f = ImageFont.truetype(path, size)
        adv = [f.getlength(c) for c in SLOGAN_TEXT]
        track = size * SLOGAN_TRACK
        l0 = f.getbbox(SLOGAN_TEXT[0])[0]; r1 = f.getbbox(SLOGAN_TEXT[-1])[2]
        return sum(adv[:-1]) + track * (len(SLOGAN_TEXT) - 1) - l0 + r1, f, adv, track
    lo, hi = 8.0, 120.0
    for _ in range(40):                # size so the ink width hits the target
        mid = (lo + hi) / 2
        if ink_width(mid)[0] > target_w: hi = mid
        else: lo = mid
    size = (lo + hi) / 2                 # fractional size: the ink width lands on width / phi exactly
    w, f, adv, track = ink_width(size)
    cap_top = f.getbbox("M")[1]
    # wordmark INK bounds (the drawn pieces carry a little transparent margin)
    tops, bots = [], []
    for p in PIECES:
        rows = np.nonzero(p["img"][..., 3].max(1) > 127)[0]
        y0 = CY - p["img"].shape[0] / 2
        tops.append(y0 + rows[0]); bots.append(y0 + rows[-1] + 1)
    ink_top, wm_bottom = min(tops), max(bots)
    gap = (wm_bottom - ink_top) / PHI ** 2 + 1.6       # + measured optical offset of the small type's cap top
    x_ink_left = (BOX_X0 + BOX_X1) / 2 - w / 2
    return {"font": f, "adv": adv, "track": track, "x0": x_ink_left - f.getbbox(SLOGAN_TEXT[0])[0],
            "y": wm_bottom + gap - cap_top, "size": size, "ink_w": w, "gap": gap}


SLOGAN_LAYOUT = _slogan_layout()


def slogan(img, a):
    if a <= 0: return img
    L = SLOGAN_LAYOUT
    im = Image.fromarray(img); d = ImageDraw.Draw(im)
    x, y = L["x0"], L["y"] + (1 - a) * 6
    col = tuple(int(v * a) for v in (226, 224, 218))
    for c, adv in zip(SLOGAN_TEXT, L["adv"]):
        d.text((x, y), c, font=L["font"], fill=col)
        x += adv + L["track"]
    return np.asarray(im)


def solid_frame():
    """The resting state: one flat background colour (Noir's own, no grain) and the clean orange wordmark."""
    plate = PLATE["p"]
    col = np.median(plate.reshape(-1, 3), 0)
    out = np.empty((H, W, 3), np.float32); out[:] = col
    for p in PIECES:
        x = int((p["x0"] + p["x1"]) / 2 - p["img"].shape[1] / 2); y = int(CY - p["img"].shape[0] / 2)
        k3.paste_rgba(out, p["img"], x, y)
    return out


SLOGAN_LEAD = 0.15        # slogan starts this long after the wordmark settles
SOLID_FADE = 0.6          # noise + TV dissolve into the solid frame over this, as the slogan arrives


def main():
    out_mute = ROOT / "renders/keymatic_sting_16x9_mudo.mp4"
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001",
                            "-i", "-", "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                            str(out_mute)], stdin=subprocess.PIPE)
    n_noir = round((NOIR_OUT - NOIR_IN) * FPS)
    rd = k1.Reader(NOIR, NOIR_IN, n_noir, (W, H))
    frozen, settle_t = None, None
    for fi in range(round(DUR * FPS)):
        t = fi / FPS
        if fi < n_noir:
            fr = rd.read()
            img = k4.orange_noir(fr)
            frozen = img.astype(np.float32)
        else:
            tm = t - n_noir / FPS
            base, done = morph(tm, frozen, fi)
            img = np.clip(base, 0, 255).astype(np.uint8)
            if done and settle_t is None: settle_t = t
        # TV look and paper noise on every frame until the slogan arrives; then both dissolve into a solid frame
        c = 0.0 if settle_t is None else k1.ease((t - (settle_t + SLOGAN_LEAD)) / SOLID_FADE)
        img = tv(img, t, 1 - c)
        if c > 0:
            if "solid" not in PLATE: PLATE["solid"] = solid_frame()
            img = np.clip(img.astype(np.float32) * (1 - c) + PLATE["solid"] * c, 0, 255).astype(np.uint8)
        if settle_t is not None:
            img = slogan(img, k1.ease((t - settle_t - SLOGAN_LEAD) / 0.5))   # stays to the very last frame
            PLATE["slogan_at"] = settle_t + SLOGAN_LEAD
        enc.stdin.write(img.tobytes())
        if fi in (0, n_noir - 1, n_noir + 4, n_noir + 12, n_noir + 22, n_noir + 40, round(DUR * FPS) - 20):
            Image.fromarray(img).save(ROOT / f"review/sting_{t:05.2f}.png")
    rd.close(); enc.stdin.close(); enc.wait()
    # sound: the Noir title's own synthesized track, from the same in-point
    snd_dir = ROOT / "assets/noir/sound"
    if not (snd_dir / "noir-full.wav").exists():
        subprocess.run(["node", str(Path.home() / ".agents/skills/clideo/scripts/clideo.mjs"), "noir-cut", "sound", "--scene", "title",
                        "--out", str(snd_dir)], check=True, capture_output=True)
    out = ROOT / "renders/keymatic_sting_16x9.mp4"
    # a soft, low whoosh for the slogan: its peak (0.78 s into the file) lands mid-way through the slogan's fade-in
    whoosh_at = max(0.0, PLATE["slogan_at"] + 0.25 - 0.78)
    sfx = ROOT / "assets/sfx/swoop.wav"
    graph = (f"[1:a]afade=t=out:st={DUR - 0.8}:d=0.8[n];"
             f"[2:a]lowpass=f=5000,highpass=f=90,volume=-19dB,afade=t=in:d=0.15,adelay={int(whoosh_at * 1000)}|{int(whoosh_at * 1000)}[w];"
             f"[n][w]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5,alimiter=limit=0.84:level=false[a]")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out_mute), "-ss", f"{NOIR_IN}", "-t", f"{DUR}", "-i", str(snd_dir / "noir-full.wav"),
                    "-i", str(sfx), "-filter_complex", graph, "-map", "0:v", "-map", "[a]", "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "256k", "-shortest", str(out)], check=True)
    print(f"slogan at {PLATE['slogan_at']:.2f}s, whoosh starts {whoosh_at:.2f}s")
    print("wrote", out, "and", out_mute)


if __name__ == "__main__":
    sys.exit(main())
