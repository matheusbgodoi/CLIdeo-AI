#!/usr/bin/env python3
"""Render approved motion specs with Pillow/FFmpeg; never mixes audio or runs a browser."""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

# paths.mjs may choose isolated Python; explicitly load only this shipped sibling module.
sys.path.insert(0,str(Path(__file__).resolve().parent))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('spec',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--check',action='store_true',help='Validate layout and content without writing media')
    parser.add_argument('--frame',type=int,help='Render one exact zero-based frame instead of an MP4')
    parser.add_argument('--still',type=Path,help='PNG destination; requires --frame')
    args=parser.parse_args()
    try:
        from motion_frames import MotionScene
        scene=MotionScene(json.loads(args.spec.read_text(encoding='utf8')))
        if (args.frame is None)!=(args.still is None):raise ValueError('--frame and --still must be supplied together')
        if args.frame is not None:scene.frame(args.frame)
        if args.check:
            print(json.dumps({'status':'OK','effect':scene.effect,'width':scene.spec['width'],'height':scene.spec['height'],'frames':scene.spec['frames'],'slot':scene.slot}))
            return
        destination=args.still or args.output
        if destination.resolve()==args.spec.resolve():raise ValueError('Output must not overwrite the input spec')
        if destination.suffix.lower()!=('.png' if args.still else '.mp4'):raise ValueError('Use .png for still output or .mp4 for video output')
        events_path=destination.with_suffix('.events.json')
        if events_path.resolve()==args.spec.resolve():raise ValueError('Events sidecar must not overwrite the input spec')
        destination.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='.clideo-motion-',dir=destination.parent) as temporary:
            target=Path(temporary)/destination.name
            if args.still:
                scene.frame(args.frame).save(target,format='PNG')
            else:
                ffmpeg=shutil.which('ffmpeg')
                if not ffmpeg:raise RuntimeError('ffmpeg was not found on PATH; install FFmpeg before rendering motion')
                command=[ffmpeg,'-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{scene.spec["width"]}x{scene.spec["height"]}','-framerate',str(scene.spec['fps']),'-i','pipe:0','-an','-c:v','libx264','-threads','2','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
                with (Path(temporary)/'ffmpeg.log').open('w+b') as log:
                    process=subprocess.Popen(command,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=log)
                    try:
                        for index in range(scene.spec['frames']):process.stdin.write(scene.frame(index).tobytes())
                        process.stdin.close();result=process.wait()
                    except BaseException:
                        try:process.stdin.close()
                        except OSError:pass  # Preserve the original pipe error while closing this owned child.
                        if process.poll() is None:process.terminate()
                        process.wait()
                        log.seek(0);error=log.read().decode(errors='replace')
                        if error:print(error,file=sys.stderr)
                        raise
                    if result:
                        log.seek(0);raise RuntimeError('FFmpeg failed: '+log.read().decode(errors='replace'))
            events_temp=Path(temporary)/'events.json';events_temp.write_text(json.dumps(scene.events(),ensure_ascii=False,indent=2),encoding='utf8')
            os.replace(target,destination);os.replace(events_temp,events_path)
        print(json.dumps({'status':'OK','effect':scene.effect,'output':str(destination),'events':str(events_path),'frames':1 if args.still else scene.spec['frames'],'duration':scene.spec['duration']}))
    except (ValueError,RuntimeError,OSError,ImportError) as error:
        print(f'motion: {error}',file=sys.stderr)
        sys.exit(2)

if __name__=='__main__':main()
