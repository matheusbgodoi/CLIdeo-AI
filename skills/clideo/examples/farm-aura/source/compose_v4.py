"""Founder-aura v4 compositor (from v3).

- A67 shots come from grade/v4/<id>.mp4 (fixed LUTs: LC-709 for the raw opening, FilmGreens elsewhere) — no flicker.
- Raw opening (Rec709, no look) with a Snapchat-style roast caption; B&W burst; blackout; then 0,01 %.
- iPhone clips are matched to the a6700 look they sit next to (Reinhard transfer in Lab).
- Ending: the Noir Cut "keymatic" title with its cobalt recoloured orange, bursting into the official logo + slogan.
Usage: python compose_v4.py [--stills 1.0,2.0,...]
"""
import argparse, json, math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as k1
import compose_v2 as k2
import compose_v3 as k3

ROOT = k1.ROOT
PLAN = json.loads((ROOT / "artifacts/shots_v4.json").read_text())
FPS, W, H, WW, WH, WY = k1.FPS, k1.W, k1.H, k1.WW, k1.WH, k1.WY
FILM_END = PLAN["shots"][-1]["t"][1]
LOGO_T0 = PLAN["shots"][-1]["t"][0]
k1.FILM_END, k1.PLAN = FILM_END, PLAN
k3.PLAN, k3.STOP, k3.FILM_END, k3.LOGO_T0 = PLAN, PLAN["stop"], FILM_END, LOGO_T0
STOP = PLAN["stop"]
SNAP = PLAN["snap"]
NOIR = ROOT / "assets/noir/keymatic_1920.mp4"
NOIR_IN, NOIR_OUT = 3.6, 7.45          # burst -> explosion -> letters; then the official logo takes over
LOGO_AT = LOGO_T0 + (NOIR_OUT - NOIR_IN)


# ---------------------------------------------------------------- iPhone -> a6700 colour match

def lab_stats(img):
    lab = cv2.cvtColor(img, cv2.COLOR_RGB2LAB).astype(np.float32)
    return lab.reshape(-1, 3).mean(0), lab.reshape(-1, 3).std(0) + 1e-3


def first_frame(path, t, size=(480, 270)):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(path), "-frames:v", "1",
                          "-vf", f"scale={size[0]}:{size[1]}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(size[1], size[0], 3)


REF = {"raw": lab_stats(first_frame(ROOT / "grade/v4/X03.mp4", 0.6)),          # a6700, plain Rec709
       "graded": lab_stats(first_frame(ROOT / "grade/v4/X29.mp4", 0.6))}       # a6700, FilmGreens


def match(img, src_stats, ref, amount=0.85):
    lab = cv2.cvtColor(img, cv2.COLOR_RGB2LAB).astype(np.float32)
    (ms, ss), (mr, sr) = src_stats, ref
    out = (lab - ms) * (sr / ss) + mr
    out = lab + (out - lab) * amount
    return cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB)


# ---------------------------------------------------------------- Snapchat caption

SNAP_FONT = "/System/Library/Fonts/HelveticaNeue.ttc"
EMOJI_FONT = "/System/Library/Fonts/Apple Color Emoji.ttc"


def snap_caption(canvas, t):
    t0, t1 = SNAP["t"]
    if not (t0 <= t <= t1): return
    text = SNAP["text"]
    emoji = text[-1] if ord(text[-1]) > 0x2FFF else ""
    words = text[:-1].rstrip() if emoji else text
    fsz = 40
    f = ImageFont.truetype(SNAP_FONT, fsz, index=0)
    bar_h = 76
    y = WY + int(WH * 0.64)
    over = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    d.rectangle((0, y, W, y + bar_h), fill=(0, 0, 0, 140))           # Snapchat's translucent full-width bar
    em = None
    if emoji:
        ef = ImageFont.truetype(EMOJI_FONT, 160)
        tile = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
        ImageDraw.Draw(tile).text((10, 10), emoji, font=ef, embedded_color=True)
        em = tile.crop(tile.getbbox()).resize((46, 46), Image.LANCZOS)
    tw = d.textlength(words, font=f) + ((10 + 46) if em else 0)
    x = (W - tw) / 2
    d.text((x, y + (bar_h - fsz) / 2 - 3), words, font=f, fill=(255, 255, 255, 255))
    if em: over.alpha_composite(em, (int(x + d.textlength(words, font=f) + 10), int(y + (bar_h - 46) / 2)))
    canvas.paste(Image.alpha_composite(canvas.convert("RGBA"), over).convert("RGB"))


