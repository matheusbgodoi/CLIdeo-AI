"""tts.py --text script.txt --out take.mp3 [--engine elevenlabs|say|command] [options]
Narration takes for create mode. Always transcribe the result (`clideo create align` prints what it heard).

elevenlabs (API; key in $ELEVENLABS_API_KEY or ~/.config/elevenlabs/api_key, never printed)
  --voice "Name" or a voice id   --model eleven_v4 | eleven_multilingual_v2 | eleven_v3 | eleven_flash_v2_5 …
  --list                         the voices this key can use (premade + My Voices), with ids
  --stability .5 --similarity .75 --speed 1.0 (non-v4 models)   --format mp3_44100_128 | pcm_48000 …
  v4 models go through Text to Dialogue (inputs + settings); the others through Text to Speech.
  Free plans: Voice Library voices are refused by the API → use `clideo create eleven_web` (the website).
say (macOS, free, robotic) — timing drafts only: --voice "Luciana" (`say -v '?'` lists voices)
command — any local TTS: --cmd 'my-tts --in {text} --out {out}' ({text} = a text file, {out} = the output path);
  install local engines only when the user asks, one model on the GPU at a time."""
import argparse, json, os, shlex, subprocess, sys, tempfile, urllib.error, urllib.request
ap = argparse.ArgumentParser(); ap.add_argument('--text'); ap.add_argument('--out'); ap.add_argument('--engine', default='elevenlabs', choices=['elevenlabs', 'say', 'command'])
ap.add_argument('--voice'); ap.add_argument('--model', default='eleven_v4'); ap.add_argument('--list', action='store_true')
ap.add_argument('--stability', type=float, default=.5); ap.add_argument('--similarity', type=float, default=.75); ap.add_argument('--speed', type=float, default=1.0)
ap.add_argument('--format', default='mp3_44100_128'); ap.add_argument('--lang', help='language_code hint (e.g. pt)'); ap.add_argument('--cmd')
a = ap.parse_args()

def key():
    k = os.environ.get('ELEVENLABS_API_KEY') or (open(os.path.expanduser('~/.config/elevenlabs/api_key')).read().strip() if os.path.exists(os.path.expanduser('~/.config/elevenlabs/api_key')) else '')
    if not k: sys.exit('no ElevenLabs key: set ELEVENLABS_API_KEY or ~/.config/elevenlabs/api_key (chmod 600)')
    return k
def api(path, body=None):
    req = urllib.request.Request('https://api.elevenlabs.io' + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'xi-api-key': key(), 'Content-Type': 'application/json'})
    try: return urllib.request.urlopen(req, timeout=300).read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors='replace')[:400]
        hint = ' → this voice needs a paid plan through the API; use `clideo create eleven_web` (website) or a premade voice' if 'free_users_not_allowed' in detail or 'paid_plan_required' in detail else ''
        sys.exit(f'ElevenLabs {e.code}: {detail}{hint}')
def voices(): return json.loads(api('/v2/voices?page_size=100')).get('voices', [])
def voice_id(v):
    if not v: sys.exit('--voice is required')
    if len(v) >= 18 and ' ' not in v: return v
    for x in voices():
        if x['name'].lower().startswith(v.lower()): return x['voice_id']
    sys.exit(f'voice "{v}" not among this key\'s voices (--list); library voices: add them to My Voices first or use eleven_web')

if a.engine == 'elevenlabs' and a.list:
    for x in voices(): print(f"{x['voice_id']}  {x['name']}  [{x.get('category', '')}]")
    sys.exit(0)
if not a.text or not a.out: sys.exit('--text and --out are required')
text = ' '.join(open(a.text).read().split()) if a.engine != 'command' else None
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
if a.engine == 'elevenlabs':
    vid = voice_id(a.voice)
    if a.model.startswith('eleven_v4'):
        body = {'inputs': [{'text': text, 'voice_id': vid}], 'model_id': a.model, 'settings': {'stability': a.stability}}
        if a.lang: body['language_code'] = a.lang
        audio = api(f'/v1/text-to-dialogue?output_format={a.format}', body)
    else:
        body = {'text': text, 'model_id': a.model, 'voice_settings': {'stability': a.stability, 'similarity_boost': a.similarity, 'speed': a.speed}}
        if a.lang: body['language_code'] = a.lang
        audio = api(f'/v1/text-to-speech/{vid}?output_format={a.format}', body)
    if a.format.startswith('pcm_'):   # raw PCM → WAV
        sr = a.format.split('_')[1]; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', sr, '-ac', '1', '-i', '-', a.out], input=audio, check=True)
    else: open(a.out, 'wb').write(audio)
elif a.engine == 'say':
    aiff = tempfile.mktemp(suffix='.aiff'); subprocess.run(['say'] + (['-v', a.voice] if a.voice else []) + ['-o', aiff, text], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', aiff, '-ar', '48000', a.out], check=True)
else:
    if not a.cmd: sys.exit('--cmd is required with --engine command')
    subprocess.run(shlex.split(a.cmd.format(text=shlex.quote(os.path.abspath(a.text)), out=shlex.quote(os.path.abspath(a.out)))), check=True)
d = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.out], capture_output=True, text=True).stdout.strip()
print(f'{a.out} ({d} s) — now: clideo create align {a.out} {a.text} words.json --lang pt')
