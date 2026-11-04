"""Original, offline motion studies. Pillow + FFmpeg; no production registration.
Numbers are creative hypotheses, not recovered AE keyframes. See recipes.json.
"""
import argparse
from functools import lru_cache
import json
import math
from pathlib import Path
import random
import subprocess
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS, DURATION = 1080, 1920, 24, 6
INK, PAPER, LIME, MUTED = '#15191c', '#f5f2e9', '#d4ff4f', '#7b8287'
FONT_ROOT = Path('/System/Library/Fonts/Supplemental')
FONTS = ['Arial Bold.ttf', 'Georgia Bold.ttf', 'Courier New Bold.ttf', 'Arial Black.ttf', 'Times New Roman Bold.ttf']

@lru_cache(maxsize=256)
def font(size, style=0):
    return ImageFont.truetype(str(FONT_ROOT / FONTS[style % len(FONTS)]), max(1, int(size)))

def ease(x):
    return 1 - (1 - max(0, min(1, x))) ** 4

def text(im, value, xy, size=48, fill=PAPER, anchor='mm', style=0):
    ImageDraw.Draw(im).text(xy, value, font=font(size, style), fill=fill, anchor=anchor)

def fit(im, value, xy, size=80, width=750, fill=PAPER, style=0):
    while size > 1 and font(size, style).getlength(value) > width:
        size -= 1
    text(im, value, xy, size, fill, style=style)

def card(im, box, fill=PAPER, radius=32, outline=None, width=2):
    ImageDraw.Draw(im).rounded_rectangle(box, radius, fill=fill, outline=outline, width=width)

def base(recipe, t):
    im = Image.new('RGB', (W,H), INK)
    d = ImageDraw.Draw(im)
    # The review labels stay outside the Reel content band.
    text(im, 'CLIDEO / ESTUDOS DE MOVIMENTO', (70,100), 24, '#a5acae', 'lm')
    text(im, recipe['id'], (70,175), 64, LIME, 'lm')
    text(im, recipe['name'], (70,255), 35, PAPER, 'lm')
    text(im, 'PROPOSTA ORIGINAL · AGUARDANDO APROVAÇÃO', (70,1680), 24, '#a5acae', 'lm')
    text(im, recipe['usage'], (70,1740), 27, PAPER, 'lm')
    d.line((70,1810,1010,1810), fill='#343b40', width=3)
    d.line((70,1810,70+940*t/DURATION,1810), fill=LIME, width=4)
    return im

def search(im,t,r):
    p=ease(t/.5); y=int(820+100*(1-p))
    card(im,(110,y,970,y+130))
    d=ImageDraw.Draw(im); d.ellipse((145,y+42,184,y+81),outline=INK,width=5); d.line((180,y+78,194,y+92),fill=INK,width=5)
    query='como editar um reel?'; n=min(len(query),int(max(0,t-.65)*11))
    text(im,query[:n]+('|' if t<3 and int(t*3)%2==0 else ''),(230,y+65),46,INK,'lm')
    for i,line in enumerate(['Cortes que seguem a fala','Legenda que dá para ler','Imagem que explica']):
        q=ease((t-2.7-i*.18)/.4)
        if q:
            yy=1000+i*104+int(30*(1-q)); card(im,(140,yy,940,yy+85),'#242b30',20)
            text(im,f'0{i+1}',(180,yy+42),25,LIME,'lm'); text(im,line,(250,yy+42),32,PAPER,'lm')

def chat(im,t,r):
    card(im,(145,470,935,1480),'#24302d',48)
    text(im,'CONVERSA · EXEMPLO FICTÍCIO',(540,540),25,'#94aaa2')
    lines=[('Como você fez esse vídeo?',False,.6),('Cortes + intenção.',True,1.5),('E o efeito?',False,2.5),('Só quando ajuda a explicar.',True,3.4)]
    for i,(line,right,at) in enumerate(lines):
        p=ease((t-at)/.35)
        if p:
            yy=650+i*170+int((1-p)*35); x=225 if right else 180
            card(im,(x,yy,x+650,yy+125),'#d4ff4f' if right else PAPER,26)
            fit(im,line,(x+325,yy+61),39,590,INK)
            if right: text(im,'✓✓',(x+610,yy+105),19,INK)

