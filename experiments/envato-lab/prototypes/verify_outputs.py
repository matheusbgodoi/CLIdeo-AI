"""Decode delivered movies and build time-sampled contact sheets + QA evidence."""
import argparse
import hashlib
import io
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw


def verify(root):
    reports=[]
    report_path=root/'analise'/'qa-results.json'
    previous={r['file']:r for r in json.loads(report_path.read_text())} if report_path.exists() else {}
    paths=sorted((root/'demos').glob('*.mp4')) + sorted((root/'fontes'/'ae-renders').glob('*.mp4'))
    sheets=root/'analise'/'qa';sheets.mkdir(parents=True,exist_ok=True)
    for path in paths:
        relative=path.relative_to(root).as_posix()
        sha=hashlib.sha256(path.read_bytes()).hexdigest()
        cached=previous.get(relative)
        if cached and cached['sha256']==sha and (sheets/f'{path.stem}.jpg').exists():
            reports.append(cached)
            print(f'UNCHANGED, prior full decode verified: {path.name}',flush=True)
            continue
        probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))
        duration=float(probe['format']['duration']);video=next(s for s in probe['streams'] if s['codec_type']=='video')
        subprocess.run(['ffmpeg','-v','error','-i',str(path),'-f','null','-'],check=True,capture_output=True)
        sheet=Image.new('RGB',(1000,400),'#272a2d');draw=ImageDraw.Draw(sheet); hashes=[]
        for i,part in enumerate([.08,.25,.5,.75,.92]):
            raw=subprocess.check_output(['ffmpeg','-v','error','-ss',str(part*duration),'-i',str(path),'-frames:v','1','-vf','scale=200:356:force_original_aspect_ratio=decrease','-f','image2pipe','-c:v','png','-'])
            im=Image.open(io.BytesIO(raw)).convert('RGB');sheet.paste(im,(i*200,25));draw.text((i*200+5,5),f'{part*duration:.2f}s',fill='white');hashes.append(hashlib.sha256(im.tobytes()).hexdigest())
        sheet.save(sheets/f'{path.stem}.jpg',quality=90)
        subprocess.run(['ffmpeg','-v','error','-y','-ss',str(duration*.5),'-i',str(path),'-frames:v','1',str(path.with_suffix('.jpg'))],check=True)
        reports.append({'file':path.relative_to(root).as_posix(),'sha256':sha,'duration':duration,'width':video['width'],'height':video['height'],'fps':video['avg_frame_rate'],'codec':video['codec_name'],'pix_fmt':video['pix_fmt'],'audio':any(s['codec_type']=='audio' for s in probe['streams']),'full_decode':'passed','distinct_sampled_frames':len(set(hashes))})
        print(f'OK {path.name}',flush=True)
    (root/'analise'/'qa-results.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2))
    return reports

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('root',type=Path);verify(parser.parse_args().root)
