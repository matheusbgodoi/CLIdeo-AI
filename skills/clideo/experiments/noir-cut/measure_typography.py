"""Measure local reference title contours; calibration only, never a render dependency.

python measure_typography.py reference.mp4 typography-poses.json.gz
python measure_typography.py reference/frames typography-poses.json.gz --epsilon .3

A frame directory must contain frame-0001.png for zero-based frame 0. The default
phase boundaries describe the supplied study. They are not inferred for new films.
Only vector coordinates, hole flags and provenance hashes enter the output.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import cv2
import numpy as np

ANALYSIS_SIZE=(1276,718)

def reference_frames(source,start,end):
    """Yield source frames without writing an intermediate image sequence."""
    if source.is_dir():
        for frame in range(start,end+1):
            path=source/f'frame-{frame+1:04d}.png'
            image=cv2.imread(str(path))
            if image is None:raise ValueError(f'Missing or unreadable frame: {path}')
            yield frame,image
        return
    capture=cv2.VideoCapture(str(source))
    if not capture.isOpened():raise ValueError(f'Cannot open reference: {source}')
    try:
        capture.set(cv2.CAP_PROP_POS_FRAMES,start)
        for frame in range(start,end+1):
            ok,image=capture.read()
            if not ok:raise ValueError(f'Reference ended before requested frame {frame}')
            yield frame,image
    finally:capture.release()

def measure_frame(image,frame,epsilon,dark_until):
    """Color masks omit the dark stage and small background flecks/film grain."""
    image=cv2.resize(image,ANALYSIS_SIZE,interpolation=cv2.INTER_AREA)
    rgb=image[:,:,::-1].astype(float)
    red,green,blue=rgb[:,:,0],rgb[:,:,1],rgb[:,:,2]
    chroma=rgb.max(2)-rgb.min(2)
    colors={'paper':(rgb.mean(2)>148)&(chroma<85),
            'blue':(blue>95)&(blue>red*1.55)&(blue>green*1.20),
            'yellow':(red>110)&(green>70)&(blue<green*.65)&(red>blue*1.4)}
    if frame<dark_until:
        colors.pop('paper');colors={'ink':(rgb.max(2)<110),**colors}
    layers={}
    for name,binary in colors.items():
        mask=binary.astype('uint8')*255
        if frame<dark_until:
            mask[:180]=0;mask[520:]=0;mask[:,:470]=0;mask[:,810:]=0
        else:
            mask[:130]=0;mask[610:]=0
            if frame<308:mask[:,:260]=0;mask[:,1110:]=0
        count,labels,stats,centers=cv2.connectedComponentsWithStats(mask)
        clean=np.zeros_like(mask)
        for i in range(1,count):
            _,_,width,height,area=stats[i]
            if area<8 or (area<28 and max(width,height)<9):continue
            if frame<126 and name=='ink' and (area>28000 or not 540<centers[i][0]<750 or not 260<centers[i][1]<440):continue
            clean[labels==i]=255
        contours,hierarchy=cv2.findContours(clean,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
        paths=[]
        if hierarchy is not None:
            for i,contour in enumerate(contours):
                if cv2.contourArea(contour)<3:continue
                points=cv2.approxPolyDP(contour,epsilon,True).reshape(-1,2)
                if len(points)>=3:paths.append({'hole':bool(hierarchy[0,i,3]>=0),'p':points.tolist()})
        layers[name]=paths
    return layers

def measure(source,start=122,end=340,epsilon=.3,dark_until=137):
    if not 0<=start<=end:raise ValueError('Require 0 <= start <= end')
    if not 0<epsilon<=3:raise ValueError('epsilon must be greater than 0 and no more than 3 pixels')
    measured={};digest=hashlib.sha256();original_size=None
    for frame,image in reference_frames(source,start,end):
        height,width=image.shape[:2]
        if abs(width/height-16/9)>.03:raise ValueError('This title calibration expects a landscape 16:9 reference')
        original_size=[width,height]
        digest.update(image.tobytes())
        measured[str(frame)]=measure_frame(image,frame,epsilon,dark_until)
    return {'format':1,'sourceSize':list(ANALYSIS_SIZE),'originalSize':original_size,
            'outputSize':[1920,1080],'sourceFrames':[start,end],'epsilonSourcePx':epsilon,
            'minimumComponentAreaSourcePx':8,'decodedFrameSequenceSha256':digest.hexdigest(),
            'type':'measured source-contour reconstruction, not independent original shape design',
            'textureData':False,'sourceRasterUsedAtRuntime':False,'frames':measured}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path,help='Reference video or frame directory')
    parser.add_argument('output',type=Path,help='Output .json.gz vector profile')
    parser.add_argument('--start',type=int,default=122);parser.add_argument('--end',type=int,default=340)
    parser.add_argument('--dark-until',type=int,default=137,help='First frame on the dark stage')
    parser.add_argument('--epsilon',type=float,default=.3,help='Contour simplification tolerance in normalized source pixels')
    args=parser.parse_args()
    profile=measure(args.source,args.start,args.end,args.epsilon,args.dark_until)
    payload=json.dumps(profile,separators=(',',':')).encode('utf-8')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_bytes(gzip.compress(payload,mtime=0))
    vertices=sum(len(path['p']) for frame in profile['frames'].values() for paths in frame.values() for path in paths)
    print(json.dumps({'frames':len(profile['frames']),'vertices':vertices,'compressedBytes':args.output.stat().st_size,'epsilon':args.epsilon}))

if __name__=='__main__':main()