def comments(im,t,r):
    text(im,'Da pergunta ao próximo passo',(540,530),44,PAPER)
    rows=[('Ana','Tem um exemplo?'),('Leo','Quero testar isso.'),('Bia','Mostra como funciona?')]
    for i,(name,msg) in enumerate(rows):
        p=ease((t-.4-i*.8)/.5)
        if not p: continue
        y=int(670+i*240+60*(1-p)); card(im,(130,y,950,y+185),PAPER,32)
        d=ImageDraw.Draw(im); d.ellipse((160,y+35,250,y+125),fill=['#bdc6ff','#ffd09e',LIME][i]); text(im,name[0],(205,y+80),36,INK)
        text(im,name,(280,y+45),28,INK,'lm'); text(im,msg,(280,y+95),32,INK,'lm')
        text(im,'Responder    ♡',(280,y+145),23,'#727875','lm')
    if t>3.5: text(im,'CONVERSAS ILUSTRATIVAS',(540,1450),24,MUTED)

def timer(im,t,r):
    d=ImageDraw.Draw(im); remaining=max(0,3-int(max(0,t-.5)))
    d.arc((260,610,820,1170),-90,270,fill='#343b40',width=20)
    d.arc((260,610,820,1170),-90,-90+360*max(.001,1-max(0,t-.5)/3),fill=LIME,width=20)
    text(im,str(remaining) if remaining else 'VAI',(540,885),210 if remaining else 150,LIME)
    text(im,'Prepare a próxima cena',(540,1270),43,PAPER)
    if t>3.5: text(im,'CONTAGEM CONCLUÍDA',(540,1370),24,MUTED)

def match_cut(im,t,r):
    i=min(10,int(max(0,t-.4)*3)); style=i%5 if t<4 else 0
    text(im,'MESMA PALAVRA. NOVO CONTEXTO.',(540,620),28,MUTED)
    backgrounds=['#f5f2e9','#d4ff4f','#bfc9ff','#ffd0aa']
    card(im,(100,730,980,1140),backgrounds[i%4] if t<4 else PAPER,2)
    fit(im,'IDEIA',(540,940),190,770,INK,style)
    ImageDraw.Draw(im).line((270,1060,810,1060),fill=INK,width=5)
    text(im,'A âncora fica no mesmo lugar.',(540,1260),39,PAPER)

def glow(im,t,r):
    p=ease((t-.3)/.6); layer=Image.new('RGB',(W,H),'black')
    text(layer,'CRIE',(540,int(870+70*(1-p))),180,'#bfc9ff')
    text(layer,'MOVIMENTO',(540,1040),98,'#bfc9ff')
    from PIL import ImageChops
    glow_layer=layer.filter(ImageFilter.GaussianBlur(26))
    im.paste(ImageChops.screen(im,glow_layer)); im.paste(ImageChops.screen(im,layer))
    text(im,'Luz como acento, leitura em primeiro lugar.',(540,1270),31,PAPER)

def kinetic(im,t,r):
    for i,word in enumerate(['MENOS','RUÍDO.','MAIS','IDEIA.']):
        p=ease((t-.3-i*.22)/.45)
        if not p:continue
        y=620+i*165
        layer=Image.new('RGB',(1080,160),INK)
        text(layer,word,(540,int(80+(1-p)*160)),130,LIME if i in [1,3] else PAPER)
        im.paste(layer,(0,y))

