#!/usr/bin/env python3
"""
Synthesize clean, royalty-free sound effects (48 kHz stereo WAV).

  python sfx.py whoosh OUT.wav [--dur 0.45] [--seed 1]
  python sfx.py impact OUT.wav [--dur 0.7]
  python sfx.py pop    OUT.wav

- whoosh: band-passed noise whose centre sweeps up then down, asymmetric
  envelope (peak at ~55%), slight left->right pan. Place it 10-20 ms before a
  visual change so the peak lands on it.
- impact: pitch-dropping sine thump + short noise crack (reveals, flashes).
- pop: short sine blip with a fast decay (badges, small UI entrances).
Peaks are normalised (whoosh -6 dBFS, impact -3 dBFS, pop -9 dBFS); set the
level in the mix plan.
"""
import argparse
import wave

import numpy as np

SR = 48000


def biquad_bandpass(x, centers, q=1.4, block=256):
    y = np.zeros_like(x)
    z1 = z2 = 0.0
    for start in range(0, len(x), block):
        f = float(np.clip(centers[min(start, len(centers) - 1)], 60, SR / 2 - 1000))
        w0 = 2 * np.pi * f / SR
        alpha = np.sin(w0) / (2 * q)
        b0, b1, b2 = alpha, 0.0, -alpha
        a0, a1, a2 = 1 + alpha, -2 * np.cos(w0), 1 - alpha
        b0, b1, b2, a1, a2 = b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0
        for n in range(start, min(start + block, len(x))):
            xn = x[n]
            yn = b0 * xn + z1
            z1 = b1 * xn - a1 * yn + z2
            z2 = b2 * xn - a2 * yn
            y[n] = yn
    return y


def normalize(sig, peak_db):
    peak = np.max(np.abs(sig)) or 1.0
    return sig / peak * (10 ** (peak_db / 20))


def whoosh(dur, rng):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    noise = rng.standard_normal(n)
    centers = 350 + 2600 * np.sin(np.pi * np.clip(t / 0.62, 0, 1)) ** 2 * np.where(t < 0.62, 1, np.exp(-(t - 0.62) * 6))
    band = biquad_bandpass(noise, centers)
    env = np.where(t < 0.55, np.sin(np.pi / 2 * t / 0.55) ** 2, np.exp(-(t - 0.55) * 9))
    mono = band * env
    pan = np.clip(0.25 + 0.5 * t, 0, 1)
    return normalize(np.stack([mono * np.cos(pan * np.pi / 2), mono * np.sin(pan * np.pi / 2)], 1), -6)


def impact(dur, rng):
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = 45 + 85 * np.exp(-t * 18)
    thump = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 6.5)
    crack = biquad_bandpass(rng.standard_normal(n), np.full(n, 1800.0), q=0.7) * np.exp(-t * 35)
    mono = thump + 0.35 * crack
    return normalize(np.stack([mono, mono], 1), -3)


def pop(dur, rng):
    n = int(min(dur, 0.12) * SR)
    t = np.arange(n) / SR
    mono = np.sin(2 * np.pi * (900 + 600 * np.exp(-t * 60)) * t) * np.exp(-t * 45)
    return normalize(np.stack([mono, mono], 1), -9)


def write_wav(path, stereo):
    data = (np.clip(stereo, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("kind", choices=["whoosh", "impact", "pop"])
    ap.add_argument("output")
    ap.add_argument("--dur", type=float, default=None)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    rng = np.random.default_rng(a.seed)
    dur = a.dur or {"whoosh": 0.45, "impact": 0.7, "pop": 0.12}[a.kind]
    write_wav(a.output, {"whoosh": whoosh, "impact": impact, "pop": pop}[a.kind](dur, rng))
    print(a.output)


if __name__ == "__main__":
    main()
