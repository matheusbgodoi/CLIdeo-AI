#!/usr/bin/env python3
"""Build source contact sheets from local tutorials, preserving source identity."""
from pathlib import Path
import argparse,subprocess,json,hashlib
from PIL import Image,ImageDraw,ImageFont
SOURCES={
 'search-bar':'Search Bar-RadiantFX-Ae/Help/Tutorial-Search Bar-Radiantfx-Ae.mp4',
 'search-screen':'search-screen-pro-typing-animation-2026-02-06-03-08-36-utc/Tutorial/Tutorial.mp4',
 'whatsapp':'WhatsApp Text Message Pro/Help Files/Video Tutorials/How to build a Message Conversation.mp4',
 'whatsapp-csv':'WhatsApp Text Message Pro/Help Files/Video Tutorials/How to customize the CSV driven template.mp4',
 'countdown':'countdown-and-timer-2026-02-06-03-10-10-utc/1. Help Documentation/Help.mov',
 'paper':'Paper Transitions/Help/Video Tutorial.mp4',
 'typewriter':'Typewriter/Tutorial/Tutorial.mp4',
 'text-animation':'text-animation-2026-02-06-03-20-47-utc/Help/Tutorial.mp4',
 'vintage-paper':'vintage paper transitions/Tutorial.mp4',
 'ai-text':'AI text intro/Help/Help.mp4',
 'phone-mail':'phone-mail-ui-2026-02-06-03-16-46-utc/Help/Tutorial.mp4',
 'instagram-follow':'instagram-follow-element-2026-02-06-02-50-45-utc/Help/Video Tutorial.mp4'
}
def build(root,out):
 out.mkdir(parents=True,exist_ok=True);records=[]
 for name,relative in SOURCES.items():
  p=root/relative
  if not p.exists():continue
  try:
   probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','json',str(p)]));duration=float(probe['format']['duration'])
   sheet=Image.new('RGB',(1280,1120),'#141821');d=ImageDraw.Draw(sheet);d.text((12,8),name,fill='white')
   times=[duration*x for x in [.02,.12,.3,.5,.7,.9]]
   for i,t in enumerate(times):
    temp=out/(name+f'-{i}.jpg')
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',str(p),'-frames:v','1','-vf','scale=640:350:force_original_aspect_ratio=decrease,pad=640:350:(ow-iw)/2:(oh-ih)/2','-q:v','3',str(temp)],check=True)
    sheet.paste(Image.open(temp),(i%2*640,40+i//2*360));d.text((i%2*640+8,40+i//2*360+3),f'{t:.2f}s',fill='#e6ff76');temp.unlink()
   dest=out/(name+'.jpg');sheet.save(dest,quality=90);records.append({'id':name,'source':relative,'duration':duration,'sample_seconds':times,'sheet':dest.name,'evidence':'Tutorial samples; editing interface may obscure output; no claim of complete template render.'});print(name,flush=True)
  except Exception as e:records.append({'id':name,'source':relative,'error':str(e)});print(name,e,flush=True)
 (out/'source-sheets.json').write_text(json.dumps(records,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();build(a.source,a.output)
