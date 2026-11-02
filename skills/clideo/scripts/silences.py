"""silences.py IN OUT.json [--db -35] [--min 0.5] [--pad 0.08] [--words words.json]
Speech/silence map of a take from a 10 ms RMS envelope (ffmpeg decode, numpy):
OUT.json = {"silences": [{start, end, valleyDb, cutAt}], "valleys": [...], "blocks": [{start, end}], "params": {...}}
- a silence is a run below --db lasting at least --min seconds; `cutAt` is the quietest 10 ms inside it
  (the measured valley a cut may land on, ≤ −38 dB for a clean cut);
- blocks are the speech between silences, padded by --pad but never into the neighbour.
"valleys" lists every clean gap (≤ −38 dB, ≥ 30 ms) with its deepest point {start, end, at, db, after, before}: the
candidate cut points, including the short gaps between phrases that touch (most real cuts land there).
With --words, a silence that falls inside a word is dropped and gaps are labelled with the surrounding words."""
import argparse, json, subprocess
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--db', type=float, default=-35); ap.add_argument('--min', type=float, default=.5); ap.add_argument('--pad', type=float, default=.08)
ap.add_argument('--words'); a = ap.parse_args()
SR, HOP = 16000, 160
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', a.src, '-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
n = len(x) // HOP; rms = np.sqrt(np.mean(x[:n * HOP].reshape(n, HOP) ** 2, axis=1) + 1e-12); db = 20 * np.log10(rms + 1e-9)
quiet = db < a.db; sil = []; i = 0
while i < n:
    if quiet[i]:
        j = i
        while j < n and quiet[j]: j += 1
        if (j - i) * HOP / SR >= a.min:
            k = i + int(np.argmin(db[i:j])); sil.append({'start': round(i * HOP / SR, 3), 'end': round(j * HOP / SR, 3), 'valleyDb': round(float(db[k]), 1), 'cutAt': round((k + .5) * HOP / SR, 3)})
        i = j
    else: i += 1
if a.words:
    W = json.load(open(a.words)); W = [(w.get('start', w.get('startMs', 0) / 1000), w.get('end', w.get('endMs', 0) / 1000)) for w in W]
    sil = [s for s in sil if not any(ws < s['cutAt'] < we for ws, we in W)]
# clean gaps: every run at or under −38 dB lasting ≥ 30 ms, with its deepest 10 ms — the candidate cut points.
# Labelled with the words around them when --words is given (labels only: Whisper word edges can be off by ~0.3 s,
# so the envelope, not the word times, decides where a cut may land).
valleys = []; clean = db <= -38; i = 0
WW = json.load(open(a.words)) if a.words else []
txt = lambda w: (w.get('word') or w.get('w') or '').strip()
ws = lambda w: w.get('start', w.get('startMs', 0) / 1000)
while i < n:
    if clean[i]:
        j = i
        while j < n and clean[j]: j += 1
        if j - i >= 3:
            k = i + int(np.argmin(db[i:j])); t = (k + .5) * HOP / SR
            before = next((txt(w) for w in WW if ws(w) >= t - .05), ''); after = next((txt(w) for w in reversed(WW) if ws(w) < t - .05), '')
            valleys.append({'start': round(i * HOP / SR, 3), 'end': round(j * HOP / SR, 3), 'at': round(t, 3), 'db': round(float(db[k]), 1), 'after': after, 'before': before})
        i = j
    else: i += 1
dur = len(x) / SR; blocks = []; prev = 0.0
for s in sil + [{'start': dur, 'end': dur}]:
    b0, b1 = max(prev, 0), s['start']
    if b1 - b0 > .05: blocks.append({'start': round(max(0, b0 - (a.pad if blocks else 0)), 3), 'end': round(min(dur, b1 + a.pad), 3)})
    prev = s['end']
json.dump({'silences': sil, 'valleys': valleys, 'blocks': blocks, 'params': {'db': a.db, 'min': a.min, 'pad': a.pad, 'duration': round(dur, 3)}}, open(a.out, 'w'), indent=1)
print(f'{len(sil)} silences ≥ {a.min}s under {a.db} dB, {len(blocks)} speech blocks' + f', {len(valleys)} clean gaps (≤ −38 dB, ≥ 30 ms)' + f', {dur:.2f}s → {a.out}')
