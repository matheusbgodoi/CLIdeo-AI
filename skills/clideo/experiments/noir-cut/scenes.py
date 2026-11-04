"""Noir Cut candidate: suspense radial build, collage typography, reusable metaphors."""
import math
import json
from pathlib import Path
from kit import Canvas, rng, ease, out, INK, PAPER, CREAM, BLUE, YELLOW, glyph_mask

PROFILE=json.loads((Path(__file__).parent/"nucleus-profile.json").read_text())["frames"]

def orbit(c,t):
    fade=max(0,1-ease((t-.54)/.4))
    for j,radius in enumerate([8+320*ease(t/.5),8+153*ease(t/.45),8+110*ease(t/.42)]):
        pts=[]
        r=rng(c.frame//2+j*104)
        for k in range(161):
            a=k/160*math.tau
            rr=radius*(1+.015*math.sin(a*3+j)) + r.normal(0,.8)
            pts.append((960+math.cos(a)*rr,540+math.sin(a)*rr*(1 if j<2 else .45)))
        col=tuple(round(v*fade) for v in (180,178,180))
        c.line(pts,col,2)

def radial(c,t):
    center=(960+math.sin(t*2.3)*3,540+math.cos(t*1.7)*3)
    r=rng(746)
    intensity=ease((t-.3)/4.4)
    for i in range(270):
        if t<.75: continue
        angle=r.uniform(0,math.tau)
        speed=r.uniform(.35,.9)
        phase=(r.random()+t*speed*(.4+intensity*.45))%1
        start=36+phase**2*1260
        length=r.uniform(110,510)*(phase+.05)*(0.3+intensity)
        if i<40: color=tuple(int(v*(.25+.55*intensity)) for v in PAPER)
        elif i<105 and t>1.05: color=BLUE
        elif i<143 and t>2.45: color=YELLOW
        elif t>3.65: color=CREAM
        else: color=(25,23,27)
        if r.random()>.35+intensity*.65:continue
        w=r.uniform(.5,6.2)*(phase+.1)*(1+intensity)
        a=angle+math.sin(t*.6+i)*.015
        dx,dy=math.cos(a),math.sin(a)
        # Thin broken, irregular wedges: the direction reads like speed, not confetti.
        pts=[]
        rr=rng(i*1000+c.frame//2)
        for k in range(15):
            q=k/14;dist=start+q*length
            width=math.sin(q*math.pi)*w*rr.uniform(.3,1.4)
            pts.append((center[0]+dx*dist-dy*width,center[1]+dy*dist+dx*width))
        for k in range(14,-1,-1):
            q=k/14;dist=start+q*length
            width=math.sin(q*math.pi)*w*rr.uniform(.2,1.1)
            pts.append((center[0]+dx*dist+dy*width,center[1]+dy*dist-dx*width))
        c.poly(pts,color)
        if w>2.5:
            # Broken dry-brush gaps run with the streak instead of speckling randomly.
            gap=[]
            for k in range(7):
                dist=start+length*(.2+k*.09)
                off=math.sin(k*2.4+i+c.frame*.21)*w*.28
                gap.append((center[0]+dx*dist-dy*off,center[1]+dy*dist+dx*off))
            c.line(gap,INK,max(1,w*.19))
    if t<1.25: orbit(c,t)
    measured=PROFILE[min(c.frame,122)]
    pulse=measured["connected_flare_radius_p99_px"]*1.5047
    core=measured["solid_core_radius_px"]*1.5047
    pulse=max(pulse,core*2)
    # Halo first, with no dark stipple over the white rays.
    rr=rng(c.frame//2+811)
    core=max(.2,core)
    for i in range(28000):
        x,y=rr.normal(0,core*1.45,2)
        a=rr.uniform(.1,1)*math.exp(-(x*x+y*y)/(core*core*6))
        if x*x+y*y < core*core:continue
        col=tuple(round(INK[j]*(1-a)+CREAM[j]*a) for j in range(3))
        pos=(round(center[0]+x),round(center[1]+y))
        if 0<=pos[0]<1920 and 0<=pos[1]<1080:c.d.point(pos,fill=col)
    angles=([-1.25,math.pi-1.25] if t<1.25 else [-.55,.55,math.pi-.55,math.pi+.55])
    for angle in angles:
        dx,dy=math.cos(angle),math.sin(angle)
        c.poly([(center[0]-dy*core*.48,center[1]+dx*core*.48),
                (center[0]+dx*pulse*1.08,center[1]+dy*pulse*.8),
                (center[0]+dy*core*.48,center[1]-dx*core*.48)],CREAM)
    c.star(*center,pulse*.72,CREAM,rotation=math.pi/2,inner=.027)
    pts=[(center[0]+math.cos(i/64*math.tau)*core*(1+.015*math.sin(i*7)),center[1]+math.sin(i/64*math.tau)*core*(1+.02*math.cos(i*5))) for i in range(64)]
    c.poly(pts,CREAM)
    if 4.66<t<5.08:
        p=(t-4.66)/.42
        points=[]
        for i in range(24):
            xx=-420+i*840/23; yy=math.sin(i*2.2+t*21)*22*(1-abs(xx)/500)
            points.append((960+xx,540+yy))
        c.line(points,[PAPER,BLUE,YELLOW][(c.frame//2)%3],2+p*4)
    if t>=5.083:
        u=ease((t-5.083)/.17)
        radius=32+u*1200
        pts=[]
        for i in range(96):
            a=i/96*math.tau; rad=radius*(.82+.18*math.sin(i*2.43+c.frame*.2)**2)
            pts.append((960+math.cos(a)*rad,540+math.sin(a)*rad))
        c.poly(pts,CREAM)
        if t<5.25:
            for j in range(8): c.star(960,540,radius*(1.3+j*.12),CREAM,rotation=j*.37,inner=.04)

def accent_letter(c,ch,x,y,t,height=128):
    state=int(max(0,t-8.2)*5.3)
    w=glyph_mask(ch,height).width+16;h=height+12
    angle=0
    if 8.9<t<10.5:angle=math.sin((t-8.9)*13)*23
    if 11.29<=t<12.29:
        p=(t-11.29)
        c.glyph(ch,x,y,height,PAPER)
        radius=80*(1-.65*ease(p))
        for j,color in enumerate([YELLOW,PAPER]):
            points=[]
            for k in range(100):
                a=k/99*math.pi*5+t*5+j*.4
                r=(.12+.88*k/99)*radius*(1+.06*math.sin(k*1.8+c.frame))
                points.append((x+math.cos(a)*r+j*4,y+math.sin(a)*r))
            c.line(points,color,2 if j else 3)
    elif 12.29<=t<12.67:
        if t<12.4: c.glyph(ch,x,y,height,PAPER)
        elif t<12.59:
            c.circle(x,y,26,YELLOW,3)
            c.line([(x+23,y-25),(x+20,y+27),(x+32,y+30)],YELLOW,3)
    elif 9.3<t<10.1 and state%3==0:
        c.glyph(ch,x,y,height,BLUE,angle=angle,scale=1.2)
    else:
        a=math.radians(angle)
        pts=[(-w/2+2,-h/2+10),(w/2,-h/2), (w/2-2,h/2-10),(-w/2,h/2)]
        c.poly([(x+px*math.cos(a)-py*math.sin(a),y+px*math.sin(a)+py*math.cos(a)) for px,py in pts],YELLOW)
        c.glyph(ch,x,y,height,INK,angle=-angle,scale=.98)

def title(c,t,word='matheus'):
    base_width=sum(glyph_mask(ch,128).width for ch in word)
    h=min(128,max(40,round(128*1250/max(1,base_width)))); widths=[glyph_mask(ch,h).width for ch in word]
    total=sum(widths)+len(word)*2
    # Exact title footprint follows the measured 41% canvas width for MATHEUS.
    x=960-total/2
    for i,(ch,w) in enumerate(zip(word,widths)):
        target=x+w/2; x+=w+2
        start=5.75+i*.19
        p=out((t-start)/.40)
        if t<start:continue
        tx=960+(target-960)*p
        ty=540+math.sin(i*1.9)*95*(1-p)+(h-glyph_mask(ch,h).height)/2
        angle=(1-p)*(-140+52*i)
        if i==1 and t>7.45 and t<12.67:
            accent_letter(c,ch,tx,ty,t,h)
        else:
            if t<start+.5:
                c.glyph(ch,tx+9*(1-p),ty+5,h,BLUE,angle+18)
                c.glyph(ch,tx-8*(1-p),ty-6,h,YELLOW,angle-11)
            c.glyph(ch,tx,ty,h,PAPER,angle)
    if 6.1<t<7.5:
        p=(t-6.1)/1.4;c.star(1040+p*270,420+80*math.sin(p*6),18,PAPER,p*6)
    if 7.55<t<8.85:c.star(1201,477,26*(.7+.3*math.sin(t*8)),PAPER,.05)

def main_scene(frame,word='matheus',width=1920):
    c=Canvas(frame,width,round(width*9/16));t=(frame/24 if frame==137 or frame>=184 else c.t)
    if t<5.25:
        radial(c,t)
        if t>=5.083:
            p=ease((t-5.083)/.17)
            c.glyph(word[0],960,540,180,INK,angle=-(t-5.083)*500,scale=max(.1,p))
    elif t<5.7083:
        c.d.rectangle((0,0,1920,1080),fill=CREAM)
        c.glyph(word[0],943,529,180,BLUE,angle=-38+(t-5.25)*90,scale=1.08)
        c.glyph(word[0],972,548,180,YELLOW,angle=-17+(t-5.25)*90,scale=1.04)
        c.glyph(word[0],960,540,180,INK,angle=-24+(t-5.25)*90)
    elif t<5.95:
        c.glyph(word[0],960,540,125,BLUE,angle=80-(t-5.71)*340)
        c.glyph(word[0],966,536,125,PAPER,angle=74-(t-5.71)*340)
    elif t<13.125:
        title(c,t,word)
        if t>=12.917:
            p=(t-12.917)/.208
            c.line([(560,540),(560+p*800,540)],YELLOW,2)
    elif t<13.458:
        p=(t-13.125)/.333
        if p<.5:
            title(c,t,word)
            c.d.rectangle((500,430,500+920*p*2,680),fill=INK)
        c.bolt(960,540,1.15*(1-p**3),BLUE)
        c.bolt(955,532,1.1*(1-p**3),YELLOW)
    elif t<14:
        p=(t-13.458)/.542;c.star(1470,540,46*math.sin(p*math.pi),PAPER,p*4)
    return c.finish()