def captions(im,t,r):
    text(im,'LEGENDA · SEM TROCAR DE POSIÇÃO',(540,580),27,MUTED)
    words=['o','efeito','segue','a','ideia']; active=min(4,int(max(0,t-.6)/.7))
    widths=[font(64).getlength(w) for w in words]; x=(1080-sum(widths)-24*4)/2
    for i,w in enumerate(words):
        width=widths[i]
        if i==active: card(im,(x-12,950,x+width+12,1040),LIME,15)
        text(im,w,(x,995),64,INK if i==active else PAPER,'lm'); x+=width+24
    text(im,'Ênfase por palavra · baseline fixa',(540,1280),37,PAPER)

def paper(im,t,r):
    # Original jagged edge, deterministic across frames.
    p=ease((t-1.25)/1.0); edge=int(-150+p*1380)
    d=ImageDraw.Draw(im); points=[(0,430),(edge,430)]
    rng=random.Random(21)
    points += [(edge+rng.randint(-45,45),y) for y in range(430,1500,24)]
    points += [(0,1500)]
    text(im,'ANTES',(540,930),150,PAPER)
    d.polygon(points,fill=PAPER)
    overlay=Image.new('RGB',(1080,1070),PAPER); text(overlay,'DEPOIS',(540,500),140,INK)
    if edge>100: im.paste(overlay.crop((0,0,min(edge-50,1080),1070)),(0,430))
    text(im,'Uma passagem que muda o assunto.',(540,1570),33,PAPER)

def grunge(im,t,r):
    text(im,'QUEBRE',(540,820),140,PAPER); text(im,'O PADRÃO',(540,990),105,PAPER)
    p=ease((t-1)/.8); rng=random.Random(18); d=ImageDraw.Draw(im)
    for i in range(int(p*65)):
        y=rng.randint(580,1260); x=rng.randint(80,200)
        d.line((x,y,rng.randint(800,1000),y+rng.randint(-90,90)),fill=LIME,width=rng.randint(8,30))
    if t>2: text(im,'RECOMECE',(540,930),120,INK)

def scene_art(size, index):
    im=Image.new('RGB',size,['#b8c8b5','#bfc7df','#e2c3a8'][index%3]);d=ImageDraw.Draw(im);w,h=size
    d.ellipse((w*.2,h*.1,w*.8,h*.7),fill=['#efb85c','#a6adce','#ba6a49'][index%3])
    d.polygon([(0,h),(w*.45,h*.38),(w,h*.9),(w,h)],fill=['#456453','#535b7b','#614e49'][index%3])
    return im

def frames(im,t,r):
    for i in range(3):
        p=ease((t-.3-i*.65)/.5)
        if not p:continue
        frame=Image.new('RGB',(650,600),PAPER);frame.paste(scene_art((590,460),i),(30,30));text(frame,f'ESTUDO 0{i+1}',(325,540),28,INK,style=2)
        frame=frame.convert('RGBA').rotate([-9,8,-2][i]*(.6+.4*p),resample=Image.Resampling.BICUBIC,expand=True)
        im.paste(frame,(int(215+i*5),int(600+i*95+80*(1-p))),frame)

def arcade(im,t,r):
    low=Image.new('RGB',(270,250),INK);d=ImageDraw.Draw(low)
    d.rectangle((15,20,255,230),outline=LIME,width=1)
    word='LEVEL UP'[:min(8,int(max(0,t-.3)*7))]
    text(low,word,(135,112),34,LIME,style=2)
    if int(t*2)%2: text(low,'APERTE PLAY',(135,180),15,PAPER,style=2)
    im.paste(low.resize((1080,1000),Image.Resampling.NEAREST),(0,450))

def gradients(im,t,r):
    layer=Image.new('RGB',(270,240),'#1a1b37');d=ImageDraw.Draw(layer)
    for i,c in enumerate(['#7660df','#ff815b','#bcff75']):
        x=int(135+95*math.sin(t*.7+i*2));y=int(120+70*math.cos(t*.6+i*2));d.ellipse((x-85,y-85,x+85,y+85),fill=c)
    layer=layer.filter(ImageFilter.GaussianBlur(40)).resize((1080,960),Image.Resampling.BICUBIC);im.paste(layer,(0,480))
    text(im,'RESPIRA.',(540,900),125,PAPER);text(im,'Fundo ambiente, ideia em foco.',(540,1050),38,PAPER)

