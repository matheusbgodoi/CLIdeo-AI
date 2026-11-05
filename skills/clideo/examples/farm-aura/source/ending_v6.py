"""Ending v6: the Noir Cut flow continues — burst, explosion, the word assembling itself letter by letter (all from
the calibrated Noir render, cobalt recoloured to Keymatic orange) — then each letter morphs, starting exactly where
Noir left it, through cut-paper typefaces while the word grows, and lands on the official wordmark in orange.

  python ending_v6.py            -> renders/ending_v6.mp4 (1080x1920, with the mix's last seconds) + stills
  python ending_v6.py --splice   -> also renders/final_v6.mp4 = approved v5 with only the ending replaced
"""
import argparse, math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as k1
import compose_v3 as k3
import compose_v4 as k4
import compose_v5 as k5

ROOT, FPS, W, H, WW, WH, WY = k1.ROOT, k1.FPS, k1.W, k1.H, k1.WW, k1.WH, k1.WY
ORANGE = np.array([232, 110, 44], np.float32)
SHOT = k4.PLAN["shots"][-1]
T0, T1 = SHOT["t"]
NOIR_IN, NOIR_OUT = 4.2, 7.4          # burst (trimmed) -> explosion at 5.0 -> word assembled by 7.4
STEP, STAGGER, SETTLE = 0.12, 0.045, 0.25
MONT = Path.home() / "Library/Fonts/Montserrat-Black.ttf"
STYLES = k5.STYLES[1:]               # after the Noir face itself: Bebas tile, Chamberi paper, Inter tile

# where Noir leaves "keymatic" (measured on the 1080x608 render at 7.2-7.4 s): x 310-769, baseline ~341
NOIR_X0, NOIR_X1, NOIR_BASE = 310, 769, 341
_f = ImageFont.truetype(str(MONT), 200)
_scale = (NOIR_X1 - NOIR_X0) / _f.getlength("keymatic")
NOIR_SIZE = int(200 * _scale)
_nf = ImageFont.truetype(str(MONT), NOIR_SIZE)
LETTERS = list("keymatic")
_adv = [_nf.getlength(c) for c in LETTERS]
NOIR_CX = [NOIR_X0 + sum(_adv[:i]) + _adv[i] / 2 for i in range(len(LETTERS))]

# official wordmark slots (A and T share one drawn piece)
OFFICIAL = {s["ch"]: s for s in k5.SLOTS}
SLOT_OF = ["K", "E", "Y", "M", "AT", "AT", "I", "C"]
OFF_CX = []
for i, ch in enumerate(SLOT_OF):
    s = OFFICIAL[ch]
    if ch == "AT":                    # split the shared piece's centre into its two letters
        w = s["piece"].shape[1]
        OFF_CX.append(s["cx"] - w / 4 if LETTERS[i] == "a" else s["cx"] + w / 4)
    else:
        OFF_CX.append(s["cx"])
OFF_CY = k5.CY


def orange_piece(p):
    q = p.copy(); q[..., :3] = ORANGE; return q


def noir_glyph(ch, seed):
    """The Noir face itself (Montserrat Black lowercase, white paper), so the hand-off is seamless."""
    m = Image.new("L", (int(NOIR_SIZE * 1.6), int(NOIR_SIZE * 1.6)), 0)
    l, t, r, b = _nf.getbbox(ch)
    pad = 20
    m = Image.new("L", (r - l + pad * 2, b - t + pad * 2), 0)
    ImageDraw.Draw(m).text((pad - l, pad - t), ch, font=_nf, fill=255)
    a = k3._roughen(np.asarray(m).astype(np.float32) / 255, 1.2, seed)
    out = np.zeros(a.shape + (4,), np.float32)
    out[..., :3] = k3.PAPER; out[..., 3] = a * 255
    return out, (t + b) / 2


