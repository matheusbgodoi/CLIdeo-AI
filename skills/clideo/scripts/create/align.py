"""align.py TAKE SCRIPT.txt OUT.json [--lang pt] [--prompt "Brand. KEYWORD."] [--model REPO]
Word times for the SCRIPT's own words (display spelling kept) from Whisper word timestamps (mlx-whisper on Apple
silicon, openai-whisper elsewhere). Script and recognition are matched with difflib on normalised tokens; unmatched
script words are interpolated between matched neighbours. Prints the recognised text: read it to catch a mispronounced
brand name before building on the take."""
import argparse, difflib, json, re, unicodedata
ap = argparse.ArgumentParser(); ap.add_argument('take'); ap.add_argument('script'); ap.add_argument('out')
ap.add_argument('--lang', default='pt'); ap.add_argument('--prompt', default=''); ap.add_argument('--model', default='mlx-community/whisper-large-v3-turbo')
a = ap.parse_args()
norm = lambda w: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', w.lower()))
try:
    import mlx_whisper
    r = mlx_whisper.transcribe(a.take, path_or_hf_repo=a.model, language=a.lang, word_timestamps=True, initial_prompt=a.prompt or None)
except ImportError:
    import whisper
    r = whisper.load_model('large-v3-turbo').transcribe(a.take, language=a.lang, word_timestamps=True, initial_prompt=a.prompt or None)
rec = [{'w': w['word'].strip(), 's': w['start'], 'e': w['end']} for sg in r['segments'] for w in sg['words']]
print('RECOGNISED:', ' '.join(x['w'] for x in rec))
S = open(a.script).read().split()
A, B = [norm(x) for x in S], [norm(x['w']) for x in rec]
res = [None] * len(S)
for blk in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
    for k in range(blk.size): res[blk.a + k] = (rec[blk.b + k]['s'], rec[blk.b + k]['e'])
for i in range(len(S)):
    if res[i] is None:
        j0 = max([j for j in range(i) if res[j]] or [-1]); j1 = min([j for j in range(i + 1, len(S)) if res[j]] or [len(S)])
        t0 = res[j0][1] if j0 >= 0 else 0; t1 = res[j1][0] if j1 < len(S) else rec[-1]['e']; n = j1 - j0
        res[i] = (t0 + (t1 - t0) * (i - j0) / n - .01, t0 + (t1 - t0) * (i - j0 + 1) / n - .02)
        print('interpolated:', S[i])
json.dump([{'w': w, 's': round(s, 3), 'e': round(e, 3)} for w, (s, e) in zip(S, res)], open(a.out, 'w'), ensure_ascii=False)
print('words', len(S), '| last word ends', round(res[-1][1], 2))
