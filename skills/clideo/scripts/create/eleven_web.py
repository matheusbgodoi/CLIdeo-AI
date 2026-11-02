"""eleven_web.py --voice "Name - Description" --text script.txt --out DIR [--v4] [--wait 40]
Generate an ElevenLabs take on the elevenlabs.io WEBSITE in the user's own logged-in Safari (macOS), then download it
through the API history. Use it when the plan's API access does not reach the voice the user wants (e.g. Free plans
cannot use Voice Library voices through the API, but the website can). The user's plan terms apply to the result
(Free = no commercial licence, attribution required) — say so in the hand-off.

Needs: macOS Safari with Develop ▸ "Allow JavaScript from Apple Events" on; the user logged in at elevenlabs.io; an API
key in $ELEVENLABS_API_KEY or ~/.config/elevenlabs/api_key (only to read /v1/history). Runs in the elevenlabs tab only,
never in the user's other tabs. Spends the user's characters: confirm the text first, generate once, check it.
Selectors were observed on the site in Nov 2026 (Tiptap editor for v4); if the site changed, inspect and adapt."""
import argparse, json, os, subprocess, time, urllib.request
ap = argparse.ArgumentParser(); ap.add_argument('--voice', required=True); ap.add_argument('--text', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--v4', action='store_true', help='switch the page to Eleven v4 if the welcome dialog offers it'); ap.add_argument('--wait', type=float, default=40)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
KEY = os.environ.get('ELEVENLABS_API_KEY') or open(os.path.expanduser('~/.config/elevenlabs/api_key')).read().strip()
URL = 'https://elevenlabs.io/app/speech-synthesis/text-to-speech'

def osa(script):
    r = subprocess.run(['osascript', '-'], input=script, capture_output=True, text=True)
    if r.returncode: raise SystemExit('osascript: ' + r.stderr.strip())
    return r.stdout.strip()
def js(code):   # run only in the elevenlabs.io tab (exact origin), never in the user's other tabs
    guarded = "(location.origin==='https://elevenlabs.io'&&location.pathname.startsWith('/app'))?(" + code + "):'WRONG_ORIGIN'"
    r = osa(f'''tell application "Safari"
  repeat with w in windows
    repeat with t in tabs of w
      if URL of t starts with "https://elevenlabs.io/app" then return do JavaScript {json.dumps(guarded)} in t
    end repeat
  end repeat
  return "NO_TAB"
end tell''')
    if r == 'WRONG_ORIGIN': raise SystemExit('the matched tab is not on https://elevenlabs.io — stopped')
    return r
def api(path):
    return urllib.request.urlopen(urllib.request.Request('https://api.elevenlabs.io' + path, headers={'xi-api-key': KEY}))

if js('1') == 'NO_TAB':
    osa(f'tell application "Safari" to make new document with properties {{URL:"{URL}"}}'); time.sleep(7)
if a.v4: js("(()=>{const b=document.querySelector('[data-testid=v4-welcome-dialog-switch]');if(b)b.click();return !!b})()"); time.sleep(2)
# voice: open the picker, search, click the matching "Select <voice>" button
js("document.querySelector('[data-testid=tts-voice-selector]').click()"); time.sleep(1.5)
js("""(()=>{const i=[...document.querySelectorAll('input')].find(x=>x.offsetParent&&x.type!=='checkbox'&&x.type!=='range');
 const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,%s);i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()""" % json.dumps(a.voice.split(' - ')[0]))
for _ in range(10):
    time.sleep(1.5)
    r = js("""(()=>{const b=[...document.querySelectorAll('button[aria-label]')].find(b=>b.getAttribute('aria-label').endsWith(%s)&&/^(Select|Selecionar|Seleccionar)/.test(b.getAttribute('aria-label')));if(!b)return 'wait';b.click();return 'ok'})()""" % json.dumps(a.voice))
    if r == 'ok': break
else: raise SystemExit(f'voice not found in the picker: {a.voice}')
time.sleep(2)
cur = js("(document.querySelector('[data-testid=tts-voice-selector]')||{}).innerText||''")
if a.voice.split(' - ')[0] not in cur: raise SystemExit(f'voice not selected (page shows: {cur})')
# text: Tiptap (v4) via execCommand so the editor state updates; plain textarea otherwise
text = ' '.join(open(a.text).read().split())
r = js("""(()=>{const ed=document.querySelector('.tiptap.ProseMirror');if(ed){const tgt=ed.querySelector('[data-node-view-content] div,[data-node-view-content] p,p')||ed;
 ed.focus();const r=document.createRange();r.selectNodeContents(tgt);const s=getSelection();s.removeAllRanges();s.addRange(r);return 'tiptap '+document.execCommand('insertText',false,%s)}
 const a=document.querySelector('[data-testid=tts-editor]');a.focus();a.select();return 'textarea '+document.execCommand('insertText',false,%s)})()""" % (json.dumps(text), json.dumps(text)))
time.sleep(1)
seen = js("(()=>{const e=document.querySelector('.tiptap.ProseMirror')||document.querySelector('[data-testid=tts-editor]');return (e.value||e.innerText)})()")
if text[:40] not in ' '.join(seen.split()): raise SystemExit('the text did not reach the editor; nothing generated')
t0 = int(time.time()) - 5
js("document.querySelector('[data-testid=tts-generate]').click()"); print('generating…', r)
deadline = time.time() + a.wait + len(text) / 8
while time.time() < deadline:
    time.sleep(5)
    items = [h for h in json.load(api('/v1/history?page_size=6'))['history'] if h['date_unix'] >= t0]
    if items: time.sleep(4); items = [h for h in json.load(api('/v1/history?page_size=6'))['history'] if h['date_unix'] >= t0]; break
else: raise SystemExit('no new history item; check the page')
for h in items:
    f = os.path.join(a.out, f"take_{h['model_id']}_{h['history_item_id'][:6]}.mp3")
    open(f, 'wb').write(api(f"/v1/history/{h['history_item_id']}/audio").read()); print('saved', f)
print('Transcribe each take (align.py prints the recognised text) and let the user pick by ear.')
