#!/usr/bin/env python3
"""
The beat grid of a song, for edits that land on the beat (Morph UI, beat-synced cuts, drops).

  beatgrid.py SONG [--min 90] [--max 150] [--json OUT.json]

Prints and writes { bpm, beat (s), phase (s, first beat), downbeats (s, bar starts), fullFrom (s, the first downbeat
where the song is at full level: the bar's loudness within 3 dB of the median bar) }.
Method: spectral-flux onsets (log magnitude, 1024-point frames, hop 128 at 22.05 kHz; full band plus the < 150 Hz band,
each normalised, so the kick sets the beat); the tempo and phase that best
line a beat grid up with the onsets across the whole song (0.01 BPM steps); the downbeat is the beat position, of the 4
in a bar, with the strongest low-band (30–120 Hz) attack — the kick. A heuristic: on four-on-the-floor music or
half-time kicks the bar may start one or two beats off; check it by ear on the first bar.
"""
import argparse
import json
import subprocess
import sys

import numpy as np

SR, HOP, N = 22050, 128, 1024


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def flux(x):
    """onset strength: full-band spectral flux plus the low band (< 150 Hz) weighted equally after normalising each, so
    the kick defines the beat and off-beat hi-hats (broadband, many bins) cannot pull the grid half a beat off"""
    frames = np.lib.stride_tricks.sliding_window_view(x, N)[::HOP] * np.hanning(N)
    spec = np.log1p(np.abs(np.fft.rfft(frames, axis=1)))
    rise = np.maximum(0, np.diff(spec, axis=0))
    low_bins = np.fft.rfftfreq(N, 1 / SR) < 150
    full, low = rise.sum(1), rise[:, low_bins].sum(1)
    norm = lambda v: v / (np.percentile(v, 99) + 1e-9)
    return np.r_[0, norm(full) + norm(low)]


def grid(x, lo, hi):
    f = flux(x)
    fr = SR / HOP
    t = (np.arange(len(f)) * HOP + N / 2) / SR  # each frame's time is its window's centre (the start reads ~N/2 early)
    best = (-1.0, 0.0, 0.0)
    for bpm in np.arange(lo, hi, 0.01):
        beat = 60 / bpm
        for phase in np.linspace(0, beat, 64, endpoint=False):
            s = np.interp(np.arange(phase, t[-1], beat), t, f).mean()
            if s > best[0]:
                best = (s, bpm, phase)
    _, bpm, phase = best
    # refine the phase finely around the winner
    beat = 60 / bpm
    cand = np.linspace(phase - beat / 64, phase + beat / 64, 33)
    phase = float(cand[np.argmax([np.interp(np.arange(p, t[-1], beat), t, f).mean() for p in cand])]) % beat
    return float(bpm), beat, phase


def band_attack(x, at, lo, hi):
    a, b = int(max(0, at - 0.03) * SR), int((at + 0.06) * SR)
    seg = x[a:b]
    if len(seg) < 64:
        return 0.0
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
    freqs = np.fft.rfftfreq(len(seg), 1 / SR)
    return float(spec[(freqs > lo) & (freqs < hi)].sum())


def analyse(path, lo=90, hi=150):
    x = decode(path)
    dur = len(x) / SR
    bpm, beat, phase = grid(x, lo, hi)
    beats = np.arange(phase, dur, beat)
    kick = np.array([band_attack(x, b, 30, 120) for b in beats])
    k = int(np.argmax([kick[i::4].mean() if len(kick[i::4]) else 0 for i in range(4)]))
    downbeats = beats[k::4]
    bar_db = [20 * np.log10(np.sqrt(np.mean(x[int(d * SR): int((d + 4 * beat) * SR)] ** 2)) + 1e-9) for d in downbeats]
    med = float(np.median(bar_db))
    full = next((float(d) for d, l in zip(downbeats, bar_db) if l >= med - 3), float(downbeats[0]))
    return {"bpm": round(bpm, 3), "beat": round(beat, 6), "phase": round(phase, 4),
            "downbeats": [round(float(d), 3) for d in downbeats], "fullFrom": round(full, 3), "duration": round(dur, 2)}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("song")
    ap.add_argument("--min", type=float, default=90)
    ap.add_argument("--max", type=float, default=150)
    ap.add_argument("--json")
    a = ap.parse_args()
    r = analyse(a.song, a.min, a.max)
    if a.json:
        json.dump(r, open(a.json, "w"), indent=1)
    print(f"{r['bpm']} BPM · beat {r['beat']:.4f} s · first beat {r['phase']} s · bars from {r['downbeats'][0]} s · "
          f"full level from {r['fullFrom']} s ({len(r['downbeats'])} bars)")
    sys.exit(0)
