"""dub.py — the same edited reel in another language: translated voice on the original timeline, background kept.
The agent translates; these commands handle timing and audio (flow and rules: references/dub.md).

  prepare VOICE.wav segments.json --lang pt --to en [--words words.json] [--cps 15] [--max-seg 6] [--min-seg 1.2]
      Phrase segments from word timestamps (transcribe.py format; transcribes VOICE when --words is missing).
      Each segment: start, end, duration, gapBefore/gapAfter, text, an empty "target" and maxChars (duration × cps).
  (the agent fills every "target" with a spoken translation that fits maxChars)
  voice segments.json OUTDIR --engine say|elevenlabs|command [--voice NAME] [--lang en] [--model M] [--cmd '…']
      [--max-tempo 1.12] [--min-tempo 0.9] [--fill] [--max-shift 0.6] [--force]
      Synthesizes each target through create/tts.py (cached per text), trims its silence, fits it to its slot:
      tempo (atempo, pitch kept) only inside [min-tempo, max-tempo], then neighbouring silence (≤ max-shift per side),
      else the segment is reported too long (exit 3) with the characters that would fit. Writes OUTDIR/dub.wav
      (48 kHz mono, original timeline) and OUTDIR/fit.json.
  words DUB.wav words_dub.json --lang en [--segments segments.json] [--model small]
      Word timestamps of the dub for `clideo plan` (spec "language": "en-US"), checked against the targets.
  mix ORIGINAL DUB.wav OUT.wav [--separate] [--voice-ref VOICE.wav] [--root DIR] [--lufs -14]
      ORIGINAL = audio-plan.json → the edit's own plan remixed with the dub as its voice (music, clips, SFX kept);
      ORIGINAL = a WAV with --separate → the voice is removed by a speech model (MossFormer2_SE_48K, Apache-2.0,
      installed on demand in its own venv) and the dub replaces it at the original voice's loudness;
      ORIGINAL = a WAV bed without voice → the dub on top, at --voice-ref's loudness (else 13 LU over the bed).
      The result is normalised to --lufs (−14), limited at −1.5 dBFS (true peak ≤ −1 dBTP)."""
import argparse, difflib, json, math, os, re, shutil, subprocess, sys, tempfile
import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
TTS = os.path.join(HERE, 'create', 'tts.py')
TRANSCRIBE = os.path.join(HERE, 'transcribe.py')
MIX = os.path.join(HERE, 'mix.py')
# Characters per second a TTS voice speaks at natural speed (spaces and punctuation included).
# Heuristic starting points: replace with the voice's measured rate (`voice` prints it) via --cps.
CPS = {'en': 15.0, 'es': 15.5, 'pt': 14.5, 'fr': 14.5, 'it': 15.0, 'de': 13.5}
SEPARATOR_MODEL = 'MossFormer2_SE_48K'
SEPARATOR_PIP = ['clearvoice==0.1.2']
GUIDANCE = ('Fill "target" with natural spoken phrasing in the target language that fits maxChars; keep names, '
            'brands and numbers; keep the CTA keyword unless asked; one sentence per segment, no ellipses.')


# ---------- audio helpers (ffmpeg decode/encode, numpy in between) ----------
def read_audio(path, channels=1):
    """Decode at 48 kHz in the file's own channels, then mono = mean of channels / stereo = mono duplicated.
    (ffmpeg's own -ac 1 downmix is (L+R)/√2: +3 dB on a dual-mono voice, which broke the voice subtraction.)"""
    native = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', path],
                                capture_output=True, text=True, check=True).stdout.strip() or 1)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, native)
    if channels == 1:
        return x.mean(axis=1, dtype=np.float32)
    return np.repeat(x, 2, axis=1) if native == 1 else x[:, :2].copy()


def write_audio(path, x):
    channels = 1 if x.ndim == 1 else x.shape[1]
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(channels), '-i', '-',
                    '-c:a', 'pcm_s24le', path], input=np.ascontiguousarray(x, np.float32).tobytes(), check=True)


