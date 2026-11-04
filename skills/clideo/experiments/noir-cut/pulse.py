"""PULSO: a dense original cut-paper energy film, 16s at 24fps.

All hero silhouettes, heartbeat curves, shards and optical halos are procedural.
No measured reference paths or reference images are used by this composition.
"""
from functools import lru_cache
import math
import numpy as np
import cv2
from PIL import Image, ImageDraw
from kit import Canvas, INK, PAPER, CREAM, BLUE, YELLOW, ease, out, rng, glyph_mask

DURATION_FRAMES=384
DURATION_SECONDS=16
REVEAL_FRAME=256
REVEAL_S=REVEAL_FRAME/24
CUES=[(0.0,'nucleus wakes'),(1.5,'pulse becomes waveform'),(3.4,'wave folds into heart'),
      (5.8,'heart tears into bolt'),(7.5,'bolt becomes electric sun'),
      (10.3,'collapse and anticipation'),(REVEAL_S,'typographic explosion'),
      (12.0,'word readable'),(14.2,'word tears apart'),(15.5,'last star')]


def lerp(a,b,p):
    return np.asarray(a)*(1-p)+np.asarray(b)*p


def resample(points,count=192):
    points=np.asarray(points,dtype=float)
    points=np.vstack([points,points[0]])
    distance=np.concatenate(([0],np.cumsum(np.linalg.norm(np.diff(points,axis=0),axis=1))))
    samples=np.linspace(0,distance[-1],count,endpoint=False)
    return np.column_stack([np.interp(samples,distance,points[:,axis])for axis in [0,1]])


def pulse(t,rate=1.65):
    phase=(t*rate)%1
    return math.exp(-((phase-.10)/.075)**2)+.38*math.exp(-((phase-.30)/.12)**2)


def dot_shape(t):
    u=np.linspace(0,math.tau,192,endpoint=False)
    size=25+42*pulse(t)
    radius=size*(1+.14*np.sin(u*5+t*13)+.08*np.sin(u*11-t*7))
    return np.column_stack([np.cos(u)*radius,np.sin(u)*radius])


def waveform_shape(t):
    u=np.linspace(-1,1,160)
    beat=pulse(t)
    y=np.sin(u*9-t*8)*np.exp(-u*u*2.5)*(140+85*beat)
    y+=np.sin(u*21+t*12)*14*np.exp(-u*u)
    center=np.column_stack([u*(430+25*beat),y])
    tangent=np.gradient(center,axis=0)
    normal=np.column_stack([-tangent[:,1],tangent[:,0]])
    normal/=np.maximum(np.linalg.norm(normal,axis=1)[:,None],.001)
    thickness=(14+13*beat)*(1-u*u*.75)*(1+.2*np.sin(u*43+t*11))
    return resample(np.vstack([center+normal*thickness[:,None],(center-normal*thickness[:,None])[::-1]]))


def heart_shape(t):
    u=np.linspace(0,math.tau,192,endpoint=False)
    beat=pulse(t)
    x=16*np.sin(u)**3
    y=-(13*np.cos(u)-5*np.cos(2*u)-2*np.cos(3*u)-np.cos(4*u))
    x*=15*(1+.15*beat-.035*math.sin(t*13))
    y*=14*(1+.22*beat+.04*math.sin(t*13))
    x+=np.sin(u*7+t*10)*4+np.sin(u*17-t*7)*2
    y+=np.sin(u*6-t*9)*4+np.sin(u*19+t*11)*1.8
    return resample(np.column_stack([x,y+20]))


def bolt_shape(t):
    points=np.array([(-470,50),(-320,-55),(-230,25),(-94,-140),(20,-18),(140,-94),
                     (220,42),(375,-72),(475,50),(365,-8),(205,124),(128,-17),
                     (10,73),(-108,-35),(-228,94),(-325,0)],dtype=float)
    points[:,1]+=np.sin(np.arange(len(points))*2+t*17)*17
    points[:,0]+=np.sin(np.arange(len(points))*1.3-t*13)*8
    points*=.89+.09*pulse(t,2)
    return resample(points)


def sun_shape(t):
    u=np.linspace(0,math.tau,192,endpoint=False)
    beat=pulse(t,2)
    radius=(174+25*beat)*(1+.05*np.sin(u*5+t*8)+.035*np.sin(u*17-t*10))
    for index,anchor in enumerate([.10,.81,1.96,2.72,4.08,5.37]):
        angle=anchor+.12*math.sin(t*4+index)
        distance=np.angle(np.exp(1j*(u-angle)))
        radius+=(45+65*(.5+.5*math.sin(t*7+index*1.7)))*np.exp(-(distance/.075)**2)
    return np.column_stack([np.cos(u)*radius,np.sin(u)*radius])