# ---------------------------------------------------------------- ending: Noir Cut in orange -> official logo

def orange_noir(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV)
    h, s, v = cv2.split(hsv)
    blue = ((h >= 100) & (h <= 145) & (s > 70)).astype(np.float32)
    blue = cv2.GaussianBlur(blue, (0, 0), 0.8)[..., None]
    h2 = np.where(blue[..., 0] > 0.5, 12, h).astype(np.uint8)        # cobalt #342DDF -> Keymatic orange #E86E2C
    v2 = np.clip(v.astype(np.float32) * (1 + 0.25 * blue[..., 0]), 0, 255).astype(np.uint8)
    rec = cv2.cvtColor(cv2.merge([h2, s, v2]), cv2.COLOR_HSV2RGB).astype(np.float32)
    return (img * (1 - blue) + rec * blue).astype(np.uint8)


def ending_frames(shot):
    f0, f1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
    n_noir = round((NOIR_OUT - NOIR_IN) * FPS)
    rd = k1.Reader(NOIR, NOIR_IN, n_noir, (WW, WH))
    for k in range(f1 - f0):
        t = k / FPS
        if k < n_noir:
            fr = rd.read()
            img = orange_noir(fr) if fr is not None else np.zeros((WH, WW, 3), np.uint8)
            if k >= n_noir - 4:                                     # letters flare out into the logo
                a = (k - (n_noir - 4)) / 4
                img = np.clip(img.astype(np.float32) * (1 - a) + 255 * a * 0.9, 0, 255).astype(np.uint8)
        else:
            img = k1.logo_frame(3.0 + (k - n_noir) / FPS)          # settled lockup with its TV glow
            if k - n_noir < 6:
                a = 1 - (k - n_noir) / 6
                img = np.clip(img.astype(np.float32) + 255 * a * 0.7, 0, 255).astype(np.uint8)
        yield f0 + k, img, {"grain": 4, "hal": 0.0}
    rd.close()


def end_card(canvas, t):
    tl = t - LOGO_AT
    if tl < 0.35: return
    d = ImageDraw.Draw(canvas)
    out = 1 - k1.ease((t - (FILM_END - 0.45)) / 0.35)
    a1 = k1.ease((tl - 0.35) / 0.45) * out
    f = ImageFont.truetype(k3.INTER_SB, 44)
    s = "Mais tempo para o que só você faz."
    d.text(((W - d.textlength(s, font=f)) / 2, WY + WH / 2 + 96 + (1 - a1) * 10), s, font=f, fill=tuple(int(v * a1) for v in (240, 238, 232)))
    a2 = k1.ease((tl - 1.0) / 0.45) * out
    f2 = ImageFont.truetype(k3.INTER_R, 29)
    s2 = "Comece de graça, sem cartão de crédito."
    d.text(((W - d.textlength(s2, font=f2)) / 2, WY + WH / 2 + 162), s2, font=f2, fill=tuple(int(v * a2) for v in (160, 158, 152)))


# ---------------------------------------------------------------- shots

def source(shot):
    if shot["src"].startswith("C0"):
        return ROOT / f"grade/v4/{shot['id']}.mp4", 0.0
    p, st, _ = k2.resolve(shot, shot["t"][1] - shot["t"][0])
    return p, st


