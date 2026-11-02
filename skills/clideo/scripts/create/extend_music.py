"""extend_music.py SRC OUT --end SECONDS [--bpm N] [--content-end S] [--at S]
Lengthen a music take by WHOLE BARS so its last hit/decay lands near --end (the film's end). The tempo is measured
(onset autocorrelation, 70–180 BPM) unless --bpm is given; bars are repeated from just before an insertion point on
the beat grid and joined with a 15 ms equal-power crossfade, so nothing is time-stretched or re-pitched.
Generators such as ACE-Step often end a few seconds before the requested length: ask for more, then trim/extend here."""
import argparse, subprocess
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--end', type=float, required=True)
ap.add_argument('--bpm', type=float); ap.add_argument('--content-end', type=float, help='where the take audibly ends (default: measured)')
ap.add_argument('--at', type=float, help='insertion point (default: middle of the take)'); ap.add_argument('--beats-per-bar', type=int, default=4)
a = ap.parse_args(); SR = 48000
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', a.src, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout, np.float32).reshape(-1, 2)
m = np.abs(x).mean(1); hop = 256
e = np.array([np.sum(m[i:i + 1024] ** 2) for i in range(0, len(m) - 1024, hop)]); o = np.maximum(0, np.diff(np.log(e + 1e-9)))
if a.bpm: P = 60 / a.bpm
else:
    # autocorrelation of the onset envelope, weighted by a log-normal tempo prior around 120 BPM (σ = 1 octave)
    ac = np.correlate(o - o.mean(), o - o.mean(), 'full')[len(o) - 1:]; lag = np.arange(len(ac)) * hop / SR
    ok = (lag > 60 / 180) & (lag < 60 / 70); bpm = 60 / np.maximum(lag, 1e-9)
    score = np.where(ok, ac * np.exp(-.5 * (np.log2(bpm / 120)) ** 2), -np.inf); P = lag[int(np.argmax(score))]
if a.content_end is None:   # last 0.5 s window within 30 dB of the take's median loudness
    w = SR // 2; db = np.array([20 * np.log10(np.sqrt(np.mean(m[i:i + w] ** 2)) + 1e-9) for i in range(0, len(m) - w, w)])
    a.content_end = (np.where(db > np.median(db) - 30)[0][-1] + 1) * .5
phase = max(np.arange(0, P, .005), key=lambda ph: sum(o[min(len(o) - 1, int((ph + n * P) * SR / hop))] for n in range(int(len(m) / SR / P) - 1)))
bar = a.beats_per_bar * P; k = max(0, round((a.end - a.content_end) / bar))
at = a.at if a.at is not None else len(x) / SR / 2
t0 = phase + round((at - phase) / P) * P; i0, L, f = int(t0 * SR), int(round(k * bar * SR)), int(.015 * SR)
if k:   # jump back k bars at a beat: x[:i0] + xfade(x[i0:] → x[i0-L:]) + x[i0-L+f:i0] + x[i0:]
    w = np.sin(np.linspace(0, np.pi / 2, f))[:, None]
    y = np.concatenate([x[:i0], x[i0:i0 + f] * w[::-1] + x[i0 - L:i0 - L + f] * w, x[i0 - L + f:i0], x[i0:]])
else: y = x
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'pcm_s24le', a.out], input=y.astype(np.float32).tobytes(), check=True)
print(f'{60 / P:.1f} BPM, content ends {a.content_end:.2f}s, inserted {k} bar(s) ({k * bar:.2f}s) at {t0:.2f}s → music ends ≈ {a.content_end + k * bar:.2f}s')
