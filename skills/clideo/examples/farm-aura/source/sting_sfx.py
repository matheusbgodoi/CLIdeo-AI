"""Sound design for the 16:9 Keymatic sting, engineered against the measured picture events.

Base: one Sonilo video-to-sfx pass (segmented action map, assets/sonilo/sting_segments.json) — kept where it lands on
the picture (build, explosion at 1.03 s, Noir letter pops 1.6-3.2 s). Re-engineered where it does not:
- morph (3.20-3.91 s): Sonilo's own paper snaps, re-cut and placed on every typeface swap (8 letters x 3) plus a tiny
  tuned tick on each official letter, rising, so the word "locks in";
- settle: Sonilo's stamp moved from 3.98 s to the measured settle (4.14 s);
- post-flash static (1.48-1.66 s) ducked 20 dB; no CRT/hiss bed (heard as noise);
- the slogan's sound identity: a clean notification pop + two-note glass ping, in the letter snaps' loudness family;
  clean silence after; linear gain to -16 LUFS + peak limiter.
Writes assets/sonilo/sting_sfx_engineered.wav and muxes renders/keymatic_sting_16x9.mp4.
"""
import subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SR = 48000
DUR = 7.2
N = int(DUR * SR)
FPS = 30000 / 1001
HANDOFF = 96 / FPS                 # Noir frames used before the morph (ending_16x9: NOIR_IN 4.2 -> NOIR_OUT 7.4)
STAGGER, STEP = 0.05, 0.12
SETTLE = 4.14                       # measured: last letter settled
SLOGAN = 4.29                       # slogan + solid dissolve start (render log)
SOLID_FADE = 0.6


