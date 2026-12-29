"""transcribe.py IN OUT.json [--lang pt] [--model medium] [--prompt TEXT]
Word timestamps for a take, in the spoken language set explicitly (never auto-detect a short take).
OUT.json = [{"word", "start", "end", "probability"}] in seconds — the words.json `clideo plan` reads.
Engines: faster-whisper (CPU/CUDA, the CLIdeo venv) by default; on Apple silicon mlx-whisper is used when it is
installed and --engine mlx is given. Model sizes: small for TTS, medium for real takes, large-v3 for final timing.
Low-probability words (< 0.5) are listed at the end: confirm them (a second pass, or the user) before they
reach a hook, editorial or CTA card."""
import argparse, atexit, json, os, shutil, subprocess, tempfile
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--lang', required=True, help='ISO 639-1 code of the spoken language, e.g. pt, en')
ap.add_argument('--model', default='medium'); ap.add_argument('--prompt', default=None); ap.add_argument('--engine', choices=['faster', 'mlx'], default='faster')
a = ap.parse_args()
folder = tempfile.mkdtemp(prefix='clideo-transcribe-'); atexit.register(shutil.rmtree, folder, ignore_errors=True)
tmp = os.path.join(folder, 'audio.wav')   # 16 kHz mono: what both engines decode anyway, and video inputs work
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a.src, '-vn', '-ac', '1', '-ar', '16000', tmp], check=True)
words = []
if a.engine == 'mlx':
    import mlx_whisper
    repo = {'large-v3': 'mlx-community/whisper-large-v3-mlx', 'turbo': 'mlx-community/whisper-large-v3-turbo'}.get(a.model, f'mlx-community/whisper-{a.model}-mlx')
    r = mlx_whisper.transcribe(tmp, path_or_hf_repo=repo, language=a.lang, word_timestamps=True, initial_prompt=a.prompt)
    for sg in r['segments']:
        for w in sg.get('words', []): words.append({'word': w['word'].strip(), 'start': round(w['start'], 3), 'end': round(w['end'], 3), 'probability': round(w.get('probability', 1), 3)})
else:
    from faster_whisper import WhisperModel
    model = WhisperModel(a.model, device='auto', compute_type='auto')
    segs, _ = model.transcribe(tmp, language=a.lang, word_timestamps=True, initial_prompt=a.prompt, vad_filter=False)
    for sg in segs:
        for w in sg.words or []: words.append({'word': w.word.strip(), 'start': round(w.start, 3), 'end': round(w.end, 3), 'probability': round(w.probability, 3)})
json.dump(words, open(a.out, 'w'), ensure_ascii=False, indent=0)
low = [f"{w['word']}@{w['start']}" for w in words if w['probability'] < .5]
print(f'{len(words)} words → {a.out}' + (f' | check: {", ".join(low[:20])}' if low else ''))
