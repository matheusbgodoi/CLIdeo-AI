"""Illustrated pose reconstruction from measured vector trajectories, with new grain."""
from functools import lru_cache
import gzip,json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image,ImageDraw
from kit import INK,rng

@lru_cache(maxsize=1)
def profile():
    with gzip.open(Path(__file__).parent/'motion-profile.json.gz','rt') as file:return json.load(file)

@lru_cache(maxsize=1)
def radial_grid():
    y,x=np.indices((1080,1920),dtype=np.float32)
    return np.sqrt(((x-960)/1.5047)**2+((y-540)/1.5042)**2)

def draw_motion(c):
    pose=profile()['poses'][min(c.frame//2,62)]
    background=np.asarray(c.im).copy()
    # Independently synthesized continuous optical grain, calibrated to radial CDF.
    radius=radial_grid()
    samples=np.array(pose['halo'])
    low=np.interp(radius,samples[:,0],samples[:,1],right=7)
    high=np.interp(radius,samples[:,0],samples[:,2],right=7)
    spread=np.maximum(high-low,0)
    sigma=spread/.90972
    mean=low+sigma*.38532
    random=rng(19441+c.frame//2)
    grain=random.normal(0,1,(718,1276)).astype(np.float32)
    grain=cv2.filter2D(grain,-1,np.array([[0,-.06,0],[.035,1.05,.035],[0,-.06,0]],np.float32))
    grain/=max(float(grain.std()),1e-6)
    grain=cv2.resize(grain,(1920,1080),interpolation=cv2.INTER_CUBIC)
    # Amplification offsets source→master→encoded-view resampling, not the radial mean.
    brightness=np.clip(mean-6+grain*sigma*1.35,7,246)
    active=np.clip((spread-2)/8,0,1)
    glow=brightness[:,:,None]*np.array([1,.995,.96])
    background=(background*(1-active[:,:,None])+glow*active[:,:,None]).astype(np.uint8)
    for layer in pose['layers']:
        mask=np.zeros((1080,1920),np.uint8)
        for shape in layer['shapes']:
            vertices=np.asarray(shape['outline'],dtype=np.float32)*[1920/1276,1080/718]
            cv2.fillPoly(mask,[np.rint(vertices*16).astype(np.int32)],255,lineType=cv2.LINE_AA,shift=4)
            for hole in shape['holes']:
                vertices=np.asarray(hole,dtype=np.float32)*[1920/1276,1080/718]
                cv2.fillPoly(mask,[np.rint(vertices*16).astype(np.int32)],0,lineType=cv2.LINE_AA,shift=4)
        alpha=mask.astype(np.float32)/255
        color=np.array(layer['color'],np.float32)
        # Quantized neutral fragments encode the old noisy halo, not distinct rays.
        # Remove them only where the measured halo has a genuine tonal spread.
        if color.max()-color.min()<20 and color.mean()<210:
            alpha*=1-active

        background=(background*(1-alpha[:,:,None])+color*alpha[:,:,None]).astype(np.uint8)
    c.im=Image.fromarray(background);c.d=ImageDraw.Draw(c.im)
