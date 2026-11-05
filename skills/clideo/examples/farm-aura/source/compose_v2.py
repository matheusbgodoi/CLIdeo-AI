"""Founder-aura v2 compositor (build in public). Reuses the v1 effect kit (compose.py).

Plan: artifacts/shots_v2.json. Captions: assets/captions_v2.mov (Clideo CaptionTrack, ProRes 4444 alpha).
Usage: python compose_v2.py [--stills 1.0,2.0,...]
"""
import argparse, json, math, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compose as k1   # v1 kit: finish, bw, paper_cut, burn_field, flash_overlay, logo_frame, zoom_crop, Reader, fonts

ROOT = k1.ROOT
PLAN = json.loads((ROOT / "artifacts/shots_v2.json").read_text())
FPS, W, H, WW, WH, WY = k1.FPS, k1.W, k1.H, k1.WW, k1.WH, k1.WY
FILM_END = PLAN["shots"][-1]["t"][1]
k1.FILM_END = FILM_END            # logo fade-out uses these
k1.PLAN = PLAN
LOGO_T0 = PLAN["shots"][-1]["t"][0]
TAKE = [w for w in json.loads((ROOT / "artifacts/words_will_v2.json").read_text()) if not w["w"].startswith("[")]

# ---------------------------------------------------------------- sources

GRADED = []   # (src, file, start_s, end_s)
for m in json.loads((ROOT / "grade/grade_meta.json").read_text()):
    f = next((ROOT / "grade/r3").glob(f"{m['src']}_*.mov"))
    GRADED.append((m["src"], f, m["src_start_s"], m["src_start_s"] + m["frames"] / FPS))
for src, a, b in [("C0108", 7, 109), ("C0122", 225, 273), ("C0107", 1484, 1579), ("C0121", 75, 114), ("C0120", 60, 102), ("C0134", 60, 108)]:
    f = next((ROOT / "grade/r4").glob(f"{src}_*.mov"))
    GRADED.append((src, f, a / FPS, b / FPS))
IDOL = {n: ROOT / f"assets/broll_dl/{n}/{n}.mp4" for n in ["jobs", "jordan", "spacex", "kobe", "apollo", "earth"]}


def resolve(shot, dur):
    s, i = shot["src"], shot["in"]
    if s.startswith("idol:"):
        return IDOL[s[5:]], i, None
    if s.startswith("traj:"):
        p = ROOT / f"assets/trajetoria/sdr/{s[5:]}.mp4"
        return p, i, None
    for src, f, a, b in GRADED:
        if src == s and a - 0.02 <= i and i + dur <= b + 0.05:
            return f, i - a, None
    raise SystemExit(f"no graded range for {s} @ {i} (+{dur:.2f})")


def probe_size(p):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                          "-of", "csv=p=0", str(p)], capture_output=True, text=True).stdout.strip().split(",")
    return int(out[0]), int(out[1])


def to_window(fr, z=1.0, cx=0.5, cy=0.5):
    """Any frame -> 1080x608 window: portrait sources get a centred 16:9 band."""
    h, w = fr.shape[:2]
    if h > w:                                          # portrait: take a 16:9 band around cy
        bh = int(w * 9 / 16)
        y0 = int(np.clip(cy * h - bh / 2, 0, h - bh))
        fr = fr[y0:y0 + bh]
        cy = 0.5
    return k1.zoom_crop(fr, z, cx, cy)


# ---------------------------------------------------------------- looks

def archive(img, sat=0.25, contrast=1.18):
    f = img.astype(np.float32)
    g = (f[..., 0] * 0.2126 + f[..., 1] * 0.7152 + f[..., 2] * 0.0722)[..., None]
    f = g + (f - g) * sat
    f = (f - 128) * contrast + 118
    return np.clip(f, 0, 255).astype(np.uint8)


def traj_look(img):
    """Older memories: a touch faded and warm, lifted blacks — reads as 'before'."""
    f = img.astype(np.float32)
    g = (f[..., 0] * 0.2126 + f[..., 1] * 0.7152 + f[..., 2] * 0.0722)[..., None]
    f = g + (f - g) * 0.78
    f = f * np.array([1.04, 1.0, 0.92]) * 0.9 + 14
    return np.clip(f, 0, 255).astype(np.uint8)


