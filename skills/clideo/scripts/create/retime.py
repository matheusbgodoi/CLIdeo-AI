"""retime.py — place a narration take on the picture by ADDING silence only where the speaker already paused.
Nothing is sped up, cut inside a word or re-ordered. Cuts sit in the quietest 20 ms of an existing pause.

  retime.py --take take.wav --words words.json --out-wav narration.wav --out-words final_words.json
            [--lead .25] [--pads pads.json] [--fit "node fit.mjs"] [--tail-take cta.wav --tail-words cta_words.json --tail-from Comece]
            [--hold 2.5]

--pads   {"<word>#<n>": seconds}  silence after the n-th occurrence of <word> (n defaults to 1), e.g. {"dia.": .55}
--fit    a command that reads {"words": [...retimed words...]} on stdin and prints {} when the picture fits, or
         {"after": "<word>#<n>", "add": 0.1} for one more step of silence; repeated until {} (≤ 120 steps).
         This is how a walkthrough gets its minimum on-screen time (the picture's own schedule decides).
--tail-* replace everything from the word --tail-from onward with the same words from another take (e.g. a CTA
         variant per channel) so the body — and the picture — stay identical across variants.
A pad is only accepted after a sentence end or where a real pause exists (≥ 70 ms under −38 dBFS)."""
import argparse, json, re, shlex, subprocess, unicodedata
import numpy as np
ap = argparse.ArgumentParser()
ap.add_argument('--take', required=True); ap.add_argument('--words', required=True); ap.add_argument('--out-wav', required=True); ap.add_argument('--out-words', required=True)
ap.add_argument('--lead', type=float, default=.25); ap.add_argument('--pads'); ap.add_argument('--fit')
ap.add_argument('--tail-take'); ap.add_argument('--tail-words'); ap.add_argument('--tail-from'); ap.add_argument('--tail-gap', type=float, default=.35)
ap.add_argument('--hold', type=float, default=3.0, help='silence kept after the last word')
a = ap.parse_args(); SR = 48000
norm = lambda w: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', w.lower()))
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, np.float32).copy()
def save(f, x): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'pcm_s24le', f], input=x.astype(np.float32).tobytes(), check=True)
def idx(words, key):
    w, _, n = key.partition('#'); n = int(n or 1); c = 0
    for i, x in enumerate(words):
        if norm(x['w']) == norm(w):
            c += 1
            if c == n: return i
    raise SystemExit(f'word not found: {key}')
def quiet_cut(words, audio, i):
    t0, t1 = words[i]['e'], words[i + 1]['s']; i0, i1 = int(t0 * SR), int(t1 * SR); seg = audio[i0:i1]
    if len(seg) < 1440: return (t0 + t1) / 2
    rms = [np.sqrt(np.mean(seg[k:k + 960] ** 2)) for k in range(0, len(seg) - 960, 240)]
    return (i0 + int(np.argmin(rms)) * 240 + 480) / SR
def has_pause(words, audio, i):
    if words[i]['w'][-1] in '.?!': return True
    t0, t1 = words[i]['e'] - .05, words[i + 1]['s'] + .05; seg = audio[int(t0 * SR):int(t1 * SR)]; w = int(.07 * SR)
    return len(seg) > w and min(np.sqrt(np.mean(seg[k:k + w] ** 2)) for k in range(0, len(seg) - w, 240)) < 10 ** (-38 / 20)
def assemble(words, audio, pads, end=None):
    cuts = sorted((quiet_cut(words, audio, i), p) for i, p in pads.items() if p > 0)
    pieces, prev = [np.zeros(int(a.lead * SR), np.float32)], 0.0
    for c, p in cuts: pieces += [audio[int(prev * SR):int(c * SR)], np.zeros(int(round(p * SR)), np.float32)]; prev = c
    pieces.append(audio[int(prev * SR):] if end is None else audio[int(prev * SR):int(end * SR)])
    out = [{**w, 's': round(w['s'] + a.lead + sum(p for c, p in cuts if c <= w['s']), 3), 'e': round(w['e'] + a.lead + sum(p for c, p in cuts if c <= w['s']), 3)} for w in words]
    return np.concatenate(pieces), out
W, A = json.load(open(a.words)), load(a.take)
pads = {}
if a.pads:
    for k, v in json.load(open(a.pads)).items():
        i = idx(W, k)
        if not has_pause(W, A, i): print(f'skip pad after {k}: no real pause there'); continue
        pads[i] = v
if a.fit:
    for step in range(120):
        _, ww = assemble(W, A, pads)
        r = subprocess.run(shlex.split(a.fit), input=json.dumps({'words': ww}), capture_output=True, text=True)
        if r.returncode: raise SystemExit('fit command failed: ' + r.stderr[-400:])
        need = json.loads(r.stdout or '{}')
        if not need: break
        i = idx(W, need['after'])
        if not has_pause(W, A, i): raise SystemExit(f"fit asked for silence after {need['after']}, but there is no pause there")
        pads[i] = round(pads.get(i, 0) + float(need.get('add', .1)), 3)
    else: raise SystemExit('fit did not converge in 120 steps')
if a.tail_take:
    WT, AT = json.load(open(a.tail_words)), load(a.tail_take)
    gb, gt = idx(W, a.tail_from), idx(WT, a.tail_from)
    x_b, w_b = assemble(W[:gb], A, {k: v for k, v in pads.items() if k < gb - 1}, end=quiet_cut(W, A, gb - 1))
    t_join = len(x_b) / SR + a.tail_gap; c = quiet_cut(WT, AT, gt - 1)
    x = np.concatenate([x_b, np.zeros(int(a.tail_gap * SR), np.float32), AT[int(c * SR):]])
    ww = w_b + [{**w, 's': round(w['s'] - c + t_join, 3), 'e': round(w['e'] - c + t_join, 3)} for w in WT[gt:]]
else:
    x, ww = assemble(W, A, pads)
x = np.concatenate([x, np.zeros(max(0, int((ww[-1]['e'] + a.hold) * SR) - len(x)), np.float32)])
save(a.out_wav, x); json.dump(ww, open(a.out_words, 'w'), ensure_ascii=False)
print('pads:', {f"{W[i]['w']}": round(v, 2) for i, v in sorted(pads.items())}, '| last word ends', ww[-1]['e'])
