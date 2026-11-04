#!/usr/bin/env python3
"""Probe and fully decode declared review videos; write observed validation results."""
import argparse
import concurrent.futures
import json
from pathlib import Path
import subprocess


def validate(path, stream="video"):
    record={'path':str(path)}
    try:
        probe=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate','-of','json',str(path)],capture_output=True,text=True,timeout=30)
        record['probe_exit']=probe.returncode
        record['probe']=json.loads(probe.stdout) if probe.returncode==0 else {'error':probe.stderr}
        decode=subprocess.run(['ffmpeg','-v','error','-threads','1','-i',str(path),'-map','0:a:0' if stream=='audio' else '0:v:0','-vn' if stream=='audio' else '-an','-f','null','-'],capture_output=True,text=True,timeout=90)
        record['decode_exit']=decode.returncode
        record['decode_errors']=decode.stderr.strip()
        record['ok']=probe.returncode==0 and decode.returncode==0 and not record['decode_errors']
    except (OSError,subprocess.TimeoutExpired,ValueError) as error:
        record['ok']=False;record['error']=str(error)
    return record


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--media-root',type=Path)
    parser.add_argument('--stream',choices=['video','audio'],default='video')
    args=parser.parse_args()
    manifest=json.loads(args.manifest.read_text()); rows=manifest if isinstance(manifest,list) else manifest['audio' if args.stream=='audio' else 'previews']
    root=args.media_root or args.manifest.parent
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(lambda p:validate(p,args.stream),(root/r['file'] for r in rows)))
    report={'method':f'ffprobe container/stream metadata and FFmpeg full {args.stream}-stream decode; not a perceptual audio review.','files':len(results),'passed':sum(r['ok'] for r in results),'failed':sum(not r['ok'] for r in results),'results':results}
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps({k:v for k,v in report.items() if k!='results'},indent=2))
    if report['failed']:raise SystemExit(1)

if __name__=='__main__':main()
