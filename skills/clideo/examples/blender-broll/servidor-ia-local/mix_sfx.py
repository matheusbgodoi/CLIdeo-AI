"""The film's sound: ElevenLabs effects (sfx-cues.json) placed on the picture and mixed.

  clideo sfx gen --cues sfx-cues.json --out-dir sfx/        (listen, keep the good takes, generate the poor ones again)
  python mix_sfx.py sfx/ sfx.wav                            (NumPy, SciPy, soundfile, pyloudnorm)

One weighty sound per gesture; small parts share a contact instead of ticking one by one. A pass gets an approach, the
power-on gets a breath of silence before it. Another generation of the same prompts sounds different: check every level."""
import math, sys
from pathlib import Path
import numpy as np, pyloudnorm as pl, scipy.signal as sg, soundfile as sf
SR = 48000; N = 22 * SR; SRC, OUT = Path(sys.argv[1]), sys.argv[2]

def load(name):
    x, r = sf.read(SRC / f'{name}.wav', always_2d=True); assert r == SR, (name, r)
    x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]; return x / np.abs(x).max()
R = {f.stem: load(f.stem) for f in SRC.glob('*.wav')}

def rate(x, r): n = int(len(x) / r); return np.stack([np.interp(np.arange(n) * r, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def lp(x, f): return sg.sosfilt(sg.butter(2, f, fs=SR, output='sos'), x, axis=0)
def hp(x, f): return sg.sosfilt(sg.butter(2, f, 'high', fs=SR, output='sos'), x, axis=0)
def env(x): return sg.sosfiltfilt(sg.butter(1, 12, fs=SR, output='sos'), np.abs(x).max(1))
def bell(x, f, db, q=1.0):
    a = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = -2 * np.cos(w); d = 1 + al / a
    return sg.lfilter(np.array([1 + al * a, c, 1 - al * a]) / d, np.array([d, c, 1 - al / a]) / d, x, axis=0)
def approach(x, pre):
    """generated whooshes start at their peak: the tail played backwards leads into it"""
    p = int(np.argmax(env(x))); n = int(pre * SR); t = x[p:p + n][::-1]; t = np.pad(t, ((n - len(t), 0), (0, 0))) * (np.linspace(0, 1, n) ** 1.6)[:, None]
    k = int(.03 * SR); y = np.concatenate([t, x[p:]]); w = np.linspace(0, 1, 2 * k)[:, None]; y[n - k:n + k] *= .85 + .15 * np.abs(2 * w - 1); return y
def climb(x, r0, r1, dur):
    """varispeed: the sound rises"""
    n = int(dur * SR); p = np.cumsum(r0 * (r1 / r0) ** (np.arange(n) / n)) % (len(x) - 2); return np.stack([np.interp(p, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def attack(x): e = np.abs(x).max(1); return x[max(0, int(np.argmax(e > .12)) - int(.004 * SR)):]

BUS = {k: np.zeros((N, 2)) for k in ('whoosh', 'hit', 'energy', 'air')}
def put(bus, x, t, db, at='on', pan=0., pan2=None, fi=.003, fo=.03):
    """x at picture time t (its start, its peak or its end), peak level db, panned from pan to pan2"""
    x = x / np.abs(x).max() * 10 ** (db / 20); n = len(x); a, b = min(n, int(fi * SR)), min(n, int(fo * SR)); x[:a] *= np.linspace(0, 1, a)[:, None]; x[-b:] *= (np.linspace(1, 0, b) ** 1.5)[:, None]
    th = (np.linspace(pan, pan if pan2 is None else pan2, n) + 1) * math.pi / 4; m = x.mean(1) * .6
    x = np.stack([(x[:, 0] * .4 + m) * np.cos(th), (x[:, 1] * .4 + m) * np.sin(th)], 1) * 1.414
    i = int(t * SR) - (0 if at == 'on' else int(np.argmax(env(x))) if at == 'peak' else n); s, e = max(0, -i), min(n, N - i); BUS[bus][i + s:i + e] += x[s:e]
def heavy(r=1., pre=.38): return bell(bell(lp(approach(rate(R['whoosh'], r), pre), 9000), 110, 3, .8), 380, -4)
def sweep(r, cut=-4): return bell(rate(R['turn'], r), 400 if cut == -4 else 380, cut)
def hit(k, t, db, r=1., pan=0., fo=.05): put('hit', attack(rate(R[k], r)), t, db, pan=pan, fo=fo)

# the card arrives, opens, the camera goes in, the current runs, it closes
put('whoosh', heavy(.85, .45), .74, -6, 'peak', .5, -.2); hit('steel', 1.22, -15, 1.1, -.1)
put('whoosh', sweep(1.35), 2.72, -9, 'peak', -.35, .35); hit('lock', 2.12, -19, 1.25, -.15); put('whoosh', lp(bell(rate(R['turn'], 2.0), 400, -3), 7000), 2.35, -15, 'peak', -.5, 0)
put('whoosh', approach(R['dive'], .55), 4.50, -6, 'peak'); put('energy', hp(R['current'], 70), 5.15, -13, pan=-.4, pan2=.4, fi=.3, fo=.5); put('energy', hp(R['pulse'], 110), 5.25, -20, pan=.4, pan2=-.4, fi=.3, fo=.5)
put('whoosh', heavy(1.0), 7.06, -8, 'peak', -.4, .4); hit('vault', 7.70, -4, .95)
# its light and its fans; the motherboard takes over
put('air', lp(R['fans'], 1900), 8.40, -15, fi=.3, fo=.7, pan=0, pan2=-.6)
put('whoosh', heavy(.8, .4), 9.98, -9, 'peak', .8, 0); hit('steel', 10.55, -10, .95)
# assembly: supply, processor, two memory sticks, tray, cables, cooler, the card in its slot, fans, panels, glass
put('whoosh', heavy(.68, .45), 10.78, -11, 'peak', .9, .2); hit('button', 11.20, -14, .95, -.1); hit('button', 11.63, -11, 1.06, .1); hit('button', 11.84, -9, .98, .17)
put('whoosh', sweep(1.6), 12.0, -13, 'peak', -.6, .2); hit('steel', 12.22, -8, .8)
put('whoosh', heavy(.75, .5), 13.45, -9, 'peak', .5, 0); hit('button', 12.98, -17, .86, .25); hit('steel', 13.68, -11, 1.05); hit('steel', 13.96, -9, .78)
put('whoosh', lp(heavy(.95, .2), 6000), 14.00, -15, 'peak', -.7, 0); hit('lock', 14.14, -3, .92); put('hit', lp(rate(R['sub'], 1.15), 160), 14.14, -8, fo=.2)
put('whoosh', sweep(1.05), 14.95, -10, 'peak', -.5, .5); hit('steel', 14.68, -15, 1.2, -.2); hit('steel', 15.20, -11, .85, -.25); hit('glass', 15.70, -5, fo=.1)
put('air', lp(R['running'][:int(4.6 * SR)], 1400), 10.9, -22, fi=1.0, fo=1.2)                     # a quiet bed: contacts on silence sound pasted on
i0, i1 = int(15.84 * SR), int(15.95 * SR)
for b in BUS.values(): b[i0:i1] *= np.linspace(1, .03, i1 - i0)[:, None]; b[i1:] *= np.maximum(0, .03 - np.arange(N - i1) / SR * 1.2)[:, None]      # room for the button
# the button, the charge, a breath, the start
hit('button', 16.01, -3, 1.03); put('energy', rate(R['rise'], 1.16), 17.31, -7, 'end', fi=.1, fo=.006); u = np.linspace(0, 1, int(1.2 * SR))[:, None]
put('energy', climb(hp(R['current'], 60)[int(.2 * SR):int(1.8 * SR)], .8, 1.7, 1.2) * u ** 1.1, 17.31, -11, 'end', -.3, .3, fi=.2, fo=.006)
put('hit', attack(R['ignite']), 17.40, -1, fo=1.2); put('hit', lp(rate(R['sub'], .7), 200), 17.40, -7, fo=.3); put('air', lp(R['fans'], 3200), 17.45, -13, fi=.15, fo=1.0)
# it runs and turns
put('air', np.concatenate([R['running'], R['running'][::-1]])[:int(4.4 * SR)], 17.6, -15, fi=1.4, fo=1.2); put('whoosh', sweep(.74, -3), 19.40, -10, 'peak', -.7, .7, fi=.3, fo=1.0)

# one small dark room for the contacts, -16 LUFS, a look-ahead limiter at -1.4 dBTP
n = int(.9 * SR); ir = np.random.default_rng(3).standard_normal((n, 2)) * np.exp(-np.arange(n) / SR / .17)[:, None]; ir = hp(lp(ir, 2600), 180); ir /= np.sqrt((ir ** 2).sum(0)); src = hp(BUS['hit'] + .6 * BUS['whoosh'], 150)
m = hp(sum(BUS.values()) + .12 * np.stack([sg.fftconvolve(src[:, c], ir[:, c])[:N] for c in (0, 1)], 1), 28); meter = pl.Meter(SR); m *= 10 ** ((-16 - meter.integrated_loudness(m)) / 20)
need = np.minimum(1, 10 ** (-1.4 / 20) / np.maximum(np.abs(sg.resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[:N], 1e-9)); q = int(.005 * SR); h = np.hanning(2 * q + 1)
low = np.lib.stride_tricks.sliding_window_view(np.pad(need, (q, q), mode='edge'), 2 * q + 1).min(1); m *= np.minimum(np.convolve(np.pad(low, (q, q), mode='edge'), h / h.sum(), 'valid'), low)[:, None]
f = int(.35 * SR); m[-f:] *= np.linspace(1, 0, f)[:, None]; sf.write(OUT, m, SR, subtype='PCM_24')
print(f"{OUT}: {meter.integrated_loudness(m):.1f} LUFS, {20 * np.log10(np.abs(sg.resample_poly(m, 4, 1, axis=0)).max()):.1f} dBTP")