def duration_of(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def loudness(path):
    """(integrated LUFS, true peak dBTP) of a file (EBU R128)."""
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summary = err[err.rindex('Summary:'):]
    lufs = float(re.search(r'I:\s+(-?[\d.]+|-inf)', summary).group(1))
    peak = re.search(r'Peak:\s+(-?[\d.]+|-inf)', summary)
    return lufs, float(peak.group(1)) if peak else float('nan')


def stereo_loudness(path):
    """LUFS of a file as it plays in the stereo mix (a mono file counts twice, as mix.py duplicates it)."""
    tmp = tempfile.mkdtemp()
    try:
        write_audio(os.path.join(tmp, 's.wav'), read_audio(path, 2))
        return loudness(os.path.join(tmp, 's.wav'))[0]
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def gain_db(x, db):
    return x * np.float32(10 ** (db / 20))


def trim_silence(x, floor_db=-45.0, pad=0.015):
    """Cut the leading/trailing silence TTS engines add (10 ms RMS windows under floor_db)."""
    hop = SR // 100
    n = len(x) // hop
    if n == 0:
        return x
    rms = np.sqrt(np.mean(x[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    loud = np.nonzero(20 * np.log10(rms) > floor_db)[0]
    if len(loud) == 0:
        return x[:0]
    a = max(0, loud[0] * hop - int(pad * SR))
    b = min(len(x), (loud[-1] + 1) * hop + int(pad * SR))
    return x[a:b]


def change_tempo(x, factor):
    """Pitch-preserving tempo change (ffmpeg atempo); factor > 1 is faster/shorter."""
    if abs(factor - 1) < 1e-3:
        return x
    tmp = tempfile.mkdtemp()
    src, dst = os.path.join(tmp, 'in.wav'), os.path.join(tmp, 'out.wav')
    write_audio(src, x)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', f'atempo={factor:.5f}', '-ar', str(SR), dst], check=True)
    y = read_audio(dst)
    shutil.rmtree(tmp, ignore_errors=True)
    return y


def fade_edges(x, ms=5):
    n = min(len(x) // 2, int(SR * ms / 1000))
    if n:
        ramp = np.linspace(0, 1, n, dtype=np.float32)
        x = x.copy(); x[:n] *= ramp; x[-n:] *= ramp[::-1]
    return x


# ---------- prepare: phrase segments from word timestamps ----------
def word_fields(w):
    return (w.get('word') if 'word' in w else w.get('w', '')).strip(), float(w.get('start', w.get('s', 0))), float(w.get('end', w.get('e', 0)))


def join_words(tokens):
    """Whisper splits '5.5' into '5' + '.5' and detaches punctuation: glue those back."""
    text = ''
    for t in tokens:
        text += t if (text and t[:1] in '.,!?;:%)…') or not text else ' ' + t
    return text


def ends_sentence(token):
    return token.endswith(('.', '?', '!', '…')) and not re.fullmatch(r'\d+\.', token)


def split_long(words, max_seg, min_seg):
    """Split a phrase longer than max_seg at its best inner boundary (gap + punctuation, near the middle), recursively."""
    if words[-1][2] - words[0][1] <= max_seg or len(words) < 2:
        return [words]
    total = words[-1][2] - words[0][1]
    best, best_score = None, -1e9
    for k in range(1, len(words)):
        left, right = words[k - 1][2] - words[0][1], words[-1][2] - words[k][1]
        if left < min_seg or right < min_seg:
            continue
        score = (words[k][1] - words[k - 1][2]) + (0.3 if words[k - 1][0].endswith((',', ';', ':')) else 0) \
            - 0.2 * abs(left / total - 0.5)
        if score > best_score:
            best, best_score = k, score
    if best is None:
        return [words]
    return split_long(words[:best], max_seg, min_seg) + split_long(words[best:], max_seg, min_seg)


def segment_words(words, max_seg=6.0, min_seg=1.2, pause=0.6):
    """Sentences (terminal punctuation or a pause ≥ `pause`), long ones split, short ones merged into a close neighbour."""
    ws = [word_fields(w) for w in words if word_fields(w)[0]]
    sentences, cur = [], []
    for i, w in enumerate(ws):
        if cur and w[1] - cur[-1][2] >= pause:
            sentences.append(cur); cur = []
        cur.append(w)
        if ends_sentence(w[0]) and not (i + 1 < len(ws) and ws[i + 1][0][:1] in '.,'):
            sentences.append(cur); cur = []
    if cur:
        sentences.append(cur)
    phrases = [p for s in sentences for p in split_long(s, max_seg, min_seg)]
    merged = []
    for p in phrases:
        short = p[-1][2] - p[0][1] < min_seg or (merged and merged[-1][-1][2] - merged[-1][0][1] < min_seg)
        if merged and short and p[0][1] - merged[-1][-1][2] < pause and p[-1][2] - merged[-1][0][1] <= max_seg * 1.25:
            merged[-1] = merged[-1] + p
        else:
            merged.append(p)
    return [{'start': p[0][1], 'end': p[-1][2], 'text': join_words([w[0] for w in p])} for p in merged]


def cmd_prepare(a):
    words_path = a.words
    if not words_path:
        words_path = os.path.splitext(a.out)[0] + '.words.json'
        subprocess.run([sys.executable, '-I', TRANSCRIBE, a.voice, words_path, '--lang', a.lang, '--model', a.model], check=True)
    words = json.load(open(words_path))
    total = duration_of(a.voice)
    cps = a.cps or CPS.get(a.to, 14.5)
    segs = segment_words(words, a.max_seg, a.min_seg)
    out = []
    for i, s in enumerate(segs):
        prev_end = segs[i - 1]['end'] if i else 0.0
        next_start = segs[i + 1]['start'] if i + 1 < len(segs) else total
        dur = s['end'] - s['start']
        out.append({'id': i + 1, 'start': round(s['start'], 3), 'end': round(s['end'], 3), 'duration': round(dur, 3),
                    'gapBefore': round(s['start'] - prev_end, 3), 'gapAfter': round(next_start - s['end'], 3),
                    'text': s['text'], 'target': '', 'maxChars': int(dur * cps)})
    doc = {'voice': os.path.abspath(a.voice), 'duration': round(total, 3), 'sourceLang': a.lang, 'targetLang': a.to,
           'cps': cps, 'guidance': GUIDANCE, 'segments': out}
    json.dump(doc, open(a.out, 'w'), ensure_ascii=False, indent=1)
    print(f'{len(out)} segments → {a.out} (maxChars at {cps} chars/s; fill every "target")')


# ---------- voice: synthesize, fit to the slot, assemble on the original timeline ----------
def synthesize(seg, clips_dir, a):
    """One TTS clip per target through create/tts.py; reused while text and engine settings are unchanged."""
    sid = f"seg_{seg['id']:03d}"
    ext = '.mp3' if a.engine == 'elevenlabs' and not (a.format or '').startswith('pcm_') else '.wav'
    raw, txt, sig_path = (os.path.join(clips_dir, sid + s) for s in (ext, '.txt', '.json'))
    sig = {'text': seg['target'], 'engine': a.engine, 'voice': a.voice, 'model': a.model, 'lang': a.lang, 'cmd': a.cmd, 'format': a.format}
    if not a.force and os.path.exists(raw) and os.path.exists(sig_path) and json.load(open(sig_path)) == sig:
        return raw, False
    open(txt, 'w').write(seg['target'])
    cmd = [sys.executable, '-I', TTS, '--text', txt, '--out', raw, '--engine', a.engine]
    for flag, value in (('--voice', a.voice), ('--model', a.model), ('--lang', a.lang), ('--cmd', a.cmd), ('--format', a.format)):
        if value:
            cmd += [flag, value]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
    json.dump(sig, open(sig_path, 'w'), ensure_ascii=False)
    return raw, True


def fit_segments(segs, natural, total, max_tempo=1.12, min_tempo=0.9, fill=False, max_shift=0.6, gap=0.08):
    """Place each clip (natural length in s) on the timeline, in order. Pure function → [placement dict].
    1. fits its slot at natural speed → as is (with fill: slowed to at most min_tempo to fill the slot);
    2. fits with tempo ≤ max_tempo → sped up to end on the slot's end;
    3. else max_tempo and the overflow goes into the silence after, then before (≤ max_shift each side, keeping
       `gap` from the neighbours);
    4. else too_long: placed as early as allowed, `overflowS` says by how much it does not fit."""
    placed, prev_end = [], None
    for i, (seg, length) in enumerate(zip(segs, natural)):
        if length is None:
            placed.append(None); continue
        next_start = next((s['start'] for s, n in zip(segs[i + 1:], natural[i + 1:]) if n is not None), total)
        earliest = max(seg['start'] - max_shift, 0.0 if prev_end is None else prev_end + gap)
        start0 = max(seg['start'], earliest)   # later than the slot only when the previous clip ran into it
        slot = max(1e-3, seg['end'] - start0)
        latest = max(min(seg['end'] + max_shift, next_start - gap), seg['end'])
        tempo, start, status, overflow = 1.0, start0, 'fit', 0.0
        if length <= slot:
            if fill and length < slot:
                tempo = max(min_tempo, length / slot); status = 'slowed' if tempo < 1 else 'fit'
        elif length / slot <= max_tempo:
            tempo, status = length / slot, 'tempo'
        else:
            tempo = max_tempo
            need = length / tempo
            if start0 + need <= latest:
                status = 'shifted'
            else:
                start = max(earliest, latest - need)
                if start + need <= latest + 1e-6:
                    status = 'shifted'
                else:
                    start, status, overflow = earliest, 'too_long', need - (latest - earliest)
        end = start + length / tempo
        placed.append({'start': round(start, 3), 'end': round(end, 3), 'tempo': round(tempo, 4), 'status': status,
                       'overflowS': round(overflow, 3), 'roomS': round(latest - earliest, 3)})
        prev_end = end
    return placed


def cmd_voice(a):
    doc = json.load(open(a.segments))
    segs, total = doc['segments'], doc['duration']
    clips_dir = os.path.join(a.outdir, 'clips')
    os.makedirs(clips_dir, exist_ok=True)
    clips, natural, made = [], [], 0
    for seg in segs:
        if not seg.get('target', '').strip():
            clips.append(None); natural.append(None); continue
        raw, new = synthesize(seg, clips_dir, a)
        made += new
        x = trim_silence(read_audio(raw))
        clips.append(x); natural.append(len(x) / SR)
    placed = fit_segments(segs, natural, total, a.max_tempo, a.min_tempo, a.fill, a.max_shift)
    track = np.zeros(int(math.ceil(max([total] + [p['end'] for p in placed if p]) * SR)) + SR // 10, np.float32)
    report = []
    for seg, x, p, n in zip(segs, clips, placed, natural):
        if p is None:
            report.append({'id': seg['id'], 'status': 'empty'}); continue
        y = fade_edges(change_tempo(x, p['tempo']))
        i = int(round(p['start'] * SR)); track[i:i + len(y)] += y
        cps = len(seg['target']) / n if n else 0
        report.append({'id': seg['id'], 'slot': [seg['start'], seg['end']], 'naturalS': round(n, 3), **p,
                       'chars': len(seg['target']), 'cps': round(cps, 2),
                       'fitsChars': int(p['roomS'] * cps * a.max_tempo) if p['status'] == 'too_long' else None})
    track = track[:int(math.ceil(total * SR))] if all(p is None or p['end'] <= total for p in placed) else track
    out = os.path.join(a.outdir, 'dub.wav')
    write_audio(out, track)
    voiced = [r for r in report if r['status'] != 'empty']
    tempos = [r['tempo'] for r in voiced if abs(r['tempo'] - 1) > 1e-3]
    long = [r for r in voiced if r['status'] == 'too_long']
    summary = {'segments': len(segs), 'voiced': len(voiced), 'synthesized': made, 'tempoChanged': len(tempos),
               'maxTempo': max(tempos, default=1.0), 'minTempo': min(tempos, default=1.0),
               'shifted': sum(r['status'] == 'shifted' for r in voiced), 'tooLong': [r['id'] for r in long],
               'maxOverflowS': max([r['overflowS'] for r in long], default=0.0),
               'medianCps': round(float(np.median([r['cps'] for r in voiced])), 2) if voiced else None,
               'durationS': round(len(track) / SR, 3)}
    json.dump({'summary': summary, 'segments': report}, open(os.path.join(a.outdir, 'fit.json'), 'w'), indent=1)
    print(json.dumps(summary))
    print(f'{out} | fit report {os.path.join(a.outdir, "fit.json")} | voice speaks {summary["medianCps"]} chars/s → prepare --cps')
    for r in long:
        print(f"too long: segment {r['id']} by {r['overflowS']} s → shorten its target to ≤ {r['fitsChars']} characters")
    return 3 if long else 0


# ---------- words: transcribe the dub for the caption plan ----------
def tokens(text):
    return re.findall(r"[\w']+", text.lower())


def cmd_words(a):
    targets = [s['target'] for s in json.load(open(a.segments))['segments'] if s.get('target')] if a.segments else []
    cmd = [sys.executable, '-I', TRANSCRIBE, a.dub, a.out, '--lang', a.lang, '--model', a.model]
    if targets:   # spelling of names and brands; Whisper reads ~224 prompt tokens
        cmd += ['--prompt', ' '.join(targets)[:600]]
    subprocess.run(cmd, check=True)
    if targets:
        heard = tokens(' '.join(w['word'] for w in json.load(open(a.out))))
        said = tokens(' '.join(targets))
        ratio = difflib.SequenceMatcher(None, said, heard).ratio()
        print(f'transcript vs targets: {ratio:.1%} word match ({len(heard)} heard / {len(said)} written)')


# ---------- mix: dub over the kept background ----------
def separator_venv():
    """Its own venv next to the CLIdeo venv: torch and clearvoice's pins (numpy<2) stay out of the main one."""
    return os.environ.get('CLIDEO_SEPARATE_VENV') or os.path.join(os.path.dirname(
        os.environ.get('CLIDEO_VENV') or os.path.join(os.environ.get('XDG_CACHE_HOME') or os.path.expanduser('~/.cache'), 'clideo', 'venv')),
        'separate-venv')


def separator_python():
    venv = separator_venv()
    py = os.path.join(venv, 'bin', 'python')
    if os.path.exists(py):
        return py
    base = shutil.which('python3.12') or shutil.which('python3.11')   # torch + numpy<2 wheels (clearvoice pins numpy<2)
    if not base and shutil.which('uv'):
        base = subprocess.run(['uv', 'python', 'find', '3.12'], capture_output=True, text=True).stdout.strip() or None
    if not base:
        sys.exit('--separate needs Python 3.11 or 3.12 for its model venv (e.g. `uv python install 3.12`)')
    print(f'installing the separation model environment once → {venv} (torch, {", ".join(SEPARATOR_PIP)}; ~2 GB)')
    subprocess.run([base, '-m', 'venv', venv], check=True)
    subprocess.run([py, '-m', 'pip', 'install', '-q', '--upgrade', 'pip'], check=True)
    subprocess.run([py, '-m', 'pip', 'install', '-q', *SEPARATOR_PIP], check=True)
    return py


SEPARATE_RUNNER = '''
import sys
from clearvoice import ClearVoice
model = ClearVoice(task="speech_enhancement", model_names=[sys.argv[3]])
model.write(model(input_path=sys.argv[1], online_write=False), output_path=sys.argv[2])
'''


def separate(original, workdir):
    """Voice estimate from a speech model on the mono downmix (mean of channels); the bed is the original minus that
    voice in each channel (a reel's voice is centred, dual mono). The estimate is scaled by its least-squares gain
    against the downmix first (music is uncorrelated with it), so a level change inside the model cannot leave an
    inverted copy of the voice in the bed."""
    mono = os.path.join(workdir, 'mix_mono.wav')
    downmix = read_audio(original)
    write_audio(mono, downmix)
    voice_path = os.path.join(workdir, 'voice_est.wav')
    models = os.path.join(separator_venv(), 'checkpoints')   # the runner's cwd: clearvoice keeps checkpoints relative to it
    py = separator_python()
    os.makedirs(models, exist_ok=True)
    subprocess.run([py, '-c', SEPARATE_RUNNER, os.path.abspath(mono), os.path.abspath(voice_path), SEPARATOR_MODEL],
                   check=True, cwd=models)
    mix = read_audio(original, 2)
    voice = read_audio(voice_path)
    n = min(len(mix), len(voice))
    voice = voice[:n] * np.float32(np.dot(downmix[:n], voice[:n]) / max(np.dot(voice[:n], voice[:n]), 1e-9))
    bed = mix[:n] - voice[:, None]
    voice_out, bed_out = os.path.join(workdir, 'voice.wav'), os.path.join(workdir, 'bed.wav')
    write_audio(voice_out, np.repeat(voice[:, None], 2, axis=1)); write_audio(bed_out, bed)
    return voice_out, bed_out


def match_loudness(dub, target_lufs, out):
    """Write the dub as stereo (dual mono, as it plays in the mix) at target_lufs; returns the gain applied."""
    g = target_lufs - stereo_loudness(dub)
    write_audio(out, gain_db(read_audio(dub, 2), g))
    return round(g, 2)


def normalise(src, out, lufs=-14.0):
    """Gain to the target loudness, then a limiter at −1.5 dBFS; one correction pass for what the limiter took."""
    x = read_audio(src, 2)
    tmp = out + '.tmp.wav'
    for _ in range(2):
        write_audio(tmp, x)
        x = gain_db(x, lufs - loudness(tmp)[0])
        np.clip(x, -1, 1, out=x)
        write_audio(tmp, x)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'alimiter=limit=0.84:attack=3:release=60:level=disabled',
                        '-ar', str(SR), '-c:a', 'pcm_s24le', out], check=True)
        x = read_audio(out, 2)
    os.remove(tmp)
    return loudness(out)


def absolutise_plan(plan, root):
    rel = lambda p: p if os.path.isabs(p) else os.path.join(root, p)
    plan['voice']['path'] = rel(plan['voice']['path'])
    if plan.get('music'):
        plan['music']['path'] = rel(plan['music']['path'])
    for item in plan.get('clips', []) + plan.get('sfx', []):
        item['path'] = rel(item['path'])
    return plan


def cmd_mix(a):
    out = os.path.abspath(a.out)
    work = os.path.splitext(out)[0] + '_parts'
    os.makedirs(work, exist_ok=True)
    pre = os.path.join(work, 'premix.wav')
    matched = os.path.join(work, 'dub_matched.wav')
    if a.original.endswith('.json'):
        plan = absolutise_plan(json.load(open(a.original)), os.path.abspath(a.root or os.getcwd()))
        target = stereo_loudness(plan['voice']['path'])
        g = match_loudness(a.dub, target, matched)
        plan['voice']['path'] = matched
        plan['duration'] = max(plan['duration'], duration_of(matched)) if a.extend else plan['duration']
        plan_path = os.path.join(work, 'audio-plan-dub.json')
        json.dump(plan, open(plan_path, 'w'), indent=1)
        subprocess.run([sys.executable, '-I', MIX, plan_path, pre], check=True, stdout=subprocess.DEVNULL)
        how = f'plan remix ({plan_path}); dub gain {g:+} dB to the original voice ({target} LUFS)'
    else:
        if a.separate:
            voice, bed = separate(a.original, work)
            target = stereo_loudness(voice)
            how = f'separated with {SEPARATOR_MODEL} → {bed} (+ {voice})'
        else:
            bed = a.original
            target = stereo_loudness(a.voice_ref) if a.voice_ref else stereo_loudness(bed) + 13
            how = 'dub over the given bed'
        g = match_loudness(a.dub, target, matched)
        bed_x, dub_x = read_audio(bed, 2), read_audio(matched, 2)
        n = max(len(bed_x), len(dub_x))
        mixed = np.zeros((n, 2), np.float32)
        mixed[:len(bed_x)] += bed_x; mixed[:len(dub_x)] += dub_x
        write_audio(pre, mixed)
        how += f'; dub gain {g:+} dB to {round(target, 1)} LUFS (original voice level)'
    lufs, peak = normalise(pre, out, a.lufs)
    print(f'{out}: {lufs} LUFS, true peak {peak} dBTP | {how}')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='command', required=True)
    p = sub.add_parser('prepare'); p.add_argument('voice'); p.add_argument('out')
    p.add_argument('--lang', required=True, help='spoken language of VOICE (ISO 639-1)'); p.add_argument('--to', default='en', help='target language')
    p.add_argument('--words'); p.add_argument('--model', default='medium'); p.add_argument('--cps', type=float)
    p.add_argument('--max-seg', type=float, default=6.0); p.add_argument('--min-seg', type=float, default=1.2)
    v = sub.add_parser('voice'); v.add_argument('segments'); v.add_argument('outdir')
    v.add_argument('--engine', default='say', choices=['elevenlabs', 'say', 'command']); v.add_argument('--voice'); v.add_argument('--lang')
    v.add_argument('--model'); v.add_argument('--cmd'); v.add_argument('--format')
    v.add_argument('--max-tempo', type=float, default=1.12); v.add_argument('--min-tempo', type=float, default=0.9)
    v.add_argument('--fill', action='store_true', help='slow short clips (to min-tempo) to fill their slot')
    v.add_argument('--max-shift', type=float, default=0.6); v.add_argument('--force', action='store_true')
    w = sub.add_parser('words'); w.add_argument('dub'); w.add_argument('out'); w.add_argument('--lang', required=True)
    w.add_argument('--segments'); w.add_argument('--model', default='small')
    m = sub.add_parser('mix'); m.add_argument('original'); m.add_argument('dub'); m.add_argument('out')
    m.add_argument('--separate', action='store_true'); m.add_argument('--voice-ref'); m.add_argument('--root')
    m.add_argument('--lufs', type=float, default=-14.0); m.add_argument('--extend', action='store_true', help='plan: lengthen the mix to the dub')
    a = ap.parse_args()
    return {'prepare': cmd_prepare, 'voice': cmd_voice, 'words': cmd_words, 'mix': cmd_mix}[a.command](a) or 0


if __name__ == '__main__':
    sys.exit(main())