def counter_text(img, t_film):
    """Kinetic 0,01 % built word by word on 'Zero vírgula zero um por cento'."""
    line = next(v for v in PLAN["voice"] if v["line"].startswith("Zero"))
    a = line["src"][0]
    ws = [w for w in TAKE if line["src"][0] - 0.01 <= w["s"] <= line["src"][1]]
    steps = ["0", "0,", "0,0", "0,01", "0,01", "0,01%"]
    shown = None
    for w, s in zip(ws, steps):
        if t_film >= line["at"] + w["s"] - a - 0.03: shown = s
    if shown is None or t_film > line["at"] + (line["src"][1] - a) + 1.9:
        return img
    im = Image.fromarray(img)
    d = ImageDraw.Draw(im)
    f = k1.font(k1.FONT_SANS, 170)
    tw = d.textlength(shown, font=f)
    shadow = Image.new("L", im.size, 0)
    ImageDraw.Draw(shadow).text(((WW - tw) / 2, WH / 2 - 105), shown, font=f, fill=200)
    sh = np.asarray(shadow.filter(__import__("PIL.ImageFilter", fromlist=["GaussianBlur"]).GaussianBlur(18))).astype(np.float32) / 255
    arr = np.asarray(im).astype(np.float32) * (1 - 0.55 * sh[..., None])
    im = Image.fromarray(arr.astype(np.uint8)); d = ImageDraw.Draw(im)
    d.text(((WW - tw) / 2, WH / 2 - 105), shown, font=f, fill=(246, 244, 238))
    return np.asarray(im)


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
            img = k1.burn_field(t, seed=9, intensity=0.5 + 1.0 * env)
            if k >= n - 2: img = img * 0.15 + 255 * 0.85
            yield f0 + k, np.clip(img, 0, 255).astype(np.uint8), {"grain": 9, "hal": 0.0}
        return
    if shot["src"] == "anim_logo":
        for k in range(n):
            yield f0 + k, k1.logo_frame(k / FPS), {"grain": 3, "hal": 0.0, "logo": k / FPS}
        return
    path, st, _ = resolve(shot, n / FPS)
    sw, sh = probe_size(path)
    big = (1296, 729) if sw >= sh else (1080, 1920)
    rd = k1.Reader(path, st, n, big)
    short = n / FPS < 0.35
    for k in range(n):
        t = k / FPS
        fr = rd.read()
        if fr is None:
            break
        if fx == "papercut":
            yield f0 + k, k1.paper_cut(cv2.resize(to_window(fr), (WW, WH)), t), {"grain": 4, "hal": 0.0}
            continue
        z, cx, cy = 1.0, 0.5, 0.5
        if fx in ("pushin", "eye"): z = 1.0 + 0.08 * k1.ease(t / (n / FPS))
        if fx == "climax": z = 1.02 + 0.14 * k1.ease(t / (n / FPS))
        if fx == "shutter" and not short: z = 1.0 + 0.05 * (1 - k1.ease(k / 8))
        if fx == "counter": z = 1.04 + 0.04 * k1.ease(t / (n / FPS))
        if fx == "pitch": z, cx, cy = 2.6, 0.70, 0.50          # tight on the presenter only
        img = to_window(fr, z, cx, cy)
        if fx in ("archive", "counter") or shot["src"].startswith("idol:") and fx == "shutter":
            img = archive(img, 0.15 if shot["src"] in ("idol:jobs", "idol:earth") else 0.35)
        if shot["src"].startswith("traj:"):
            img = traj_look(img)
        if fx == "bw":
            img = k1.bw(img, 1.25, 0.04)
        if fx == "climax":
            tf = t0 + t
            mute = PLAN["music"]["mute"][0]
            if tf >= mute:                                     # the world stops: drains to B&W and dims
                p = k1.ease((tf - mute) / 0.4)
                g = k1.bw(img, 1.3, 0.05)
                img = (img * (1 - p) + g * p * (1 - 0.25 * k1.ease((tf - mute) / 1.6))).astype(np.uint8)
        if fx == "counter":
            img = counter_text(img, t0 + t)
        if fx == "shutter":
            if short:
                if k == 0: img = (img * 0.25).astype(np.uint8)
                elif k == 1: img = np.clip(img.astype(np.float32) * 0.6 + 255 * 0.4, 0, 255).astype(np.uint8)
            elif k < 12:
                img = k1.flash_overlay(img, k, abs(hash(shot["id"])) % 1000)
        if shot["id"] in ("V08", "V48", "V50") and k < 12:   # horns in, climax, drop
            img = k1.flash_overlay(img, k, 77 + k)
        yield f0 + k, img, {"grain": 10 if shot["src"].startswith("traj:") else 6.5,
                            "hal": 0.0 if fx in ("bw", "archive", "counter") else 0.15}
    rd.close()


