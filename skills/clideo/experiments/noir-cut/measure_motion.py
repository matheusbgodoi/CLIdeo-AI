"""Measure illustrated poses as sparse vector contours; no raster media is embedded."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import cv2
import numpy as np

LAYERS = [
    ('charcoal', 19, [25, 22, 26]), ('graphite', 36, [48, 44, 47]),
    ('silver', 70, [97, 94, 91]), ('light', 130, [174, 171, 163]),
    ('blue-dark', 38, [24, 21, 86]), ('blue-mid', 100, [40, 33, 168]),
    ('blue', 175, [52, 45, 223]), ('yellow-dark', 65, [113, 84, 5]),
    ('yellow-mid', 140, [197, 154, 9]), ('yellow', 205, [247, 197, 11]),
    ('ivory', 205, [242, 239, 225]), ('paper', 242, [252, 250, 238]),
]

def contour_layer(mask, min_area):
    contours, hierarchy = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None: return []
    result=[]
    for index,contour in enumerate(contours):
        if hierarchy[0,index,3] >= 0 or cv2.contourArea(contour) < min_area: continue
        polygon=cv2.approxPolyDP(contour,.35,True).reshape(-1,2)
        if len(polygon)<3: continue
        holes=[];child=hierarchy[0,index,2]
        while child>=0:
            if cv2.contourArea(contours[child])>1:
                hole=cv2.approxPolyDP(contours[child],.35,True).reshape(-1,2)
                if len(hole)>=3: holes.append(hole.tolist())
            child=hierarchy[0,child,0]
        result.append({'outline':polygon.tolist(),'holes':holes})
    return result

def reference_frames(path):
    """Yield every second pose only from the calibration's supported media format."""
    capture=cv2.VideoCapture(str(path))
    try:
        if not capture.isOpened():
            raise ValueError(f'Cannot open reference: {path}')
        size=(int(capture.get(cv2.CAP_PROP_FRAME_WIDTH)),int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT)))
        if size!=(1276,718):
            raise ValueError('Motion calibration requires a 1276x718 reference')
        fps=capture.get(cv2.CAP_PROP_FPS)
        if not np.isfinite(fps) or abs(fps-24)>.001:
            raise ValueError('Motion calibration requires a 24 fps reference')
        for frame in range(125):
            ok,bgr=capture.read()
            if not ok:
                raise ValueError(f'Reference ended at frame {frame}; calibration requires frame 124')
            if bgr.shape[:2]!=(718,1276):
                raise ValueError('Every decoded reference frame must be 1276x718')
            if frame%2==0:
                yield frame,bgr
    finally:
        capture.release()


def measure(path):
    poses=[]
    for frame,bgr in reference_frames(path):
        rgb=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB)
        soft=cv2.GaussianBlur(rgb,(3,3),.4).astype(np.float32)
        red,green,blue=soft[:,:,0],soft[:,:,1],soft[:,:,2]
        white=(np.max(soft,axis=2)-np.min(soft,axis=2)<50)
        bright=np.min(soft,axis=2)
        layers=[]
        for name,threshold,color in LAYERS:
            if name.startswith('blue'):selected=(blue>threshold)&(blue>red*1.45)&(blue>green*1.18)
            elif name.startswith('yellow'):selected=(red>threshold)&(green>45)&(blue<red*.66)&(red>green*.9)
            else:selected=white&(bright>threshold)
            family='blue' if name.startswith('blue') else ('yellow' if name.startswith('yellow') else 'gray')
            family_layers=[entry for entry in LAYERS if ('blue' if entry[0].startswith('blue') else ('yellow' if entry[0].startswith('yellow') else 'gray'))==family]
            next_levels=[entry[1] for entry in family_layers if entry[1]>threshold]
            upper=min(next_levels) if next_levels else 256
            channel=blue if family=='blue' else (red if family=='yellow' else bright)
            band=selected & (channel<upper)
            if np.count_nonzero(band)>5: color=np.rint(np.median(soft[band],axis=0)).astype(int).tolist()
            shapes=contour_layer(selected.astype(np.uint8)*255,3)
            layers.append({'name':name,'color':color,'shapes':shapes})
        # Granular glow is reconstructed separately from its radial intensity envelope.
        yy,xx=np.indices(rgb.shape[:2]);radius=np.sqrt((xx-638)**2+(yy-359)**2)
        luminance=rgb.mean(axis=2)
        halo=[]
        for r in range(0,321,8):
            region=(radius>=r)&(radius<r+8)
            values=luminance[region]
            # Lower quantiles reject solid star rays while retaining grain spread.
            halo.append([r,float(np.percentile(values,35)),float(np.percentile(values,70))])
        poses.append({'frame':frame,'layers':layers,'halo':halo})
    return {'format':'noir-cut-vector-poses-v2','sourceSize':[1276,718],'fps':24,'poseStep':2,
            'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),
            'method':'Thresholded illustrated contour coordinates, simplified at0.35source px; new procedural grain at render. No source rasters or audio samples.', 'poses':poses}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);parser.add_argument('out',type=Path)
    args=parser.parse_args(); data=measure(args.source)
    with gzip.open(args.out,'wt') as file:json.dump(data,file,separators=(',',':'))
    print(json.dumps({'poses':len(data['poses']),'bytes':args.out.stat().st_size,'shapes':sum(len(l['shapes']) for p in data['poses'] for l in p['layers'])}))
if __name__=='__main__':main()