def doodle(im,t,r):
    card(im,(210,680,870,1170),PAPER,5);text(im,'OLHE AQUI',(540,915),76,INK)
    p=ease((t-.7)/.7);d=ImageDraw.Draw(im)
    d.arc((150,700,930,1140),180,180+max(.1,p*350),fill=LIME,width=9)
    q=ease((t-1.6)/.55)
    d.line((790,520,790-130*q,680*q+520*(1-q)),fill=LIME,width=8)
    if q>.95:d.line((650,620,660,680,720,655),fill=LIME,width=8)
    text(im,'Uma anotação. Um ponto de atenção.',(540,1310),36,PAPER)

def mail(im,t,r):
    p=ease((t-.4)/.6);y=int(760+(1-p)*160)
    card(im,(135,y,945,y+370),PAPER,40);d=ImageDraw.Draw(im)
    d.rounded_rectangle((180,y+50,280,y+125),16,fill='#bfc9ff');d.line((190,y+60,230,y+95,270,y+60),fill=INK,width=4)
    text(im,'Mensagem recebida',(320,y+85),39,INK,'lm');text(im,'Seu próximo passo',(190,y+190),50,INK,'lm')
    text(im,'Já está na sua caixa de entrada.',(190,y+265),32,'#656b6d','lm')
    if t>2.5: text(im,'De evento para ação.',(540,1280),43,PAPER)

def counter(im,t,r):
    p=ease((t-.4)/2.0);n=int(p*100)
    text(im,'PROGRESSO ILUSTRATIVO',(540,620),27,MUTED)
    text(im,f'{n}%',(540,860),210,LIME)
    card(im,(190,1080,890,1110),'#343b40',15)
    if n:card(im,(190,1080,190+700*p,1110),LIME,15)
    text(im,'Do início ao próximo passo.',(540,1280),43,PAPER)

def split(im,t,r):
    # Diagram content already present when the panel opens.
    p=ease((t-.1)/.4);y=int(460+(1-p)*100)
    card(im,(130,y,950,y+650),PAPER,30)
    for i,label in enumerate(['IDEIA','CORTE','CLAREZA']):
        x=190+i*255;card(im,(x,y+210,x+200,y+365),['#bfc9ff','#d4ff4f','#ffd0aa'][i],18);text(im,label,(x+100,y+285),27,INK)
        if i<2:text(im,'→',(x+225,y+285),36,INK)
    text(im,'A imagem explica a fala',(540,y+490),38,INK)
    text(im,'Espaço reservado ao take',(540,1350),34,MUTED)
    ImageDraw.Draw(im).ellipse((445,1190,635,1380),outline=MUTED,width=3)

RENDERERS = dict(search=search,chat=chat,comments=comments,timer=timer,match_cut=match_cut,glow=glow,kinetic=kinetic,captions=captions,paper=paper,grunge=grunge,frames=frames,arcade=arcade,gradients=gradients,doodle=doodle,mail=mail,counter=counter,split=split)

def render(recipe,out):
    target=out / f"{recipe['id']}-{recipe['key']}.mp4"
    command=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
    process=subprocess.Popen(command,stdin=subprocess.PIPE)
    for frame in range(FPS*DURATION):
        t=frame/FPS; im=base(recipe,t);RENDERERS[recipe['key']](im,t,recipe)
        process.stdin.write(im.tobytes())
        if frame==FPS*3: im.save(out / f"{recipe['id']}-{recipe['key']}.jpg",quality=90)
    process.stdin.close()
    if process.wait():raise RuntimeError(f'FFmpeg failed: {target}')
    return target

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,required=True);parser.add_argument('--ids',nargs='*');args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    recipes=json.loads(Path(__file__).with_name('recipes.json').read_text())
    for recipe in recipes:
        if not args.ids or recipe['id'] in args.ids:print(render(recipe,args.out),flush=True)
