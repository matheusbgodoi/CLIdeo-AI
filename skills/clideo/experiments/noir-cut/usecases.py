"""Four original Noir Cut applications; experimental and deterministic."""
import math
from kit import Canvas, INK, PAPER, CREAM, BLUE, YELLOW, ease, out, rng, glyph_mask


def rough_loop(c,x,y,rx,ry,color=PAPER,width=3,seed=0,start=0,end=math.tau):
    r=rng(seed+c.frame//2)
    points=[]
    for i in range(121):
        a=start+(end-start)*i/120
        jitter=r.normal(0,1.1)
        points.append((x+math.cos(a)*(rx+jitter),y+math.sin(a)*(ry+jitter)))
    c.line(points,color,width)


def streaks(c,x,y,t,strength=1):
    r=rng(451)
    for i in range(30):
        a=r.uniform(0,math.tau)
        phase=(t*1.1+r.random())%1
        near=140+phase*270
        length=(35+phase*90)*strength
        color=[PAPER,BLUE,YELLOW][i%3]
        dx,dy=math.cos(a),math.sin(a)
        c.poly([(x+near*dx,y+near*dy),(x+(near+length)*dx-3*dy,y+(near+length)*dy+3*dx),(x+(near+length*.8)*dx+2*dy,y+(near+length*.8)*dy-2*dx)],color)


def word_build(c,word,t,y=510,h=175):
    widths=[glyph_mask(ch,h).width for ch in word]
    x=960-(sum(widths)+10*(len(word)-1))/2
    for i,(ch,w) in enumerate(zip(word,widths)):
        p=out((t-i*.04)/.2)
        if p<=0:continue
        cy=y+(h-glyph_mask(ch,h).height)/2
        cx=x+w/2
        c.glyph(ch,cx-12*(1-p),cy+8,h,BLUE,angle=(1-p)*(50-i*24),scale=.5+.5*p)
        c.glyph(ch,cx,cy,h,PAPER,angle=(1-p)*(50-i*24),scale=.5+.5*p)
        x+=w+10


def bulb(c,t):
    if t<.85:
        word_build(c,'ideia',t)
        if t>.5: c.star(1250,380,35,YELLOW,t)
        return
    # A sharp cut replaces the word with a paper lightbulb; no generic fade.
    p=out((t-.85)/.3); x=960;y=480
    radius=175*(.85+.15*p)
    lit=t>=1.25
    if lit:
        c.d.ellipse((x-radius,y-radius,x+radius,y+radius),fill=YELLOW)
        c.poly([(x-124,y+100),(x+124,y+100),(x+77,705),(x-74,706)],YELLOW)
    rough_loop(c,x,y,radius+7,radius+3,PAPER,3,17)
    rough_loop(c,x-2,y+4,radius-5,radius+4,PAPER,1,61)
    c.line([(x-123,610),(x-80,708),(x+78,708),(x+121,612)],PAPER,4)
    for i in range(4):
        yy=714+i*16
        c.line([(x-80+i*7,yy),(x+78-i*6,yy-4)],PAPER,9 if i%2==0 else 5)
    c.line([(x-20,762),(x+23,763)],PAPER,9)
    c.line([(x-45,675),(x-45,544),(x-20,566),(x,527),(x+19,567),(x+47,541),(x+47,674)],INK if lit else PAPER,6)
    if lit:
        for i in range(9):
            a=math.pi+i*math.pi/8
            near=225;far=260+18*math.sin(t*7+i)
            c.line([(x+math.cos(a)*near,y+math.sin(a)*near),(x+math.cos(a)*far,y+math.sin(a)*far)],YELLOW,5)
        c.star(1250,432,28,PAPER,t*.3)
    if t>2.2:
        rough_loop(c,960,490,250,236,BLUE,3,42,start=-.5,end=2.7)
    if t>=3.25:
        q=out((t-3.25)/.30)
        c.poly([(696,470),(1210,457),(1219,570),(705,584)],INK)
        c.bolt(962,515,1.2+q*.22,BLUE)
        c.bolt(948,501,1.2+q*.22,YELLOW)
    if t>=4.1:
        c.d.rectangle((500,200,1420,830),fill=INK)
        c.star(960,540,70*(1-ease((t-4.1)/.4)),PAPER,t*2)


def clock(c,t):
    x=960;y=510;radius=218
    if t<2.25:
        p=out(t/.3)
        rough_loop(c,x,y,radius*p,radius*p,PAPER,5,70)
        rough_loop(c,x+7,y-5,(radius+9)*p,(radius-3)*p,BLUE,2,92)
        for i in range(12):
            a=i/12*math.tau-math.pi/2
            c.line([(x+math.cos(a)*186*p,y+math.sin(a)*186*p),(x+math.cos(a)*205*p,y+math.sin(a)*205*p)],PAPER,6 if i%3==0 else 3)
        angle=(math.floor(t*7)/7)*4-math.pi/2
        c.line([(x,y),(x+math.cos(angle)*155*p,y+math.sin(angle)*155*p)],YELLOW,12)
        c.line([(x,y),(x+math.cos(angle*.2)*105*p,y+math.sin(angle*.2)*105*p)],PAPER,15)
        c.d.ellipse((x-12,y-12,x+12,y+12),fill=YELLOW)
        if t>1.3:
            streaks(c,x,y,t,.45)
    else:
        q=out((t-2.25)/.35)
        # The paper clock breaks into three separated, rotating-looking arcs.
        for i,(a,b) in enumerate([(-2.7,-.8),(-.55,1.25),(1.5,3.3)]):
            shift=75*q
            dx=math.cos((a+b)/2)*shift;dy=math.sin((a+b)/2)*shift
            rough_loop(c,x+dx,y+dy,radius,radius,PAPER,5,80+i,start=a,end=b)
            c.line([(x+dx+math.cos(a)*radius,y+dy+math.sin(a)*radius),(x+dx,y+dy),(x+dx+math.cos(b)*radius,y+dy+math.sin(b)*radius)],BLUE if i==1 else PAPER,3)
        c.bolt(x,y,.82+q*.2,YELLOW)
        c.star(x-310,y-160,22,PAPER,.2)
        if t>3.75:
            c.d.rectangle((570,180,1350,850),fill=INK)
            word_build(c,'agora',t-3.75,y=510,h=145)
            c.line([(685,630),(960,642),(1245,625)],YELLOW,10)


def plane_points(x,y,s=1):
    return [(x-200*s,y-100*s),(x+220*s,y-175*s),(x+55*s,y+180*s),(x-18*s,y+28*s),(x-200*s,y-100*s)]


def message(c,t):
    if t<1.5:
        p=out(t/.35)
        # Slightly torn corners and offset cobalt registration.
        pts=[(650,315),(1252,307),(1268,639),(1015,647),(893,757),(901,650),(660,661)]
        pts=[(960+(x-960)*p,510+(y-510)*p) for x,y in pts]
        c.poly([(x+11,y+12) for x,y in pts],BLUE)
        c.poly(pts,PAPER)
        for i in range(3):
            q=out((t-.4-i*.15)/.25)
            if q:
                c.d.ellipse((825+i*118-17*q,479-17*q,825+i*118+17*q,479+17*q),fill=INK)
        if t>1:
            c.star(1320,300,30,YELLOW,t)
    else:
        p=out((t-1.5)/.3)
        fly=out((t-2.75)/.65) if t>=2.75 else 0
        x=960+fly*490;y=505-fly*175;s=1-.45*fly
        if fly<1:
            c.poly([(a+10,b+12) for a,b in plane_points(x,y,s)],BLUE)
            c.poly(plane_points(x,y,s),YELLOW)
            c.line([(x-200*s,y-100*s),(x-18*s,y+28*s),(x+220*s,y-175*s)],INK,5)
            c.line([(x-18*s,y+28*s),(x+55*s,y+180*s),(x+35*s,y-24*s),(x+220*s,y-175*s)],INK,5)
        if t>2.75:
            # A hand-drawn flight path, revealed behind the plane.
            points=[]
            for i in range(round(65*fly)+1):
                q=i/65;points.append((600+q*640,670-60*math.sin(q*math.pi*2)-220*q))
            if len(points)>1:c.line(points,PAPER,3)
        if t>3.45:
            c.star(1475,275,35*(1-ease((t-3.45)/.7)),PAPER,.4)
            word_build(c,'enviado',t-3.45,y=570,h=112)


def count(c,t):
    progress=ease((t-.75)/2.0)
    value=round(100*progress)
    text=str(value)
    if t<.75:
        word_build(c,'0',t,y=460,h=220)
    else:
        c.text(text,960,460,220,PAPER,spacing=3)
    # A graphite loading circle is imperfect, but the completion is unmistakable.
    if progress>0:
        rough_loop(c,960,505,290,290,BLUE,4,17,start=-math.pi/2,end=-math.pi/2+progress*math.tau)
    if progress>=1:
        c.poly([(676,704),(1241,686),(1249,725),(682,742)],YELLOW)
        c.star(1271,287,42,PAPER,t)
        c.star(683,711,23,BLUE,-t)
    else:
        for i in range(3):
            c.poly([(690+i*180,790),(815+i*180,786),(817+i*180,802),(692+i*180,805)],YELLOW if progress>(i+1)*.25 else (30,27,38))
    if t>=4:
        c.d.rectangle((500,150,1420,855),fill=INK)
        c.star(960,540,62*(1-ease((t-4)/.5)),PAPER,t*2)


def demo_scene(frame,word='matheus',width=1920):
    c=Canvas(frame,width,round(width*9/16))
    section=min(3,int(c.t/4.5))
    local=c.t-section*4.5
    [bulb,clock,message,count][section](c,local)
    return c.finish()
