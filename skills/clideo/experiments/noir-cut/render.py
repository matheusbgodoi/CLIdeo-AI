#!/usr/bin/env python3
"""Render the experimental style without browser automation."""
import argparse
import json
from pathlib import Path
import subprocess
from scenes import main_scene
from kit import FPS

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--word',default='matheus');p.add_argument('--scene',choices=['title','demo'],default='title')
    p.add_argument('--out',type=Path,required=True);p.add_argument('--width',type=int,default=1920)
    p.add_argument('--frames',type=int,default=341);p.add_argument('--still',type=float)
    a=p.parse_args()
    if not a.word or not a.word.isascii() or not a.word.isalnum() or len(a.word)>24: p.error('word must contain 1–24 ASCII letters or digits, without spaces')
    if a.width<320 or a.width%32: p.error('width must be a multiple of 32, at least 320')
    if a.frames<=0:p.error('frames must be positive')
    scene=main_scene
    if a.scene=='demo':
        from usecases import demo_scene
        scene=demo_scene
    a.out.parent.mkdir(parents=True,exist_ok=True)
    if a.still is not None:
        scene(round(a.still*FPS),a.word,a.width).save(a.out);return
    cmd=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{a.width}x{a.width*9//16}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(a.out)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        last=None
        for frame in range(a.frames):
            if frame%2==0 or frame==137 or frame>=184:last=scene(frame,a.word,a.width).tobytes()
            proc.stdin.write(last)
            if frame%48==0:print(f'{frame}/{a.frames}',flush=True)
        proc.stdin.close()
        if proc.wait()!=0:raise RuntimeError('ffmpeg encoding failed')
    except BaseException:
        proc.kill();proc.wait();raise
    print(json.dumps({'frames':a.frames,'fps':FPS,'duration':a.frames/FPS,'output':str(a.out)}))
if __name__=='__main__':main()
