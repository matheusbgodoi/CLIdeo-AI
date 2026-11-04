"""Experimental native drawing kit. Original code; no reference pixels required."""
from functools import lru_cache
from pathlib import Path
import math
import os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

cv2.setNumThreads(1)

WIDTH, HEIGHT, FPS = 1920, 1080, 24
INK=(9,6,11); PAPER=(242,239,243); CREAM=(252,249,236)
BLUE=(52,45,223); YELLOW=(247,197,11)
FONT=Path(os.environ.get('CLIDEO_NOIR_FONT',str(Path.home()/'Library/Fonts/Montserrat-Black.ttf'))).expanduser()

def ease(x):
    x=max(0,min(1,x)); return x*x*(3-2*x)

def out(x):
    return 1-(1-max(0,min(1,x)))**3

def rng(key):
    return np.random.default_rng(int(key)%4294967295)

@lru_cache(maxsize=512)
def glyph_mask(letter, height=128):
    font=ImageFont.truetype(str(FONT),180)
    box=font.getbbox(letter)
    mask=Image.new('L',(box[2]-box[0]+16,box[3]-box[1]+16))
    ImageDraw.Draw(mask).text((8-box[0],8-box[1]),letter,font=font,fill=255,stroke_width=4)
    mask=mask.crop(mask.getbbox())
    # Preserve each letter's baseline-relative height and compressed, heavy silhouette.
    target=height if letter in 'bdfhkltABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' else round(height*.80)
    return mask.resize((round(mask.width*target/mask.height),target),Image.Resampling.LANCZOS)

class Canvas:
    def __init__(self, frame, width=WIDTH, height=HEIGHT):
        self.source_frame=frame; self.frame=frame//2*2; self.t=self.frame/FPS
        self.im=Image.new('RGB',(WIDTH,HEIGHT),INK)
        self.d=ImageDraw.Draw(self.im)
        self.width=width;self.height=height
    def poly(self,points,color): self.d.polygon([(round(x),round(y)) for x,y in points], fill=color)
    def line(self,points,color=PAPER,width=2): self.d.line([(round(x),round(y)) for x,y in points],fill=color,width=max(1,round(width)),joint='curve')
    def circle(self,x,y,r,color=PAPER,width=2): self.d.ellipse((x-r,y-r,x+r,y+r),outline=color,width=width)
    def star(self,x,y,r,color=PAPER,rotation=0,inner=.12):
        pts=[]
        for i in range(8):
            a=i*math.pi/4+rotation; rr=r if i%2==0 else r*inner
            pts.append((x+math.cos(a)*rr,y+math.sin(a)*rr))
        self.poly(pts,color)
    def glyph(self,ch,x,y,height=128,color=PAPER,angle=0,scale=1):
        mask=glyph_mask(ch,height)
        # Ragged paper edge: seeded displacement, independent of evaluation order.
        arr=np.asarray(mask)
        yy,xx=np.indices(arr.shape,dtype=np.float32)
        rough=rng(ord(ch)+self.frame//2*83).normal(0,.68,arr.shape).astype(np.float32)
        mask=Image.fromarray(cv2.remap(arr,xx+rough,yy+rough*.75,cv2.INTER_LINEAR))
        if scale!=1: mask=mask.resize((max(1,round(mask.width*scale)),max(1,round(mask.height*scale))),Image.Resampling.BICUBIC)
        if angle: mask=mask.rotate(angle,Image.Resampling.BICUBIC,expand=True)
        self.im.paste(color,(round(x-mask.width/2),round(y-mask.height/2)),mask)
        return mask.width
    def text(self,text,x=960,y=540,height=128,color=PAPER,spacing=1):
        widths=[glyph_mask(ch,height).width for ch in text]
        cursor=x-(sum(widths)+spacing*(len(text)-1))/2
        for ch,w in zip(text,widths):
            self.glyph(ch,cursor+w/2,y+(height-glyph_mask(ch,height).height)/2,height,color)
            cursor+=w+spacing
    def bolt(self,x,y,size=1,color=YELLOW):
        points=[(-260,20),(-198,-30),(-158,10),(-60,-72),(9,0),(84,-42),(130,38),(207,-20),(256,30),(211,9),(139,78),(79,3),(8,48),(-60,-22),(-159,47),(-200,-6)]
        self.poly([(x+a*size,y+b*size) for a,b in points],color)
    def finish(self):
        a=np.asarray(self.im).astype(np.float32)
        # Measured source: grain holds briefly then changes; white fills remain clean.
        paper=paper_grain(self.source_frame//4)
        if self.source_frame%4==3:
            paper=paper*.10+paper_grain(self.source_frame//4+1)*.90
        luminance=a.mean(axis=2)
        material=np.clip((75-luminance)/65,0,1)
        # Dark stock carries fine grain; illuminated paper has broad, near-clean tone.
        white=np.clip((luminance-190)/45,0,1)
        broad=cv2.GaussianBlur(paper,(0,0),8)*10
        fixed_noise=paper*3.45*material + (broad*.9+paper*.065)*(1-material)
        moving=rng(83000+(self.source_frame if self.source_frame>=184 else self.frame//2)).normal(0,.11,a.shape[:2]).astype(np.float32)
        a=np.rint(np.clip(a+(fixed_noise+moving*material+white*1.8)[:,:,None],0,255)).astype(np.uint8)
        im=Image.fromarray(a)
        if self.width!=WIDTH: im=im.resize((self.width,self.height),Image.Resampling.LANCZOS)
        return im

@lru_cache(maxsize=3)
def paper_grain(step):
    random=rng(6657+step*997)
    fine=random.normal(0,1,(718,1276)).astype(np.float32)
    # Compensate the source-sized grain for the resampling/codec's vertical softening.
    kernel=np.array([[0,-.09,0],[.015,1.15,.015],[0,-.09,0]],np.float32)
    fine=cv2.filter2D(fine,-1,kernel)
    fine/=max(float(fine.std()),1e-6)
    medium=cv2.resize(random.normal(0,1,(180,320)).astype(np.float32),(1276,718),interpolation=cv2.INTER_CUBIC)
    field=fine*.87+medium*.24
    return cv2.resize(field,(WIDTH,HEIGHT),interpolation=cv2.INTER_CUBIC)