def morph_frame(tm, base):
    """tm: seconds since the hand-off from Noir."""
    step_id = int(tm * 12)
    done_at = (len(LETTERS) - 1) * STAGGER + len(STYLES) * STEP + SETTLE
    grow = k1.ease(tm / max(0.01, done_at - SETTLE))
    drawn_at = False
    for i, ch in enumerate(LETTERS):
        ts = tm - i * STAGGER
        rng = np.random.default_rng(i * 97 + step_id)
        cx = NOIR_CX[i] + (OFF_CX[i] - NOIR_CX[i]) * grow
        cy_noir = NOIR_BASE - NOIR_SIZE * 0.36
        cy = cy_noir + (OFF_CY - cy_noir) * grow
        if ts < 0:                                           # still the Noir letter, untouched
            g, _ = noir_glyph(ch, i); rot, shadow, settle = 0.0, None, 0.0
            pop = 1.0
        else:
            k = int(ts / STEP); local = ts - k * STEP
            pop = 1 + 0.16 * max(0.0, 1 - local / 0.07)
            if k < len(STYLES):
                font, look = STYLES[k]
                g = k5.styled_glyph(ch.upper(), font, look, i * 11 + k)
                rot = rng.uniform(-7, 7)
                shadow = k5.ORANGE if look == "paper" else k5.INK
                settle = 0.0
            else:                                            # official, in Keymatic orange
                if SLOT_OF[i] == "AT":
                    if drawn_at: continue
                    drawn_at = True
                    cx = OFFICIAL["AT"]["cx"] * grow + (1 - grow) * (NOIR_CX[4] + NOIR_CX[5]) / 2
                g = orange_piece(OFFICIAL[SLOT_OF[i]]["piece"])
                after = ts - len(STYLES) * STEP
                settle = k1.ease(after / SETTLE)
                rot = rng.uniform(-3, 3) * (1 - settle)
                shadow = k3.INK
                pop = 1 + 0.10 * max(0.0, 1 - after / 0.08)
        if pop != 1: g = cv2.resize(g, None, fx=pop, fy=pop, interpolation=cv2.INTER_LINEAR)
        gr = k3.rotate_rgba(g, rot)
        x, y = int(cx - gr.shape[1] / 2), int(cy - gr.shape[0] / 2)
        if shadow is not None:
            off = int(k5.CAP_H * 0.07)
            k3.paste_rgba(base, k3.rotate_rgba(k5.shadow_of(g, shadow), rot), x + off, y + off, 0.85 * (1 - settle))
        k3.paste_rgba(base, gr, x, y)
    return base, done_at


def ending_frames(shot):
    f0, f1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
    n_noir = round((NOIR_OUT - NOIR_IN) * FPS)
    rd = k1.Reader(k4.NOIR, NOIR_IN, n_noir, (WW, WH))
    for k in range(f1 - f0):
        if k < n_noir:
            fr = rd.read()
            img = k4.orange_noir(fr) if fr is not None else np.zeros((WH, WW, 3), np.uint8)
        else:
            tm = (k - n_noir) / FPS
            base = k5.paper_bg(f0 + k)
            base, done_at = morph_frame(tm, base)
            img = np.clip(base, 0, 255).astype(np.uint8)
            if tm >= done_at: img = k5.wordmark_glow(img, tm - done_at)
        yield f0 + k, img, {"grain": 3, "hal": 0.0}
    rd.close()


def end_card(canvas, t):
    morph_t0 = T0 + (NOIR_OUT - NOIR_IN)
    start = morph_t0 + (len(LETTERS) - 1) * STAGGER + len(STYLES) * STEP + SETTLE + 0.15
    if t < start: return
    a = k1.ease((t - start) / 0.5) * (1 - k1.ease((t - (T1 - 0.3)) / 0.3))
    d = ImageDraw.Draw(canvas)
    f = ImageFont.truetype(str(k5.FONTS_DIR / "Inter-Medium.ttf"), 38)
    s = "Mais tempo para o que só você faz."
    d.text(((W - d.textlength(s, font=f)) / 2, WY + OFF_CY + k5.CAP_H / 2 + 46 + (1 - a) * 8), s, font=f,
           fill=tuple(int(v * a) for v in (228, 226, 220)))


k4.ending_frames = ending_frames
k4.end_card = end_card


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--splice", action="store_true"); ap.add_argument("--stills", default="")
    a = ap.parse_args()
    out = ROOT / "renders/ending_v6_picture.mov"
    stills = [float(s) for s in a.stills.split(",") if s]
    enc = None if stills else subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-",
         "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", str(out)], stdin=subprocess.PIPE)
    layers = None if stills else [k3.Captions(p) for p in k4.LAYERS]
    f0 = round(T0 * FPS)
    if layers:                                                 # caption layers must be read up to the ending
        for L in layers: L.at(f0 - 1)
    for fi, img, opt in ending_frames(SHOT):
        if stills:
            if any(abs(fi / FPS - s) < 0.5 / FPS for s in stills):
                k4.compose_canvas(fi, img, opt, []).save(ROOT / f"review/v6_{fi / FPS:06.2f}.png")
            continue
        enc.stdin.write(np.asarray(k4.compose_canvas(fi, img, opt, layers)).tobytes())
    if enc:
        enc.stdin.close(); enc.wait()
        clip = ROOT / "renders/ending_v6.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-ss", f"{T0:.4f}", "-t", f"{T1 - T0:.4f}",
                        "-i", str(ROOT / "renders/final_v5.mp4"), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "16",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-shortest", str(clip)], check=True)
        print("wrote", clip)
        if a.splice:                                           # approved v5 with only the ending swapped
            full = ROOT / "renders/final_v6.mp4"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(ROOT / "renders/final_v5.mp4"), "-i", str(out),
                            "-filter_complex", f"[0:v]trim=end={T0:.4f},setpts=PTS-STARTPTS[a];[1:v]format=yuv420p,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[v]",
                            "-map", "[v]", "-map", "0:a", "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p",
                            "-c:a", "copy", "-movflags", "+faststart", str(full)], check=True)
            print("wrote", full)


if __name__ == "__main__":
    sys.exit(main())
