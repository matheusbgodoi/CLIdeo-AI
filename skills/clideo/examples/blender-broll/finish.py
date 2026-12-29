"""Lens glow for a transparent render: python finish.py FRAMES_IN FRAMES_OUT [--strength 0.5] [--threshold 0.5]

A glare node keeps the alpha it was given, so light that spills outside the object is cut off at its edge. Here the glow
is computed on premultiplied linear light, added to the picture and to the alpha, and written back as straight 16-bit PNG,
so the halo of an LED or an arc also lies over the footage behind it. Needs NumPy and OpenCV, both in the CLIdeo venv."""
import sys, os, glob, argparse
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--strength', type=float, default=0.5); p.add_argument('--threshold', type=float, default=0.5); p.add_argument('--jobs', type=int, default=4)
def lin(x): return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
def enc(x): return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - 0.055)
def one(job):
    f, out, strength, thr = job; cv2.setNumThreads(1)
    im = cv2.imread(f, cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535; a = im[..., 3:]; c = lin(im[..., :3]).astype(np.float32) * a
    mx = c.max(2, keepdims=True); sat = 1 - c.min(2, keepdims=True) / np.maximum(mx, 1e-4)               # coloured light glows first, white paint and metal hardly
    hot = c * np.clip((mx - lin(np.float32(thr)) * (1.25 - 0.95 * sat)) / 0.35, 0, 1) * (0.25 + 0.75 * sat)
    hot *= 0.15 + 0.85 * np.clip(1.6 * c[..., :2].max(2, keepdims=True) / np.maximum(c[..., 2:], 1e-4), 0, 1)     # plain red ink is paint, not light (BGR order)
    H, W = a.shape[:2]; glow = np.zeros_like(c); k = W / 1080
    for div, sig, w in ((2, 5, 0.42), (4, 16, 0.30), (8, 46, 0.20), (16, 120, 0.12)):
        s = cv2.resize(hot, (max(1, W // div), max(1, H // div)), interpolation=cv2.INTER_AREA); s = cv2.GaussianBlur(s, (0, 0), sig * k / div); glow += w * cv2.resize(s, (W, H), interpolation=cv2.INTER_LINEAR)
    glow *= strength * 2.2; c = c + glow * (1 - 0.5 * np.clip(c, 0, 1)); a2 = 1 - (1 - a) * (1 - np.clip(glow.max(2, keepdims=True) * 0.9, 0, 1)); a2[a2 < 0.0035] = 0
    rgb = enc(np.clip(c / np.maximum(a2, 1e-5), 0, 1)) * (a2 > 0)
    cv2.imwrite(os.path.join(out, os.path.basename(f)), (np.concatenate([rgb, a2], 2) * 65535 + 0.5).astype(np.uint16))
if __name__ == '__main__':
    o = p.parse_args(); os.makedirs(o.out, exist_ok=True); fs = sorted(glob.glob(os.path.join(o.src, 'f_*.png')))
    with ProcessPoolExecutor(o.jobs) as ex: list(ex.map(one, [(f, o.out, o.strength, o.threshold) for f in fs], chunksize=4))
    print('finished', len(fs), 'frames in', o.out)
