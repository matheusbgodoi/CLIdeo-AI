"""Experimental cut-paper typography, measured frame chronology and original deformation.
The seven study glyphs are simplified contour geometry measured from the supplied
reference (frame 308), not raster textures. Other characters use the installed
font. No reference file is opened at render time. A style study, not approved API.
"""
from functools import lru_cache
import math
import cv2
import numpy as np
from PIL import Image, ImageDraw
from kit import INK, PAPER, CREAM, BLUE, YELLOW, glyph_mask, ease, out

STUDY_GLYPHS = {'m': {'w': 106, 'h': 67, 'baseline': 68, 'paths': [{'hole': False, 'points': [[0, 2], [0, 11], [1, 12], [0, 15], [1, 16], [0, 17], [0, 21], [1, 22], [0, 25], [1, 27], [0, 28], [0, 31], [1, 32], [1, 38], [0, 39], [0, 54], [1, 55], [0, 57], [1, 58], [0, 59], [1, 60], [0, 61], [0, 66], [22, 66], [23, 65], [30, 66], [30, 59], [31, 58], [30, 57], [31, 55], [30, 52], [31, 49], [30, 47], [31, 45], [30, 44], [30, 41], [31, 40], [31, 34], [30, 31], [33, 27], [36, 27], [39, 31], [39, 42], [38, 43], [38, 62], [39, 63], [39, 66], [67, 66], [67, 29], [70, 27], [72, 27], [75, 30], [75, 66], [105, 66], [105, 37], [104, 36], [105, 35], [105, 22], [104, 21], [105, 20], [104, 18], [105, 16], [102, 10], [102, 8], [98, 4], [95, 3], [93, 1], [79, 0], [71, 3], [67, 8], [65, 8], [60, 3], [56, 1], [44, 0], [43, 1], [36, 2], [32, 5], [30, 8], [29, 8], [27, 5], [27, 2], [26, 1], [2, 1]]}]}, 'a': {'w': 67, 'h': 68, 'baseline': 68, 'paths': [{'hole': False, 'points': [[2, 7], [2, 34], [6, 33], [9, 31], [22, 30], [23, 29], [28, 30], [31, 33], [30, 35], [21, 35], [20, 36], [16, 36], [15, 37], [8, 38], [2, 43], [0, 47], [0, 58], [3, 63], [10, 67], [23, 67], [24, 66], [27, 66], [37, 61], [40, 65], [44, 67], [56, 67], [66, 63], [66, 39], [63, 37], [64, 35], [64, 18], [61, 11], [55, 5], [53, 5], [51, 3], [45, 2], [44, 1], [39, 1], [38, 0], [37, 1], [34, 0], [31, 0], [30, 1], [28, 0], [27, 1], [25, 0], [24, 1], [18, 1], [17, 2], [10, 3]]}, {'hole': True, 'points': [[32, 37], [34, 39], [34, 43], [31, 46], [29, 46], [26, 43], [26, 40], [28, 38]]}]}, 't': {'w': 51, 'h': 79, 'baseline': 79, 'paths': [{'hole': False, 'points': [[15, 0], [15, 2], [10, 9], [5, 13], [0, 15], [0, 42], [3, 42], [5, 44], [4, 51], [5, 52], [5, 63], [7, 69], [10, 73], [13, 75], [22, 78], [38, 78], [39, 77], [46, 76], [49, 74], [49, 71], [50, 70], [49, 68], [50, 66], [49, 64], [50, 63], [49, 62], [50, 59], [50, 54], [49, 52], [50, 50], [45, 48], [44, 49], [40, 47], [40, 43], [41, 42], [49, 42], [49, 34], [50, 33], [50, 28], [49, 27], [49, 24], [50, 23], [49, 21], [50, 19], [49, 18], [50, 17], [50, 13], [49, 12], [43, 12], [41, 9], [41, 1], [42, 0]]}]}, 'h': {'w': 70, 'h': 83, 'baseline': 84, 'paths': [{'hole': False, 'points': [[1, 0], [0, 2], [1, 5], [1, 19], [0, 20], [1, 21], [1, 31], [0, 32], [1, 33], [1, 48], [0, 49], [0, 67], [1, 68], [0, 77], [1, 79], [0, 80], [1, 81], [0, 82], [31, 82], [31, 50], [30, 49], [33, 43], [36, 43], [38, 45], [39, 48], [38, 49], [39, 51], [38, 53], [39, 54], [39, 64], [38, 65], [39, 66], [39, 82], [69, 82], [69, 37], [68, 36], [68, 31], [64, 22], [57, 17], [47, 17], [46, 16], [43, 16], [38, 18], [32, 23], [31, 21], [32, 20], [32, 13], [33, 12], [32, 10], [33, 9], [32, 8], [32, 4], [33, 3], [32, 1], [33, 0], [8, 0], [7, 1], [6, 0]]}]}, 'e': {'w': 64, 'h': 68, 'baseline': 68, 'paths': [{'hole': False, 'points': [[7, 8], [3, 14], [2, 20], [1, 21], [1, 25], [0, 26], [0, 41], [1, 42], [1, 47], [5, 56], [11, 62], [17, 65], [25, 66], [26, 67], [44, 67], [45, 66], [56, 65], [61, 63], [61, 43], [54, 43], [53, 44], [52, 43], [51, 44], [34, 44], [32, 42], [32, 39], [33, 38], [63, 38], [63, 20], [61, 17], [61, 14], [58, 8], [51, 3], [49, 3], [46, 1], [39, 1], [38, 0], [24, 0], [23, 1], [16, 2]]}, {'hole': True, 'points': [[33, 25], [36, 25], [39, 28], [39, 33], [38, 34], [31, 34], [30, 33], [30, 28]]}]}, 'u': {'w': 70, 'h': 67, 'baseline': 67, 'paths': [{'hole': False, 'points': [[0, 0], [0, 6], [1, 7], [0, 8], [0, 33], [1, 34], [0, 36], [0, 51], [5, 61], [12, 65], [15, 65], [16, 66], [27, 66], [33, 64], [39, 57], [41, 59], [41, 64], [42, 65], [68, 65], [68, 46], [69, 45], [68, 43], [68, 32], [69, 31], [68, 29], [69, 28], [69, 18], [68, 17], [69, 16], [68, 13], [69, 12], [69, 0], [50, 0], [49, 1], [47, 0], [39, 0], [38, 2], [39, 3], [38, 38], [36, 40], [33, 40], [30, 37], [30, 31], [31, 30], [31, 23], [30, 22], [31, 21], [30, 19], [31, 17], [30, 16], [30, 9], [31, 7], [30, 5], [31, 4], [31, 0], [25, 0], [24, 1], [22, 0]]}]}, 's': {'w': 59, 'h': 68, 'baseline': 68, 'paths': [{'hole': False, 'points': [[7, 5], [1, 12], [1, 16], [0, 17], [0, 27], [1, 30], [5, 35], [14, 39], [23, 40], [24, 43], [22, 45], [21, 44], [18, 45], [17, 44], [10, 44], [1, 41], [1, 61], [0, 63], [3, 65], [8, 65], [9, 66], [14, 66], [15, 67], [34, 67], [35, 66], [37, 67], [38, 66], [43, 66], [48, 64], [50, 62], [52, 62], [56, 58], [58, 54], [58, 43], [56, 38], [55, 38], [54, 36], [47, 33], [37, 32], [34, 30], [34, 28], [35, 27], [45, 27], [46, 28], [56, 29], [57, 30], [57, 27], [56, 26], [56, 18], [57, 17], [57, 12], [56, 11], [57, 10], [57, 4], [53, 2], [48, 2], [47, 1], [46, 2], [45, 1], [36, 1], [35, 0], [31, 0], [30, 1], [28, 0], [27, 1], [26, 0], [24, 1], [22, 0], [21, 1], [16, 1]]}]}}