# ---------------------------------------------------------------- canvas

class CaptionLayer:
    def __init__(self):
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(ROOT / "assets/captions_v2.mov"), "-vf", f"fps={FPS}",
                                   "-f", "rawvideo", "-pix_fmt", "rgba", "-"], stdout=subprocess.PIPE)
        self.i, self.last = -1, None

    def at(self, fi):
        while self.i < fi:
            buf = self.p.stdout.read(W * H * 4)
            if len(buf) < W * H * 4:
                self.last = None; self.i = fi; break
            self.last = np.frombuffer(buf, np.uint8).reshape(H, W, 4); self.i += 1
        return self.last


def end_card(canvas, t):
    """Slogan under the logo (design, not a caption) + the approved closing line."""
    tl = t - LOGO_T0
    if tl < 1.7: return
    d = ImageDraw.Draw(canvas)
    a1 = k1.ease((tl - 1.7) / 0.5) * (1 - k1.ease((t - (FILM_END - 0.45)) / 0.35))
    f = k1.font(k1.FONT_SERIF_I, 46)
    s = "Mais tempo para o que só você faz."
    d.text(((W - d.textlength(s, font=f)) / 2, WY + WH / 2 + 92 + (1 - a1) * 10), s, font=f,
           fill=tuple(int(v * a1) for v in (238, 236, 230)))
    a2 = k1.ease((tl - 2.6) / 0.5) * (1 - k1.ease((t - (FILM_END - 0.45)) / 0.35))
    f2 = k1.font(k1.FONT_SANS, 28)
    s2 = "Comece de graça, sem cartão de crédito."
    d.text(((W - d.textlength(s2, font=f2)) / 2, WY + WH / 2 + 160), s2, font=f2, fill=tuple(int(v * a2) for v in (165, 162, 155)))


def compose_canvas(fi, img, opt, caps):
    t = fi / FPS
    win = k1.finish(img, fi, opt["grain"], opt["hal"])
    canvas = Image.new("RGB", (W, H), (0, 0, 0))
    canvas.paste(Image.fromarray(win), (0, WY))
    if t >= LOGO_T0: end_card(canvas, t)
    c = caps.at(fi) if caps else None
    if c is not None and c[..., 3].any():
        base = np.asarray(canvas).astype(np.float32)
        a = c[..., 3:4].astype(np.float32) / 255
        base = base * (1 - a) + c[..., :3].astype(np.float32) * a
        canvas = Image.fromarray(base.astype(np.uint8))
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", default="")
    a = ap.parse_args()
    stills = [round(float(s) * FPS) for s in a.stills.split(",") if s]
    out = ROOT / "renders/picture_v2.mov"
    enc = None if stills else subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-",
         "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", str(out)], stdin=subprocess.PIPE)
    caps = CaptionLayer()
    nxt = 0
    for shot in PLAN["shots"]:
        s0, s1 = round(shot["t"][0] * FPS), round(shot["t"][1] * FPS)
        if stills and not any(s0 <= s < s1 for s in stills): continue
        for fi, img, opt in shot_frames(shot):
            if stills:
                if fi in stills:
                    cap = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{fi / FPS:.4f}", "-i", str(ROOT / "assets/captions_v2.mov"),
                                          "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True).stdout
                    class One:  # single-frame caption layer for stills
                        def at(self, _): return np.frombuffer(cap, np.uint8).reshape(H, W, 4) if len(cap) == W * H * 4 else None
                    compose_canvas(fi, img, opt, One()).save(ROOT / f"review/v2_{fi / FPS:06.2f}.png")
                continue
            while nxt < fi:                       # holes stay black
                enc.stdin.write(np.asarray(compose_canvas(nxt, np.zeros((WH, WW, 3), np.uint8), {"grain": 0, "hal": 0}, caps)).tobytes()); nxt += 1
            if fi < nxt: continue
            enc.stdin.write(np.asarray(compose_canvas(fi, img, opt, caps)).tobytes()); nxt += 1
            if fi % 90 == 0: print(f"  {fi / FPS:5.1f}s", flush=True)
    if enc:
        enc.stdin.close(); enc.wait(); print("wrote", out)


if __name__ == "__main__":
    sys.exit(main())
