"""Caos vira caminho: an original continuous paper-thread story (experimental).

Geometry advances on twos. One strand unwinds, becomes a path, folds into a
cocoon, tears into a bird, and gathers into the word ``possível``. No media input.
"""
from functools import lru_cache
import math
import cv2
import numpy as np
from PIL import Image, ImageDraw
from kit import Canvas, INK, PAPER, CREAM, BLUE, YELLOW, ease, out, rng, glyph_mask

DURATION_FRAMES = 480
DURATION_SECONDS = 20
STORY_CUES = [
    (0.0, 'thread appears'), (3.0, 'knot begins unwinding'),
    (6.0, 'ribbon finds a rising path'), (8.8, 'path coils inward'),
    (9.75, 'silence: cocoon holds'), (10.75, 'paper tears: bird opens'),
    (11.5, 'first complete wing stroke'), (14.75, 'bird becomes paper stars'),
    (16.25, 'constellation connects'), (17.25, 'stars morph into possível'),
    (18.5, 'word lands'), (19.5, 'return to a changed spark'),
]


def blend(a, b, amount):
    return np.asarray(a) * (1 - amount) + np.asarray(b) * amount


def resample(points, count=401, closed=False):
    points = np.asarray(points, dtype=float)
    if closed:
        points = np.vstack([points, points[:1]])
    distances = np.concatenate(([0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))))
    sample = np.linspace(0, distances[-1], count, endpoint=not closed)
    return np.column_stack([np.interp(sample, distances, points[:, axis]) for axis in range(2)])


def smooth_path(points, count=401):
    """Catmull-Rom path through narrative anchors, resampled by arc length."""
    points = np.asarray(points, dtype=float)
    padded = np.vstack([points[0], points, points[-1]])
    curve = []
    for i in range(1, len(padded) - 2):
        p0, p1, p2, p3 = padded[i-1:i+3]
        for u in np.linspace(0, 1, 32, endpoint=False):
            curve.append(.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u*u*u))
    return resample(curve + [points[-1]], count)