def _lerp_keys(frame, keys):
    """Piecewise measured poses; frame coordinates, no speculative spring motion."""
    if frame <= keys[0][0]: return np.asarray(keys[0][1:], dtype=float)
    for left, right in zip(keys, keys[1:]):
        if frame <= right[0]:
            p=ease((frame-left[0])/(right[0]-left[0]))
            return np.asarray(left[1:])*(1-p)+np.asarray(right[1:])*p
    return np.asarray(keys[-1][1:], dtype=float)

@lru_cache(maxsize=128)
def _mask(ch):
    if ch not in STUDY_GLYPHS:
        return glyph_mask(ch,128).copy()
    data=STUDY_GLYPHS[ch]; scale=1.505; pad=5
    image=Image.new('L',(round(data['w']*scale)+pad*2,round(data['h']*scale)+pad*2))
    draw=ImageDraw.Draw(image)
    for path in sorted(data['paths'],key=lambda p:p['hole']):
        draw.polygon([(x*scale+pad,y*scale+pad) for x,y in path['points']], fill=0 if path['hole'] else 255)
    return image

def _deform(ch, frame, sx=1, sy=1, bend=0, shear=0, outline=False):
    mask=_mask(ch); original=np.asarray(mask)
    yy,xx=np.indices(original.shape,dtype=np.float32)
    h,w=original.shape; phase=math.floor(frame/2)
    # Broad displacement changes the actual silhouette and its counters; the fine
    # edge term only boils at subpixel scale. It is not a rigid rotated glyph.
    edge=.45*np.sin(yy*.17+phase*1.83)+.22*np.cos(xx*.31+phase*2.9)
    dx=bend*np.sin((yy/h)*math.pi*1.5+phase*.37)+shear*(yy-h/2)
    dy=bend*.45*np.sin(xx/w*math.pi*2+phase*.27)
    arr=cv2.remap(original,xx+dx+edge,yy+dy+edge*.6,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    if outline:
        arr=cv2.subtract(cv2.dilate(arr,np.ones((3,3),np.uint8)),cv2.erode(arr,np.ones((3,3),np.uint8)))
    return Image.fromarray(arr).resize((max(1,round(w*sx)),max(1,round(h*sy))),Image.Resampling.BICUBIC)

def _glyph(c,ch,x,y,frame,color=PAPER,sx=1,sy=1,angle=0,bend=.35,shear=0,outline=False,slice_shift=0):
    mask=_deform(ch,frame,sx,sy,bend,shear,outline)
    if slice_shift:
        cut=round(mask.height*.55)
        a=Image.new('L',(mask.width+abs(round(slice_shift))*2,mask.height))
        off=abs(round(slice_shift));a.paste(mask.crop((0,0,mask.width,cut)),(off+round(slice_shift),0));a.paste(mask.crop((0,cut,mask.width,mask.height)),(off-round(slice_shift),cut));mask=a
    if angle:mask=mask.rotate(angle,Image.Resampling.BICUBIC,expand=True)
    c.im.paste(color,(round(x-mask.width/2),round(y-mask.height/2)),mask)

@lru_cache(maxsize=64)
def _layout(word):
    widths=[_mask(ch).width-10 for ch in word]
    max_width=787 if len(word)<=7 else 1250
    scale=min(1,max_width/max(1,sum(widths)+9*(len(word)-1)))
    total=(sum(widths)+9*(len(word)-1))*scale
    cursor=960-total/2; result=[]
    for ch,w in zip(word,widths):
        height=_mask(ch).height-10
        result.append((ch,cursor+w*scale/2,600-height*scale/2,scale))
        cursor+=(w+9)*scale
    return tuple(result)

def _tile(c,x,y,w,h,frame,angle=-5,scale=1):
    phase=frame//2
    # Independently redrawn four corners give a paper cut, not a rotating rectangle.
    corners=[(-.50,-.47),(.48,-.56),(.53,.45),(-.52,.53)]
    a=math.radians(-angle)
    points=[]
    for i,(xx,yy) in enumerate(corners):
        xx=xx*w*scale+math.sin(phase*1.7+i*2.8)*1.25
        yy=yy*h*scale+math.cos(phase*1.3+i*2.1)*1.6
        points.append((x+xx*math.cos(a)-yy*math.sin(a),y+xx*math.sin(a)+yy*math.cos(a)))
    c.poly(points,YELLOW)

def _flower(c,x,y,frame,scale=1,color=BLUE):
    # A growing stem on the h, five irregular petals, then a shrink back to type.
    c.line([(x,y+56*scale),(x+3*scale,y+20*scale),(x-5*scale,y-26*scale)],color,4*scale)
    c.poly([(x,y+30*scale),(x-26*scale,y+13*scale),(x-25*scale,y+29*scale),(x,y+39*scale)],color)
    c.poly([(x+2*scale,y+10*scale),(x+26*scale,y-1*scale),(x+22*scale,y+16*scale),(x+2*scale,y+23*scale)],color)
    for i in range(5):
        a=i*math.tau/5+frame*.01
        px=x+math.cos(a)*13*scale;py=y-30*scale+math.sin(a)*13*scale
        c.d.ellipse((px-10*scale,py-11*scale,px+10*scale,py+11*scale),fill=color)
    c.d.ellipse((x-3*scale,y-33*scale,x+3*scale,y-27*scale),fill=YELLOW)

def _smile(c,x,y,frame,radius):
    points=[]
    for i in range(73):
        a=i/72*math.tau;rad=radius*(1+.045*math.sin(a*3+frame*.24))
        points.append((x+math.cos(a)*rad,y+math.sin(a)*rad*.92))
    c.line(points,YELLOW,3.8)
    for dx in [-.27,.24]:c.d.ellipse((x+dx*radius-3,y-radius*.25-4,x+dx*radius+3,y-radius*.25+4),fill=YELLOW)
    smile=[(x+radius*.42*math.cos(a),y+radius*.14+radius*.40*math.sin(a)) for a in np.linspace(.15,math.pi-.15,25)]
    c.line(smile,YELLOW,3.5)

def _accent(c,ch,x,y,frame,s=1):
    w=(_mask(ch).width-10)*s;h=(_mask(ch).height-10)*s
    if frame<221 or 248<=frame<269:
        _tile(c,x,y,w+15,h+20,frame,angle=0)
        _glyph(c,ch,x,y,frame,INK,sx=s,sy=s,bend=.65)
    elif frame<248:
        # Tile first grows as its cutout shrinks; the cutout then changes ink and
        # bursts out as a blue organic glyph. These key poses follow the source.
        poses=[(221,1.35,.92,-32,0),(224,1.52,.52,-37,0),(227,1.25,.40,-25,1),(230,.58,.64,0,2),(232,.55,.65,0,2),(233,0,1.65,-24,2),(236,0,1.78,-30,2),(239,0,1.37,-22,2),(241,0,1.28,-16,2),(242,1.14,.68,-35,2),(244,1.04,.66,-28,2),(245,.9,.62,-8,1),(247,.94,.75,-2,1)]
        tile,gs,ang,col=next(pose[1:] for pose in reversed(poses) if frame>=pose[0])
        if tile>.01:_tile(c,x,y,w+15,h+20,frame,angle=ang,scale=tile)
        color=INK if col<.5 else PAPER if col<1.5 else BLUE
        _glyph(c,ch,x,y,frame,color,sx=s*gs,sy=s*gs,angle=ang*.55,bend=2.6 if tile<.1 else 1.1,shear=.025*math.sin(frame))
    elif frame<273:
        q=out((frame-269)/3)
        if frame<272:_tile(c,x,y,w+15,h+20,frame,angle=-20,scale=1-q*.70)
        _glyph(c,ch,x,y,frame,INK if frame<272 else PAPER,sx=s*(1-.6*q),sy=s*(1-.6*q),bend=2)
    elif frame<283:
        _glyph(c,ch,x,y,frame,PAPER,sx=s*.72,sy=s*.78,bend=3)
        _smile(c,x,y,frame,54*s)
    elif frame<295:
        _glyph(c,ch,x,y,frame,PAPER,sx=s,sy=s,bend=.7)
        if frame>=284:
            p=min(1,(frame-283)/9);pts=[]
            for i in range(95):
                a=-math.pi/2+i/94*(math.tau*(.8+1.8*p));r=(1-i/105)*49*s
                pts.append((x+math.cos(a)*r,y+math.sin(a)*r))
            c.line(pts,YELLOW,3.2)
    elif frame==296:
        return
    elif 297<=frame<=301:
        if ch=='a':
            # Independently drawn cursive a replaces the block shape, including its counter.
            pts=[(x-42*s,y+24*s),(x-34*s,y+4*s),(x-14*s,y-20*s),(x+9*s,y-31*s),(x+24*s,y-24*s),(x+14*s,y-4*s),(x-7*s,y+18*s),(x-30*s,y+29*s),(x-40*s,y+23*s)]
            c.line(pts,YELLOW,12*s)
            c.line([(x+24*s,y-20*s),(x+9*s,y+18*s),(x+18*s,y+29*s),(x+35*s,y+25*s)],YELLOW,12*s)
        else:_glyph(c,ch,x,y,frame,YELLOW,sx=s*.9,sy=s*.95,bend=7,shear=-.20)
    elif frame<304:
        _glyph(c,ch,x,y,frame,PAPER,sx=s*.35,sy=s*.35,bend=.7)
    else:
        _glyph(c,ch,x,y,frame,PAPER,sx=s,sy=s,bend=.35)

def _draw_intro_parametric(c,t,word='matheus'):
    frame=round(t*24);frame=frame//2*2 if frame<137 else frame;ch=(word or 'm')[0]
    x,y,sx,sy,angle=_lerp_keys(frame,[(122,960,540,.22,.22,12),(124,960,540,1.18,1.48,-68),(126,960,540,1.28,1.27,4),(128,956,540,1.40,1.38,26),(130,956,540,1.40,1.36,31),(132,956,540,1.35,1.31,30),(134,960,542,.88,.83,28),(136,960,545,.58,.65,29),(137,960,545,.58,.65,29),(138,960,548,.90,.95,-31),(140,950,550,.92,.98,-30),(142,900,545,.94,.96,-16),(143,880,550,.98,1,-7)])
    if frame<=137:
        for dx,dy,rot,col in [(-17,2,-11,BLUE),(-2,-6,-5,YELLOW),(4,3,0,INK if frame<137 else PAPER)]:
            _glyph(c,ch,x+dx,y+dy,frame,col,sx=sx,sy=sy,angle=angle+rot,bend=1.8)
        if frame>=136 and len(word)>1:
            _glyph(c,word[1],x+42,y+9,frame,INK if frame<137 else PAPER,sx=.92,sy=.96,angle=19,bend=2.2)
    else:
        _glyph(c,ch,x-30,y,frame,PAPER,sx=sx,sy=sy,angle=angle,bend=2)
        if len(word)>1:_glyph(c,word[1],x+103,y+9,frame,PAPER,sx=1.18,sy=1.18,angle=27,bend=3)
        if frame>=142:_glyph(c,ch,x-20,y+3,frame,YELLOW,sx=sx,sy=sy,angle=angle-9,bend=3)
        if frame>=142:_glyph(c,ch,x-33,y-3,frame,PAPER,sx=sx,sy=sy,angle=angle,bend=2)


def _render_title_parametric(c,t,word='matheus'):
    word=word or 'matheus';frame=round(t*24);frame=frame//2*2 if frame<184 else frame;layout=_layout(word)
    accent=min(1,len(word)-1)
    for i,(ch,x,y,s) in enumerate(layout):
        sx=sy=s;angle=0;bend=.35;outline=False;col=PAPER;sliced=0
        if frame<184:
            if i<2:
                dx=_lerp_keys(frame,[(144,117),(146,50),(148,26),(150,13),(154,3),(156,0)])[0]
                x+=dx
                if i==1:angle=_lerp_keys(frame,[(144,24),(146,7),(148,8),(150,-20),(154,0),(158,0)])[0]
            elif i==2:
                if frame<146:continue
                dy,stretch,squash=_lerp_keys(frame,[(146,-63,1.70,.78),(148,34,1.05,1),(150,69,1.02,1.05),(152,73,.94,1.09),(154,49,1.23,.88),(156,3,1.02,1),(158,0,1,1)])
                y+=dy;sy*=stretch;sx*=squash;bend=2.5
            elif i==3:
                if frame<154:continue
                dy,stretch=_lerp_keys(frame,[(154,310,.75),(156,20,1.10),(158,0,1),(160,0,1)])
                y+=dy;sy*=stretch;bend=2
            elif i==4:
                if frame<146:continue
                if frame<158:
                    dotx,doty,rr=_lerp_keys(frame,[(146,950,282,20),(148,1050,327,29),(150,1085,364,33),(152,1090,405,30),(154,1097,465,24),(156,1094,544,17)])
                    for off,col0 in [(0,BLUE),(6,YELLOW),(12,PAPER)]:c.d.ellipse((dotx-rr,doty-rr+off,dotx+rr,doty+rr+off),fill=col0)
                    continue
                angle=_lerp_keys(frame,[(158,18),(160,23),(162,-12),(164,12),(166,-24),(170,0)])[0];bend=2.7
                if frame<164:sliced=6
                if frame in [162,163,166,167]:outline=True
            else:
                arrival=162+(i-5)*0
                if frame<arrival:continue
                x+=_lerp_keys(frame,[(arrival,28 if i==5 else 126),(164,10 if i==5 else 56),(168,0),(170,0)])[0]
                if i==5 and frame<170:col=BLUE if frame<166 else YELLOW;sliced=7
                if i==6 and frame<170:col=BLUE if frame>=166 else PAPER
            if i==0 and 174<=frame<176:outline=True
        if i==accent and frame>=160:
            if frame<184:
                if frame<162:_tile(c,x,y,85*s,130*s,frame,-30,.85)
                elif frame<170:
                    _tile(c,x,y,120*s,130*s,frame,angle=_lerp_keys(frame,[(162,-25),(164,-32),(167,28),(169,10)])[0],scale=1.1)
                    _glyph(c,ch,x,y,frame,INK,sx=s*1.1,sy=s*1.1,angle=10,bend=3)
                elif frame<178:
                    _glyph(c,ch,x,y,frame,INK,sx=s*1.13,sy=s*1.15,bend=2)
                    _glyph(c,ch,x,y,frame,YELLOW,sx=s*1.13,sy=s*1.15,bend=2,outline=True)
                else:_accent(c,ch,x,y,184,s)
            else:_accent(c,ch,x,y,frame,s)
        else:_glyph(c,ch,x,y,frame,col,sx=sx,sy=sy,angle=angle,bend=bend,outline=outline,slice_shift=sliced)
    # Construction details belong to their letters, then leave before the quiet hold.
    if 148<=frame<160 and len(layout)>1:
        _,x,y,s=layout[1]
        for i in range(3):c.star(x+(i-1)*24,y-32+i*18,(25-i*6)*min(1,(frame-147)/3),YELLOW,rotation=frame*.06+i)
    if 160<=frame<184 and len(layout)>3:
        _,x,y,s=layout[3];q=min(1,(frame-158)/4)*(1-ease((frame-178)/6))
        _flower(c,x-2,y+2,frame,q,BLUE if frame<168 or frame>=170 else PAPER)
    if 158<=frame<166 and len(layout)>4:
        _,x,y,s=layout[4]
        for i in range(7):
            a=i*math.tau/7+frame*.02;r=64
            c.line([(x+math.cos(a)*r*.65,y+math.sin(a)*r*.65),(x+math.cos(a)*r,y+math.sin(a)*r)],YELLOW,5)
    if 162<=frame<174 and len(layout)>5:
        _,x,y,s=layout[5];pts=[]
        for k in range(65):
            a=k/64*math.tau;pts.append((x+math.cos(a)*86,y-38+math.sin(a)*13))
        c.line(pts,PAPER,1.8)
    if 178<=frame<200 and len(layout)>5:
        _,x,y,s=layout[5];r=20*(1-ease((frame-190)/10))
        c.star(x,y-81,r,PAPER,rotation=frame*.09)
    if 308<=frame<=314:
        tip=_lerp_keys(frame,[(308,450),(310,680),(312,1280),(314,1540)])[0]
        c.line([(450,544),(tip,544)],YELLOW,2)
        if frame>=314:c.poly([(540,540),(1390,540),(1390,549),(540,549)],INK)


def _draw_exit_parametric(c,t,word='matheus'):
    frame=round(t*24)
    if frame<321:
        if frame<319:
            _render_title_parametric(c,314/24,word)
            tip=_lerp_keys(frame,[(315,650),(316,740),(317,1060),(318,1390)])[0]
            c.d.rectangle((520,450,tip,650),fill=INK)
            c.poly([(500,540),(1440,540),(1440,551),(500,551)],INK)
        x0,length,amplitude=_lerp_keys(frame,[(315,550,210,38),(316,550,290,48),(317,550,810,65),(318,550,810,65),(319,900,660,61),(320,900,660,61),(321,1540,20,3)])
        # Broad zigzag cutouts grow from the slicing line, then travel out right.
        peaks=[(0,.1),(.09,-.55),(.15,.42),(.39,-.9),(.57,.55),(.76,-.64),(.81,.94),(.96,-.35),(1,.1)]
        spine=[(x0+length*a,543+amplitude*b) for a,b in peaks]
        if frame<317:
            # The leading paper shard appears first; the whole zigzag is not
            # squeezed into a miniature copy of itself.
            c.poly([(x0,560),(x0+104,492),(x0+135,571),(x0+62,546)],BLUE)
            c.poly([(x0-6,562),(x0+101,483),(x0+124,564),(x0+65,536)],YELLOW)
            return
        widths=[1,9,15,31,29,35,22,10,1]
        for dx,dy,col in [(17,10,BLUE),(0,0,YELLOW)]:
            edges=[]
            for sign in [-1,1]:
                side=[]
                for i,(p0,p1) in enumerate(zip(spine,spine[1:])):
                    dist=math.hypot(p1[0]-p0[0],p1[1]-p0[1]);steps=max(2,round(dist/4))
                    for k in range(steps):
                        u=k/steps;xx=p0[0]*(1-u)+p1[0]*u;yy=p0[1]*(1-u)+p1[1]*u
                        w=widths[i]*(1-u)+widths[i+1]*u
                        edge=1.2*math.sin(k*2.3+i*5+frame//2)+.65*math.sin(k*1.1+i)
                        side.append((xx+dx,yy+dy+sign*(w*.65+edge)))
                edges.append(side)
            c.poly(edges[0]+edges[1][::-1],col)
    elif frame<323:
        c.line([(1479,538),(1497,558)],YELLOW,5)
    elif frame<336:
        r=_lerp_keys(frame,[(323,30),(325,39),(329,32),(331,31),(333,16),(335,2)])[0]
        c.star(1495,548,r,PAPER,rotation=frame*.11,inner=.12)


@lru_cache(maxsize=1)
def _reference_poses():
    import gzip
    import json
    from pathlib import Path
    with gzip.open(Path(__file__).with_name("typography-poses.json.gz"), "rt", encoding="utf-8") as source:
        return json.load(source)["frames"]

def _draw_reference_pose(c,t):
    """Measured contour calibration. No photographs, video frames, or textures."""
    frame=max(122,min(340,round(t*24)))
    palette={"ink":(39,38,40),"paper":PAPER,"blue":BLUE,"yellow":YELLOW}
    for name,paths in _reference_poses()[str(frame)].items():
        if not paths:continue
        # One even-odd fill preserves islands nested inside another contour's
        # hole (for example the yellow eyes inside the yellow face ring).
        polygons=[np.round(np.asarray(path["p"])*[3840/1276,2160/718]).astype(np.int32) for path in paths]
        coverage=np.zeros((2160,3840),dtype=np.uint8)
        cv2.fillPoly(coverage,polygons,255)
        # OpenCV contours follow pixel centers. Restore the half-pixel border
        # before antialiasing; otherwise touching color bands acquire dark seams.
        coverage=cv2.dilate(coverage,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
        coverage=cv2.GaussianBlur(coverage,(0,0),1.0)
        mask=Image.fromarray(coverage).resize((1920,1080),Image.Resampling.LANCZOS)
        c.im.paste(palette[name],(0,0),mask)

def draw_intro_letter(c,t,word='matheus'):
    if word.lower()=='matheus':_draw_reference_pose(c,t)
    else:_draw_intro_parametric(c,t,word)

def render_title(c,t,word='matheus'):
    if word.lower()=='matheus':_draw_reference_pose(c,t)
    else:_render_title_parametric(c,t,word)

def draw_exit(c,t,word='matheus'):
    if word.lower()=='matheus':_draw_reference_pose(c,t)
    else:_draw_exit_parametric(c,t,word)