def load(p, start=0.0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{start}", "-i", str(p)] + (["-t", f"{dur}"] if dur else []) + \
          ["-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()


def place(track, clip, at, gain_db=0.0):
    i = int(round(at * SR)); j = min(len(track), i + len(clip))
    if j > i >= 0: track[i:j] += clip[: j - i] * 10 ** (gain_db / 20)


def fade(x, a=0.003, b=0.02):
    x = x.copy(); na, nb = int(a * SR), int(b * SR)
    if na: x[:na] *= np.linspace(0, 1, na)[:, None]
    if nb: x[-nb:] *= np.linspace(1, 0, nb)[:, None]
    return x


def resample(x, rate):
    n = int(len(x) / rate); idx = np.linspace(0, len(x) - 1, n)
    return np.stack([np.interp(idx, np.arange(len(x)), x[:, c]) for c in range(2)], 1).astype(np.float32)


def onset_grain(src, t, length=0.13):
    """A snap from Sonilo's own letter-pop section, cut from 10 ms before its onset."""
    return fade(src[int((t - 0.01) * SR): int((t - 0.01 + length) * SR)], 0.002, 0.04)


def tick(freq, length=0.07):
    t = np.arange(int(length * SR)) / SR
    x = (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)) * np.exp(-t * 55)
    x[: int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return np.stack([x, x], 1).astype(np.float32) * 0.5


def glass_ping(freq, delay, length=0.55):
    """A clean glassy note: sine + soft inharmonic partial, instant attack, exponential decay. Stereo, no noise."""
    t = np.arange(int((delay + length) * SR)) / SR
    tt = np.clip(t - delay, 0, None)
    x = (np.sin(2 * np.pi * freq * tt) + 0.22 * np.sin(2 * np.pi * freq * 2.76 * tt) * np.exp(-tt * 18)) * np.exp(-tt * 7.5)
    x[t < delay] = 0
    a = int(0.002 * SR); i0 = int(delay * SR); x[i0:i0 + a] *= np.linspace(0, 1, a)
    return np.stack([x * 0.9, x], 1).astype(np.float32) * 0.45


def crt_bed():
    rng = np.random.default_rng(7)
    n = rng.normal(0, 1, (N, 2)).astype(np.float32)
    # band-limited hiss (one-pole HP + LP) + mains hum, very low
    a = np.exp(-2 * np.pi * 6000 / SR); b = np.exp(-2 * np.pi * 900 / SR)
    lp = np.zeros_like(n); hp = np.zeros_like(n); s = np.zeros(2); p = np.zeros(2)
    for i in range(N):
        s = (1 - a) * n[i] + a * s; lp[i] = s
    low = np.zeros_like(lp)
    for i in range(N):
        p = (1 - b) * lp[i] + b * p; low[i] = p
    hiss = lp - low
    t = np.arange(N) / SR
    hum = (np.sin(2 * np.pi * 60 * t) * 0.6 + np.sin(2 * np.pi * 120 * t) * 0.3)[:, None] * 0.05
    bed = hiss * 0.5 + hum
    env = np.ones(N)
    k0, k1 = int(SLOGAN * SR), int((SLOGAN + SOLID_FADE) * SR)
    env[k0:k1] = np.linspace(1, 0, k1 - k0) ** 1.5; env[k1:] = 0
    env[: int(0.25 * SR)] *= np.linspace(0, 1, int(0.25 * SR))
    return (bed * env[:, None]).astype(np.float32)


def limit(x, ceiling_db=-1.5, release=0.06):
    ceil = 10 ** (ceiling_db / 20)
    need = np.minimum(1.0, ceil / np.maximum(np.abs(x).max(1), 1e-9))
    g = np.empty_like(need); cur = 1.0; r = 1 - np.exp(-1 / (release * SR))
    for i in range(len(need)):
        cur = need[i] if need[i] < cur else cur + (need[i] - cur) * r; g[i] = cur
    look = int(0.002 * SR)
    g = np.minimum(g, np.concatenate([g[look:], np.ones(look)]))
    return x * g[:, None]


def main():
    son = load(ROOT / "assets/sonilo/sting_sonilo.wav")[:N]
    out = np.zeros((N, 2), np.float32)
    # 1) Sonilo where it fits the picture: build + explosion + Noir letter pops (0 - hand-off)
    head = son[: int((HANDOFF + 0.05) * SR)].copy() * 10 ** (-4 / 20)
    head[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))[:, None]
    # Sonilo's "faint static" right after the flash (1.50-1.65 s) measured as a hiss burst: duck it 20 dB
    a0, a1, ramp = int(1.48 * SR), int(1.66 * SR), int(0.02 * SR)
    env = np.ones(len(head)); env[a0:a1] = 10 ** (-20 / 20)
    env[a0 - ramp:a0] = np.linspace(1, env[a0], ramp); env[a1:a1 + ramp] = np.linspace(env[a0], 1, ramp)
    head *= env[:, None]
    # the build rises INTO the explosion: -11 dB at the start, ramping to -5 dB just before the flash (1.0 s)
    nb = int(1.0 * SR)
    head[:nb] *= (10 ** (np.linspace(-11, -5, nb) / 20))[:, None]
    out[: len(head)] += head
    # 2) morph: Sonilo's own snaps on every swap, a tuned tick on each official letter
    grains = [onset_grain(son, t) for t in (1.75, 1.90, 1.98, 2.34, 2.49)]
    rng = np.random.default_rng(3)
    pent = [659.3, 740.0, 830.6, 987.8, 1108.7, 1244.5, 1318.5, 1480.0]          # rising, the word locks in
    for i in range(8):
        s0 = HANDOFF + i * STAGGER
        for k in range(3):
            g = resample(grains[(i + k) % len(grains)], rng.uniform(0.92, 1.12))
            place(out, g, s0 + k * STEP - 0.004, -13 - k * 1.5)
        place(out, tick(pent[i]), s0 + 3 * STEP, -27)
    # 3) the stamp, moved onto the measured settle
    stamp = son[int(3.90 * SR): int(4.32 * SR)]
    peak_in = int(np.abs(stamp).max(1).argmax())
    place(out, fade(stamp, 0.004, 0.08), SETTLE - peak_in / SR, -5)
    # (no CRT hiss bed: Matheus heard it as noise — the picture's TV look carries itself)
    # 5) the slogan's sound identity: a clean notification "pop" (Sonilo body, E4) + a two-note glass ping (E6 -> B6)
    pop = load(ROOT / "assets/sonilo/notif_pop.wav")
    pop = fade(pop[: int(0.9 * SR)], 0.001, 0.25)
    place(out, pop, SLOGAN + 0.02, -20.5)          # same loudness family as the letter snaps (Matheus: the pop stood out)
    place(out, glass_ping(1318.5, 0.0), SLOGAN + 0.02, -22.5)
    place(out, glass_ping(1975.5, 0.0), SLOGAN + 0.02 + 0.085, -23.5)
    # 6) silence after, end fade
    e0 = int((DUR - 0.6) * SR); out[e0:] *= np.linspace(1, 0, N - e0)[:, None]
    # LINEAR gain to -16 LUFS (single-pass loudnorm is dynamic and flattens the explosion against the silence)
    r = subprocess.run(["ffmpeg", "-hide_banner", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"],
                       input=out.tobytes(), capture_output=True)
    lufs = float([l for l in r.stderr.decode().splitlines() if l.strip().startswith("I:")][-1].split()[1])
    out = limit(out * 10 ** ((-16 - lufs) / 20), ceiling_db=-1.5)
    final = ROOT / "assets/sonilo/sting_sfx_engineered.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", str(final)],
                   input=out.astype(np.float32).tobytes(), check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(ROOT / "renders/keymatic_sting_16x9_mudo.mp4"), "-i", str(final),
                    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest",
                    str(ROOT / "renders/keymatic_sting_16x9.mp4")], check=True)
    print("wrote", final)


if __name__ == "__main__":
    sys.exit(main())