def shot_frames(shot):
    t0, t1 = shot["t"]
    f0, f1 = round(t0 * FPS), round(t1 * FPS)
    n, fx = f1 - f0, shot["fx"]
    if shot["src"] == "anim_logo":
        yield from ending_frames(shot); return
    if shot["src"] == "black":
        for k in range(n):
            if fx == "blackout":
                img = np.zeros((WH, WW, 3), np.uint8)
            else:
                env = math.sin(math.pi * min(1, (k / FPS) / (n / FPS))) ** 0.7
                img = k1.burn_field(k / FPS, seed=9, intensity=0.45 + 0.9 * env)
                if k >= n - 2: img = img * 0.15 + 255 * 0.85
                img = np.clip(img, 0, 255).astype(np.uint8)
            yield f0 + k, img, {"grain": 0 if fx == "blackout" else 9, "hal": 0.0}
        return
    path, st = source(shot)
    sw, sh = k2.probe_size(path)
    rd = k1.Reader(path, st, n, (1296, 729) if sw >= sh else (1080, 1920))
    is_phone = shot["src"].startswith("traj:")
    stats = None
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
        if is_phone:                                                # same colour as the a6700 shots around it
            if stats is None: stats = lab_stats(cv2.resize(img, (480, 270)))
            img = match(img, stats, REF["raw" if fx in ("raw", "bwflash") else "graded"])
        if shot["src"].startswith("idol:") and fx in ("archive", "counter", "shutter"):
            img = k2.archive(img, 0.15 if shot["src"] in ("idol:jobs", "idol:earth") else 0.35)
        if fx in ("bw", "years", "bwflash"):
            img = k1.bw(img, 1.35 if fx == "bwflash" else 1.25, 0.05)
            if fx == "years": img = (img * 0.8).astype(np.uint8)
        if fx == "climax" and tf >= STOP:
            p = k1.ease((tf - STOP) / 0.4)
            g = k1.bw(img, 1.3, 0.05)
            img = (img * (1 - p) + g * p * (1 - 0.25 * k1.ease((tf - STOP) / 0.7))).astype(np.uint8)
        if fx == "counter":
            img = k3.counter(img, tf)
        if fx in ("shutter", "bwflash") and short:
            if k == 0: img = (img * 0.3).astype(np.uint8)
            elif k == 1: img = np.clip(img.astype(np.float32) * 0.65 + 255 * 0.35, 0, 255).astype(np.uint8)
        if fx == "drop" and k < 12:
            img = k1.flash_overlay(img, k, 77)
        raw = fx in ("raw", "bwflash")
        yield f0 + k, img, {"grain": 3 if raw else (10 if is_phone else 6.5),
                            "hal": 0.0 if raw or fx in ("bw", "archive", "counter", "years") else 0.15, "raw": raw}
    rd.close()


def compose_canvas(fi, img, opt, layers):
    t = fi / FPS
    win = img if opt.get("raw") else k1.finish(img, fi, opt["grain"], opt["hal"])
    if opt.get("raw") and opt["grain"]:
        win = np.clip(img.astype(np.float32) + k1.GRAIN[fi % len(k1.GRAIN)][..., None] * opt["grain"], 0, 255).astype(np.uint8)
    canvas = Image.new("RGB", (W, H), (0, 0, 0))
    canvas.paste(Image.fromarray(win), (0, WY))
    snap_caption(canvas, t)
    if t >= LOGO_AT: end_card(canvas, t)
    for layer in layers or []:
        c = layer.at(fi)
        if c is not None and c[..., 3].any():
            base = np.asarray(canvas).astype(np.float32)
            a = c[..., 3:4].astype(np.float32) / 255
            canvas = Image.fromarray((base * (1 - a) + c[..., :3].astype(np.float32) * a).astype(np.uint8))
    return canvas


LAYERS = [ROOT / "assets/captions_v3.mov", ROOT / "assets/titles_v4.mov"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", default="")
    a = ap.parse_args()
    stills = [round(float(s) * FPS) for s in a.stills.split(",") if s]
    out = ROOT / "renders/picture_v4.mov"
    enc = None if stills else subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-",
         "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", str(out)], stdin=subprocess.PIPE)
    layers = None if stills else [k3.Captions(p) for p in LAYERS]
    nxt = 0
    for shot in PLAN["shots"]:
        s0, s1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
        if stills and not any(s0 <= s < s1 for s in stills): continue
        for fi, img, opt in shot_frames(shot):
            if stills:
                if fi in stills:
                    one = []
                    for src in LAYERS:
                        cap = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{fi / FPS:.4f}", "-i", str(src), "-frames:v", "1",
                                              "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True).stdout
                        class One:
                            def __init__(self, b): self.b = b
                            def at(self, _): return np.frombuffer(self.b, np.uint8).reshape(H, W, 4) if len(self.b) == W * H * 4 else None
                        one.append(One(cap))
                    compose_canvas(fi, img, opt, one).save(ROOT / f"review/v4_{fi / FPS:06.2f}.png")
                continue
            while nxt < fi:
                enc.stdin.write(np.asarray(compose_canvas(nxt, np.zeros((WH, WW, 3), np.uint8), {"grain": 0, "hal": 0}, layers)).tobytes()); nxt += 1
            if fi < nxt: continue
            enc.stdin.write(np.asarray(compose_canvas(fi, img, opt, layers)).tobytes()); nxt += 1
            if fi % 90 == 0: print(f"  {fi / FPS:5.1f}s", flush=True)
    if enc:
        enc.stdin.close(); enc.wait(); print("wrote", out)


if __name__ == "__main__":
    sys.exit(main())