def ribbon(c, points, width, color, key=13):
    """Variable-width torn strip. A living silhouette, rather than a stroked icon."""
    points = np.asarray(points)
    if len(points) < 3:
        return
    tangent = np.gradient(points, axis=0)
    lengths = np.maximum(np.linalg.norm(tangent, axis=1), .001)
    normals = np.column_stack([-tangent[:, 1], tangent[:, 0]]) / lengths[:, None]
    u = np.linspace(0, 1, len(points))
    tear = rng(key + c.frame//2 * 31).normal(0, .8, len(points))
    taper = np.minimum(1, np.minimum(u*20, (1-u)*20))
    half = (width*(.62+.18*np.sin(u*31+c.t*3)+.16*np.sin(u*79-c.t*2))+tear)*taper
    edge_a = points + normals*half[:, None]
    edge_b = points - normals*(half*.79)[:, None]
    c.poly(np.vstack([edge_a, edge_b[::-1]]), color)
    # Sparse graphite folds give the strip paper grain and expose its direction.
    for i in range(12, len(points)-12, 27):
        if width > 9:
            c.line([points[i]-normals[i]*half[i]*.6, points[i]+normals[i]*half[i]*.35], INK, 1)


def thread_curve(t):
    u = np.linspace(0, 1, 401)
    spin = t*.19
    knot = np.column_stack([
        960 + 240*np.sin(u*math.tau*3+spin)*(0.58+.42*np.sin(u*math.pi)) + 50*np.sin(u*math.tau*13-spin),
        540 + 190*np.sin(u*math.tau*4+.4-spin) + 43*np.cos(u*math.tau*11+spin),
    ])
    river = np.column_stack([
        470+u*980,
        540 + 120*np.sin(u*math.tau*1.7-t*.65)*np.sin(u*math.pi) + 35*np.cos(u*math.tau*3+t*.4),
    ])
    route = smooth_path([(550,710),(730,682),(650,550),(1030,578),(900,414),(1260,448),(1390,315)])
    route[:, 1] += np.sin(u*math.tau*3+t)*7
    cocoon = np.column_stack([
        960+89*np.sin(u*math.tau*2.4)*np.sin(u*math.pi),
        540-153*np.cos(u*math.tau*2.4)*np.sin(u*math.pi),
    ])
    if t < 3:
        return knot, 2.2
    if t < 6:
        q=ease((t-3)/3)
        # The release runs down the strand: the tip moves first, the knot follows.
        local=np.clip((q-u*.18)/(1-.18),0,1)
        local=local*local*(3-2*local)
        return blend(knot, river, local[:,None]), 2.2+20*q
    if t < 8.8:
        q=ease((t-6)/2.4)
        return blend(river, route, q), 22-6*q
    q=ease((t-8.8)/.95)
    return blend(route,cocoon,q),16+30*q


def thread_act(c,t):
    curve,width=thread_curve(min(t,9.75))
    if t<.8:
        curve=curve[:max(3,int(len(curve)*out(t/.8)))]
    if t<3:
        for offset in [(-6,3),(5,-4)]:
            c.line(curve+offset,BLUE if offset[0]<0 else (80,75,91),1)
        c.line(curve,PAPER,2)
        head=curve[-1]
        c.star(*head,11+6*math.sin(t*7)**2,YELLOW,t*.3)
    else:
        ribbon(c,curve+np.array([9,8]),width*.95,BLUE)
        ribbon(c,curve,width,PAPER)
        start=int(len(curve)*(.63+.11*math.sin(t*.7)))
        ribbon(c,curve[start:start+70],width*1.06,YELLOW,29)
    if t>9.35:
        q=ease((t-9.35)/.4)
        contour=cocoon_shape()
        center=np.array([960,540])
        c.poly(center+(contour-center)*(.55+.45*q),PAPER)
        c.line([(967,406),(947,475),(973,528),(948,588),(963,677)],BLUE,3)
        c.line([(975,410),(955,476),(981,530),(956,590),(969,675)],INK,2)


def cocoon_shape():
    return resample([(960,387),(1018,423),(1041,504),(1028,609),(983,685),(932,680),(888,602),(879,510),(908,429)],120,True)


def bird_outline(t):
    phase=(t-10.75)*math.tau*.72
    flap=math.sin(phase)
    shoulder=math.sin(phase-.6)
    # Wing tips, elbows, neck and tail all deform independently.
    return np.array([
        (302,-35),(233,-64),(168,4),(65,-190-125*flap),(-15,-30),
        (-284,-85-130*shoulder),(-124,65),(-238,151+24*flap),
        (-32,113),(95,80),(182,13),(226,-13),
    ],dtype=float)


def bird_position(t):
    u=ease((t-11.4)/3.35)
    return np.array([960+170*u,540-115*u+18*math.sin((t-11)*3)])


def bird_act(c,t):
    p=out((t-10.75)/.72)
    shape=bird_outline(t)
    center=bird_position(t)
    bird=resample(shape,120,True)+center
    sheet=cocoon_shape()
    contour=blend(sheet,bird,p)
    c.poly(contour+np.array([8,11])*(1-.3*p),BLUE)
    c.poly(contour,PAPER)
    # The main fold stretches through the same silhouette as it opens.
    def bp(index):
        return blend(np.array([960,540]),shape[index]+center,p)
    if p>.2:
        c.poly([bp(3),bp(4),bp(8),bp(9)],YELLOW)
        c.line([bp(3),bp(8),bp(9),bp(2)],INK,3)
        c.line([bp(5),bp(6),bp(8)],INK,2)
        c.line([bp(1),bp(2),bp(10)],BLUE,2)
    if t>11.5:
        length=out((t-11.5)/1.4)
        u=np.linspace(0,length,150)
        trail=np.column_stack([center[0]-100-u*490,center[1]+90+np.sin(u*7-t*2)*34+u*80])
        ribbon(c,trail,3.3,PAPER)
    # Torn fibres separate at the reveal, their shape thins as they travel.
    if 10.75<=t<11.5:
        q=(t-10.75)/.75
        for i in range(12):
            angle=i/12*math.tau+.15
            radius=70+q*300
            x=960+math.cos(angle)*radius;y=540+math.sin(angle)*radius
            d=24*(1-q)
            c.poly([(x,y),(x+math.cos(angle)*d,y+math.sin(angle)*d),(x-math.sin(angle)*3,y+math.cos(angle)*3)],YELLOW if i%3==0 else PAPER)


CONSTELLATION=np.array([(552,605),(690,392),(840,545),(1018,302),(1133,482),(1392,398),(1322,683),(1065,703)],dtype=float)


def stars_act(c,t):
    p=ease((t-14.75)/1.35)
    shape=resample(bird_outline(14.75),128,True)+bird_position(14.75)
    center=bird_position(14.75)
    for i,target in enumerate(CONSTELLATION):
        wedge=np.vstack([center,shape[i*16:(i+1)*16],center])
        origin=wedge.mean(axis=0)
        q=ease((t-14.75-i*.025)/1.1)
        target=target+np.array([math.sin(t*2+i)*4,math.cos(t*1.7+i)*5])
        location=blend(origin,target,q)
        piece=(wedge-origin)*(1-q*.96)+location
        c.poly(piece,[PAPER,PAPER,YELLOW,BLUE,PAPER,PAPER,YELLOW,PAPER][i])
        if q>.8:
            c.star(*location,13+9*out((q-.8)/.2),PAPER if i%3 else YELLOW,t*.12+i*.3)
    if t>15.55:
        reveal=out((t-15.55)/.9)
        line=resample(CONSTELLATION,180)
        c.line(line[:max(2,int(len(line)*reveal))],PAPER,2)
        if reveal>.5:
            c.line([CONSTELLATION[2],CONSTELLATION[6]],BLUE,2)


@lru_cache(maxsize=64)
def type_distance_fields(ch,height):
    glyph=glyph_mask(ch,height)
    w=glyph.width+90;h=height+90
    target=Image.new('L',(w,h))
    target.paste(glyph,((w-glyph.width)//2,(h-glyph.height)//2))
    seed=Image.new('L',(w,h));d=ImageDraw.Draw(seed)
    pts=[]
    for i in range(8):
        a=i*math.pi/4;r=26 if i%2==0 else 7
        pts.append((w/2+math.cos(a)*r,h/2+math.sin(a)*r))
    d.polygon(pts,fill=255)
    def distance(image):
        a=(np.asarray(image)>127).astype(np.uint8)
        return cv2.distanceTransform(a,cv2.DIST_L2,5)-cv2.distanceTransform(1-a,cv2.DIST_L2,5)
    return distance(seed),distance(target)


def constellation_to_type(c,t,word):
    h=136
    widths=[glyph_mask(ch,h).width for ch in word]
    maximum_width=1440
    spacing=3*(len(word)-1)
    if sum(widths)+spacing>maximum_width:
        h=max(1,math.floor(h*(maximum_width-spacing)/sum(widths)))
        widths=[glyph_mask(ch,h).width for ch in word]
        # Integer font metrics can round above the fitted width.
        while sum(widths)+spacing>maximum_width and h>1:
            h-=1
            widths=[glyph_mask(ch,h).width for ch in word]
    cursor=960-(sum(widths)+3*(len(word)-1))/2
    p=ease((t-17.25)/1.25)
    anchors=[]
    for i,(ch,w) in enumerate(zip(word,widths)):
        target=np.array([cursor+w/2,540+(h-glyph_mask(ch,h).height)/2])
        cursor+=w+3
        start=CONSTELLATION[i%len(CONSTELLATION)]
        q=ease((t-17.25-i*.035)/.9)
        location=blend(start,target,q)
        anchors.append(location)
        before,after=type_distance_fields(ch,h)
        # Signed-distance morph opens counters and joins strokes organically.
        field=blend(before,after,q)
        mask=np.clip((field+.5)*255,0,255).astype(np.uint8)
        image=Image.fromarray(mask)
        c.im.paste(YELLOW if i==4 and q<.7 else PAPER,(round(location[0]-mask.shape[1]/2),round(location[1]-mask.shape[0]/2)),image)
    if p<1:
        c.line(anchors,BLUE if p>.5 else PAPER,max(1,round(2*(1-p))))
    if t>18.1:
        u=np.linspace(0,out((t-18.1)/.45),120)
        line=np.column_stack([565+u*800,655+np.sin(u*5+t)*5])
        ribbon(c,line,8,YELLOW)
    if t>18.5:
        c.star(1380,451,24+5*math.sin(t*4),PAPER,.1)


def story_scene(frame,word='possível',width=1920):
    c=Canvas(frame,width,round(width*9/16))
    t=c.t
    if t<10.75:
        thread_act(c,t)
    elif t<14.75:
        bird_act(c,t)
    elif t<17.25:
        stars_act(c,t)
    elif t<19.5:
        constellation_to_type(c,t,word)
    elif t<20:
        q=ease((t-19.5)/.5)
        # End on the beginning's tiny mark, now clear rather than knotted.
        c.star(960,540,54*(1-q),PAPER,.4+q*2)
        if q<.5:c.star(965,543,36*(1-q),YELLOW,.3)
    return c.finish()
