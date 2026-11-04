#!/usr/bin/env python3
"""Reproduce five native review samples in private copies; no live AE session reuse."""
import argparse,hashlib,io,json,shutil,subprocess,tempfile,zipfile
from pathlib import Path

JOBS=[
 {'id':'AE-01-search-bar','source':'Search Bar-RadiantFX-Ae/After Effects/Search Bar 4K-RadiantFX.aep','comp':'Search Bar 4K 04','end':149,'assets':'Assets'},
 {'id':'AE-02-countdown','source':'countdown-and-timer-2026-02-06-03-10-10-utc/2. Main File/Countdown & Timer.aep','comp':'Scene 3','end':149,'assets':'(Footage)'},
 {'id':'AE-03-neon-check','source':'text-animation-2026-02-06-03-20-47-utc/After Effects/Text Animation.aep','comp':'Big Titles_Lower Thirds 1','end':91},
 {'id':'AE-04-tiktok-comments','source':'comments-2026-02-06-04-13-58-utc.zip','member':'Comments/After Effects/Comments.aep','comp':'03. TikTok Comments','end':149},
 {'id':'AE-05-text-animator','source':'MOGRT_Text Animator Pro.mogrt','member':'project.aegraphic','nested_member':'Text Animator Pro.aep','comp':'Text Animator Pro','end':149},
]
def digest(path):
 h=hashlib.sha256()
 with path.open('rb') as f:
  for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
 return h.hexdigest()
def prepare(root,job,dest):
 original=root/job['source'];project=dest/'source.aep'
 if 'member' in job:
  with zipfile.ZipFile(original) as z:data=z.read(job['member'])
  if 'nested_member' in job:
   with zipfile.ZipFile(io.BytesIO(data)) as z:data=z.read(job['nested_member'])
  project.write_bytes(data)
 else:
  shutil.copy2(original,project)
  if 'assets' in job:shutil.copytree(original.parent/job['assets'],dest/job['assets'])
 return original,project

def render(root,review,aerender):
 output=review/'fontes'/'ae-renders';logs=review/'fontes'/'ae-logs'
 output.mkdir(parents=True,exist_ok=True);logs.mkdir(parents=True,exist_ok=True)
 collisions=[output/(j['id']+'.mp4') for j in JOBS if (output/(j['id']+'.mp4')).exists()]
 if collisions:raise FileExistsError('Use a new review directory; existing review files are preserved: '+str(collisions[0]))
 records=[]
 for job in JOBS:
  # The context owns this fresh directory and removes only its own copies after the child exits.
  with tempfile.TemporaryDirectory(prefix='clideo-envato-ae-') as temporary:
   original,project=prepare(root,job,Path(temporary));source_sha=digest(original)
   target=output/(job['id']+'.mp4');log=logs/(job['id']+'.log')
   command=[str(aerender),'-project',str(project),'-comp',job['comp'],'-s','0','-e',str(job['end']),'-renderSettings','Resolution: Half','-output',str(target),'-mem_usage','20','40','-mfr','ON','25','-close','DO_NOT_SAVE_CHANGES']
   with log.open('w') as stream:
    result=subprocess.run(command,stdout=stream,stderr=subprocess.STDOUT,check=False)
   if result.returncode or not target.exists():raise RuntimeError(f'{job["id"]} failed; see {log}')
   subprocess.run(['ffmpeg','-v','error','-i',str(target),'-f','null','-'],check=True)
   probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_name,codec_type,width,height,r_frame_rate,nb_frames','-of','json',str(target)]))
   if digest(original)!=source_sha:raise RuntimeError('Source changed during rendering: '+str(original))
   records.append({'id':job['id'],'source':job['source'],'member':job.get('member'),'nested_member':job.get('nested_member'),'source_sha256':source_sha,'project_copy_sha256':digest(project),'comp':job['comp'],'review_frames':[0,job['end']],'render_settings':{'resolution':'Half','reuse_live_instance':False,'close':'DO_NOT_SAVE_CHANGES'},'file':'ae-renders/'+target.name,'sha256':digest(target),'probe':probe,'warnings':[line for line in log.read_text(errors='replace').splitlines() if 'WARNING' in line or 'ERROR' in line],'status':'native AE selected composition, not complete template fidelity audit'})
   (output/'manifest.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
   print(job['id'],flush=True)
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);parser.add_argument('review_root',type=Path);parser.add_argument('--aerender',type=Path,default=Path('/Applications/Adobe After Effects 2026/aerender'))
 args=parser.parse_args();render(args.source,args.review_root,args.aerender)
