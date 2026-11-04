#!/usr/bin/env python3
"""Render private source auditions; source assets never copied into the repository."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

WIDTH, HEIGHT, FPS, DURATION = 1080, 1920, 30, 6
FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'
BOLD = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'


def text(draw, xy, value, size=36, color='#edece8', bold=False):
    draw.text(xy, value, font=ImageFont.truetype(BOLD if bold else FONT, size), fill=color)


def card(path, number, title, subtitle, source, mode='visual'):
    canvas = Image.new('RGB', (WIDTH, HEIGHT), '#11141b')
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle((64, 425, 1016, 1390), radius=36, fill='#1e2330')
    text(draw, (98, 460), f'ENVATO / {number:02d}', 27, '#a4d8c2', True)
    text(draw, (98, 518), title, 49, bold=True)
    text(draw, (98, 585), subtitle, 26, '#b5bbc7')
    if mode == 'audio':
        text(draw, (98, 740), 'OUÇA O EFEITO', 58, bold=True)
        text(draw, (98, 820), 'A forma de onda acompanha o som.', 31, '#b5bbc7')
        text(draw, (98, 1210), 'Uso: entrada, corte ou resposta visual.', 29, '#b5bbc7')
    else:
        draw.rounded_rectangle((98, 660, 982, 1180), radius=20, fill='#eee9dc')
    text(draw, (98, 1270), 'Fonte original · demonstração privada', 28, '#a4d8c2')
    # Wrap provenance text, never obscure the visual stage.
    words = source.split(); lines=[]; line=''
    for word in words:
        if len(line + ' ' + word) > 65:
            lines.append(line); line=word
        else: line=(line+' '+word).strip()
    lines.append(line)
    for n,line in enumerate(lines[:3]):
        text(draw,(98,1440+n*35),line,23,'#8d97aa')
    text(draw,(98,1610),'Aprovação pendente / biblioteca ativa preservada',24,'#8d97aa')
    canvas.save(path)


def run(command):
    subprocess.run(command, check=True, capture_output=True)


def hash_file(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(2**20), b''): digest.update(block)
    return digest.hexdigest()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('candidates',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--start',type=int,default=18)
    parser.add_argument('--only', nargs='*', type=int, help='Render only these audition IDs; preserve other records.')
    args=parser.parse_args()
    candidates={r['id']:r for r in json.loads(args.candidates.read_text())}
    output=args.output.resolve(); output.mkdir(parents=True,exist_ok=True)
    support=output.parent/'analise'/'audition-build';support.mkdir(parents=True,exist_ok=True)
    specs=[
        ('gradient-organic','Gradiente de luz','Mapa Shape_01 / cores aplicadas ao movimento','gradient'),
        ('gradient-flow','Gradiente fluido','Mapa Shape_10 / cores aplicadas ao movimento','gradient'),
        ('paper-grain','Papel em movimento','Textura real / cartão editorial','full'),
        ('marker-white','Marca branca','Traço com transparência / destaque pontual','marker-white'),
        ('marker-black','Marca preta','Traço com transparência / destaque pontual','marker-black'),
        ('dust','Poeira de filme','Alpha esparso ampliado para inspeção','dust'),
        ('grunge-transition','Corte de impressão','Corte simples com textura original de impressão','texture-cut'),
        ('grunge-shutter','Obturador grunge','Corte rápido / original em loop de estudo','shutter'),
        ('grunge-noise','Ruído de impressão','Textura original / contraste ampliado','noise'),
        ('reveal-sfx','Reveal Media','Som original / sem música','audio'),
        ('swipe-sfx','Next Swipe','Som original / sem música','audio'),
        ('bass-sfx','Bass Swoosh','Som original / sem música','audio'),
        ('enter-sfx','Appear Enter','Som original / sem música','audio'),
        ('click-sfx','UI Button','Som original / sem música','audio'),
        ('keyboard-sfx','Keyboard','Trecho de 6 s / som original / sem música','audio'),
    ]
    metadata_path=output.parent/'analise'/'source-auditions.json'
    records=json.loads(metadata_path.read_text()) if args.only and metadata_path.exists() else []
    for offset,(key,title,subtitle,mode) in enumerate(specs):
        number=args.start+offset
        if args.only and number not in args.only: continue
        record=candidates[key]; source=Path(record['path'])
        target=output/f'{number:02d} - {title}.mp4'; background=support/f'{number:02d}-card.png'
        card(background,number,title,subtitle,source.name,'audio' if mode=='audio' else 'visual')
        command=['ffmpeg','-hide_banner','-loglevel','error','-y','-loop','1','-framerate',str(FPS),'-i',str(background)]
        if mode!='audio': command+=['-stream_loop','-1']
        command+=['-i',str(source)]
        stage='scale=884:520:force_original_aspect_ratio=increase,crop=884:520,setsar=1,fps=30'
        if mode=='gradient':
            graph=f"[1:v]{stage},format=rgb24,lutrgb=r='val*0.8+18':g='val*0.35+21':b='val*0.1+45'[asset];[0:v][asset]overlay=98:660:shortest=1[out]"
        elif mode=='full':
            graph=f'[1:v]{stage}[asset];[0:v][asset]overlay=98:660:shortest=1[out]'
        elif mode.startswith('marker'):
            bg='0x192530' if mode=='marker-white' else '0xeee9dc'
            graph=f'[0:v]drawbox=x=98:y=660:w=884:h=520:color={bg}:t=fill[base];[1:v]scale=420:420:force_original_aspect_ratio=decrease,format=rgba,fps=30[asset];[base][asset]overlay=(W-w)/2:710:shortest=1[out]'
        elif mode=='dust':
            graph=f"[0:v]drawbox=x=98:y=660:w=884:h=520:color=0xeee9dc:t=fill[base];[1:v]{stage},format=rgba,alphaextract,lut=y='if(gt(val,0),255,0)',dilation,dilation[mask];color=c=0x161616:s=884x520:r=30:d=6[ink];[ink][mask]alphamerge[asset];[base][asset]overlay=98:660:shortest=1[out]"
        elif mode=='noise':
            graph=f'[1:v]crop=884:520,setsar=1,fps=30,eq=contrast=6,format=rgba,colorchannelmixer=aa=0.75[asset];[0:v][asset]overlay=98:660:shortest=1[out]'
        elif mode=='shutter':
            graph=f"[1:v]{stage}[asset];[0:v][asset]overlay=98:660:shortest=1:enable='between(t,1.5,1.833333)+between(t,3.5,3.833333)'[out]"
        elif mode=='texture-cut':
            # The source is a dark texture, not a monotonic transition matte.
            graph=f'color=c=0x183338:s=884x520:r=30:d=6[a];color=c=0xe89b53:s=884x520:r=30:d=6[b];[a][b]xfade=transition=fade:duration=0.25:offset=1.5[cut];[1:v]{stage},eq=contrast=2[texture];[cut][texture]blend=all_mode=screen:all_opacity=0.75[scene];[0:v][scene]overlay=98:660:shortest=1[out]'
        else:
            graph='[1:a]atrim=duration=6,asetpts=PTS-STARTPTS,adelay=500:all=1,alimiter=limit=0.85:level=0,apad,asplit[aud][wave];[wave]showwaves=s=884x260:mode=cline:colors=0xa4d8c2:rate=30[plot];[0:v][plot]overlay=98:910:shortest=1[out]'
        command+=['-filter_complex_threads','1','-filter_complex',graph,'-map','[out]']
        if mode=='audio':command+=['-map','[aud]','-c:a','aac','-b:a','192k']
        else:command+=['-an']
        command+=['-t',str(DURATION),'-r',str(FPS),'-c:v','libx264','-threads','2','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
        try:
            run(command)
            frame=support/f'{number:02d}-frame.jpg'
            run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss','0.5','-i',str(target),'-frames:v','1','-vf','scale=270:480',str(frame)])
            entry={'id':f'{number:02d}','title':title,'file':target.name,'source':str(source),'source_sha256':hash_file(source),'kind':'private-source-audition','mode':mode,'duration_seconds':DURATION,'approval':'pending','has_audio':mode=='audio','render_command':command}
            records=[r for r in records if r['id']!=entry['id']]
            records.append(entry)
            records.sort(key=lambda r:int(r['id']))
            (output.parent/'analise'/'source-auditions.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
            print(f'Rendered {target.name}',flush=True)
        except subprocess.CalledProcessError as error:
            print(error.stderr.decode(errors='replace'),flush=True)
            raise
    # Static QA sheet is only a sample of the rendered motion.
    sheet=Image.new('RGB',(270*5,480*3),'#11141b')
    for n,entry in enumerate(records):
        frame=support/f"{entry['id']}-frame.jpg"
        if not frame.exists():
            run(['ffmpeg','-v','error','-y','-ss','0.5','-i',str(output/entry['file']),'-frames:v','1','-vf','scale=270:480',str(frame)])
        sheet.paste(Image.open(frame),((n%5)*270,(n//5)*480))
    sheet.save(output.parent/'analise'/'source-auditions-contact-sheet.jpg')

if __name__=='__main__':main()