def hero_shape(t):
    stages=[(0,dot_shape),(1.5,waveform_shape),(3.4,heart_shape),(5.8,bolt_shape),(7.5,sun_shape)]
    index=max(i for i,(at,_)in enumerate(stages)if t>=at)
    at,shape=stages[index]
    current=shape(t)
    if index and t<at+.48:
        previous=stages[index-1][1](t)
        current=lerp(previous,current,ease((t-at)/.48))
    return current


def optical_halo(c,center,radius,strength):
    """Fine optical grains with an authored radial envelope, not flat glow circles."""
    if strength<=0:return
    x,y=center
    half=max(30,round(radius*2.4));left=max(0,round(x-half));top=max(0,round(y-half))
    right=min(1920,round(x+half));bottom=min(1080,round(y+half))
    if right<=left or bottom<=top:return
    yy,xx=np.indices((bottom-top,right-left),dtype=np.float32)
    distance=np.hypot(xx+left-x,yy+top-y)
    envelope=np.exp(-(distance/max(radius,1))**1.7)*strength
    random=rng(7301+c.frame//2*71)
    small=random.normal(0,1,(max(2,round((bottom-top)/1.5)),max(2,round((right-left)/1.5)))).astype(np.float32)
    noise=cv2.resize(small,(right-left,bottom-top),interpolation=cv2.INTER_CUBIC)
    grain=np.clip(envelope*(.68+noise*1.25),0,245)
    base=np.asarray(c.im.crop((left,top,right,bottom))).astype(np.float32)
    lit=np.maximum(base,grain[:,:,None]*[1,.995,.95]).astype(np.uint8)
    c.im.paste(Image.fromarray(lit),(left,top))


def shard_field(c,t,energy=1,inward=False,center=(960,540)):
    """Changing silhouettes stream along trajectories on both sides of every beat."""
    random=rng(2737)
    for i in range(152):
        angle=random.uniform(0,math.tau)+.08*math.sin(t*.9+i)
        speed=random.uniform(.26,.71)*(1+.24*energy)
        travel=(random.uniform(0,1)+t*speed)%1
        if inward:travel=1-travel
        radius=135+travel**1.7*1120
        if energy<.5:radius+=120
        length=(30+travel*210)*random.uniform(.4,1.3)*energy
        width=(1.3+travel*6)*random.uniform(.5,1.2)*energy
        dx,dy=math.cos(angle),math.sin(angle)
        color=[CREAM,BLUE,YELLOW,(65,61,69),PAPER][i%5]
        if i%5==0 and t<1:color=(65,61,69)
        tips=[]
        for k in range(7):
            q=k/6
            edge=math.sin(q*math.pi)*width*(.35+.65*math.sin(i*8+k*2.7+c.t*9)**2)
            distance=radius+q*length
            tips.append((center[0]+dx*distance-dy*edge,center[1]+dy*distance+dx*edge))
        for k in range(6,-1,-1):
            q=k/6;distance=radius+q*length
            edge=math.sin(q*math.pi)*width*(.4+.5*math.sin(i*7+k+c.t*8)**2)
            tips.append((center[0]+dx*distance+dy*edge,center[1]+dy*distance-dx*edge))
        c.poly(tips,color)


def paper_shape(c,shape,t,center=(960,540),color=PAPER):
    shape=np.asarray(shape)
    jitter=rng(913+c.frame//2).normal(0,1.2,shape.shape)
    contour=shape+jitter+center
    offset=np.array([8+4*math.sin(t*17),7+4*math.cos(t*11)])
    c.poly(contour+offset,BLUE)
    c.poly(contour-offset*.55,YELLOW)
    c.poly(contour,color)
    # Three short fold cuts change in length instead of forming a static border.
    for index in [25,90,145]:
        start=contour[index]
        end=contour[(index+8)%len(contour)]
        c.line([start*.8+np.array(center)*.2,end*.84+np.array(center)*.16],INK,2)


def sun_details(c,t,center):
    x,y=center
    # The interior alternates between punched paper and filled energy: real topology.
    hole=58+62*(.5+.5*math.sin((t-7.5)*8))
    c.d.ellipse((x-hole,y-hole,x+hole,y+hole),fill=INK)
    c.star(x,y,25+38*pulse(t,2),YELLOW,t*2.4,inner=.2)
    for ring in range(3):
        radius=250+ring*32+18*math.sin(t*5+ring)
        points=[]
        for i in range(90):
            a=i/89*math.tau*.78+t*(1 if ring%2 else -1)*1.5
            rr=radius+6*math.sin(a*9+t*15)
            points.append((x+math.cos(a)*rr,y+math.sin(a)*rr*.82))
        c.line(points,[PAPER,BLUE,YELLOW][ring],2+ring%2)
        end=points[-1]
        c.star(*end,15+5*math.sin(t*8+ring),[PAPER,BLUE,YELLOW][ring],t)


def main_energy_act(c,t):
    energy=.5+.45*pulse(t)+.15*min(t/3,1)
    if 7.5<=t:energy=1.1+.35*pulse(t,2)
    center=(960+9*math.sin(t*7),540+7*math.cos(t*9))
    shard_field(c,t,energy,inward=(int(t*2)%4==2),center=center)
    size=65 if t<1.5 else 165 if t<7.5 else 230
    optical_halo(c,center,size,65+65*pulse(t))
    shape=hero_shape(t)
    paper_shape(c,shape,t,center,color=CREAM if t<1.5 or t>=7.5 else PAPER)
    if t<1.5:
        c.star(*center,80+70*pulse(t),CREAM,t*.6,inner=.045)
        for ring in range(2):
            r=70+ring*30+22*math.sin(t*11+ring)
            points=[]
            for i in range(55):
                a=i/54*math.tau;rr=r+3*math.sin(a*7+t*15)
                points.append((center[0]+math.cos(a)*rr,center[1]+math.sin(a)*rr*(.65+ring*.2)))
            c.line(points,PAPER,1)
    elif 1.98<t<3.4:
        # A second echo crosses the primary strip and then slips away on the next beat.
        wave=waveform_shape(t+.11)*[.92,.65]+[0,58*math.sin(t*9)]
        c.line((wave[::3]+center).tolist(),YELLOW,2)
    elif 3.88<t<5.8:
        slit=bolt_shape(t)*(.18+.12*pulse(t))
        c.poly(slit+center,INK)
        c.poly(slit*.65+center,YELLOW)
        c.star(center[0]-165,center[1]-108,25+18*pulse(t),CREAM,t)
    elif 6.28<t<7.5:
        c.line((bolt_shape(t+.06)*[1.12,.5]+center).tolist(),CREAM,2)
    elif t>=7.98:
        sun_details(c,t,center)


@lru_cache(maxsize=40)
def letter_mask(ch,height):
    return glyph_mask(ch,height)


@lru_cache(maxsize=40)
def letter_morph_fields(ch,height):
    glyph=letter_mask(ch,height)
    width=glyph.width+100;high=height+100
    typed=Image.new('L',(width,high))
    typed.paste(glyph,((width-glyph.width)//2,(high-glyph.height)//2))
    heart=Image.new('L',(width,high));draw=ImageDraw.Draw(heart)
    u=np.linspace(0,math.tau,160)
    hx=16*np.sin(u)**3;hy=-(13*np.cos(u)-5*np.cos(2*u)-2*np.cos(3*u)-np.cos(4*u))
    for scale,fill in [(1,255),(.48,0)]:
        points=np.column_stack([width/2+hx*height*.035*scale,high/2+(hy+2)*height*.035*scale])
        draw.polygon([tuple(p)for p in points],fill=fill)
    ring=Image.new('L',(width,high));draw=ImageDraw.Draw(ring)
    radius=height*.43
    draw.ellipse((width/2-radius,high/2-radius,width/2+radius,high/2+radius),fill=255)
    inner=radius*.60
    draw.ellipse((width/2-inner,high/2-inner,width/2+inner,high/2+inner),fill=0)
    draw.polygon([(width/2,high/2),(width/2+radius*1.2,high/2-radius*.28),(width/2+radius*1.2,high/2+radius*.13)],fill=0)
    star=Image.new('L',(width,high));draw=ImageDraw.Draw(star)
    points=[]
    for i in range(16):
        angle=i*math.pi/8;radius=height*(.52 if i%2==0 else .15)
        points.append((width/2+math.cos(angle)*radius,high/2+math.sin(angle)*radius))
    draw.polygon(points,fill=255)
    def distance(image):
        mask=(np.asarray(image)>127).astype(np.uint8)
        return cv2.distanceTransform(mask,cv2.DIST_L2,5)-cv2.distanceTransform(1-mask,cv2.DIST_L2,5)
    return tuple(distance(image)for image in [typed,heart,ring,star,typed])


def morphing_letter(c,ch,x,y,height,t,angle,scale):
    fields=letter_morph_fields(ch,height)
    progress=np.clip((t-11.9)/.45,0,4)
    index=min(3,int(progress));fraction=ease(progress-index)
    field=lerp(fields[index],fields[index+1],fraction)
    # The outline continuously changes; noise only roughens the paper edge.
    field+=rng(337+c.frame//2).normal(0,.25,field.shape)
    mask=Image.fromarray(np.clip((field+.5)*255,0,255).astype(np.uint8))
    mask=mask.resize((max(1,round(mask.width*scale)),max(1,round(mask.height*scale))),Image.Resampling.BICUBIC)
    mask=mask.rotate(angle,Image.Resampling.BICUBIC,expand=True)
    pos=(round(x-mask.width/2),round(y-mask.height/2))
    for color,offset in [(BLUE,(10,8)),(YELLOW,(-7,-5)),(PAPER,(0,0))]:
        c.im.paste(color,(pos[0]+offset[0],pos[1]+offset[1]),mask)


def title_act(c,t,word):
    local=t-REVEAL_S
    if c.frame<REVEAL_FRAME+2:
        # A two-frame paper inversion marks the main attack before the letters fly in.
        c.d.rectangle((0,0,1920,1080),fill=CREAM)
        c.glyph(word[0],968,535,240,YELLOW,angle=-14,scale=1.1)
        c.glyph(word[0],960,540,240,INK,angle=-14,scale=1.1)
        return
    energy=.5+.3*pulse(t,2)
    shard_field(c,t,energy,center=(960,540))
    height=min(200,round(1050/max(len(word),1)*1.25))
    widths=[letter_mask(ch,height).width for ch in word]
    cursor=960-(sum(widths)+4*(len(word)-1))/2
    for i,(ch,w) in enumerate(zip(word,widths)):
        launch=.10*i
        q=out((local-launch)/.55)
        if q<=0:continue
        x=cursor+w/2;cursor+=w+4
        # Each letter has a different ballistic approach and compresses on landing.
        start=np.array([960+math.sin(i*2.3)*350,540+math.cos(i*1.7)*260])
        target=np.array([x,540+(height-letter_mask(ch,height).height)/2])
        pos=lerp(start,target,q)
        beat=pulse(t+i*.07,2.3)
        scale=(.3+.7*q)*(1+.045*beat)
        angle=(1-q)*(i*87-130)+math.sin(t*10+i)*1.5
        if i==len(word)-1 and t>=11.9:
            morphing_letter(c,ch,pos[0],pos[1],height,t,angle,scale)
        else:
            c.glyph(ch,pos[0]+12,pos[1]+7,height,BLUE,angle+4,scale)
            c.glyph(ch,pos[0]-8,pos[1]-6,height,YELLOW,angle-3,scale)
            c.glyph(ch,pos[0],pos[1],height,PAPER,angle,scale)
    if local<.5:
        q=1-ease(local/.5)
        optical_halo(c,(960,540),270*q+30,150*q)
        for i in range(8):c.star(960,540,(180+i*55)*q,CREAM,i*.39,inner=.018)
    elif local>1.1:
        x=610+((t*1.4)%1)*700
        c.star(x,412+12*math.sin(t*9),28+16*pulse(t),CREAM,t)
        # One torn swipe underlines the title, breathing in width and contour.
        c.bolt(960,704,.70+.08*pulse(t),YELLOW)
        c.line([(610,701),(795,709),(990,691),(1180,706),(1300,696)],PAPER,2)


def closing_act(c,t,word):
    q=ease((t-14.2)/1.3)
    energy=(1-q)*(1.1+.35*pulse(t,3))
    shard_field(c,t,energy,inward=True)
    if t<15.5:
        scale=1-q
        bolt=bolt_shape(t)*[scale,scale*(1+.7*math.sin(t*17))]
        optical_halo(c,(960,540),70+130*scale,105*scale)
        paper_shape(c,bolt,t,color=YELLOW)
        for i,ch in enumerate(word):
            angle=i*math.tau/len(word)+t*2
            r=250*scale
            c.glyph(ch,960+math.cos(angle)*r,540+math.sin(angle)*r*.55,100,PAPER,angle*35,max(.05,scale))
    else:
        p=ease((t-15.5)/.5)
        c.star(960,540,85*(1-p),CREAM,t,inner=.11)
        if p<.7:c.star(966,536,48*(1-p),YELLOW,-t,inner=.1)


def pulse_scene(frame,word='pulso',width=1920):
    c=Canvas(frame,width,round(width*9/16));t=c.t
    if t<10.3:
        main_energy_act(c,t)
    elif t<REVEAL_S:
        q=ease((t-10.3)/(REVEAL_S-10.3))
        shard_field(c,t,(1-q)*1.2,inward=True)
        optical_halo(c,(960,540),max(12,160*(1-q)),110*(1-q))
        c.star(960,540,140*(1-q)+7,CREAM,t*2,inner=.04)
    elif t<14.2:
        title_act(c,t,word)
    elif t<16:
        closing_act(c,t,word)
    return c.finish()
