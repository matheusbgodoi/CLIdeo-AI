#!/usr/bin/env python3
"""Extract bounded preview media from the inventoried Motion Bro ZIP, never code."""
import argparse
import collections
import hashlib
import html
import json
from pathlib import Path, PurePosixPath
import subprocess
import zipfile
from PIL import Image, ImageDraw, ImageFont


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('catalog',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    catalog=json.loads(args.catalog.read_text()); source=Path(catalog['source'])
    record=next(r for r in catalog['files'] if r['extension']=='.mbr')
    archive_path=source/record['path']; output=args.output.resolve()
    stat=archive_path.stat()
    if stat.st_size!=record['bytes'] or stat.st_mtime_ns!=record['mtime_ns']:raise ValueError('Archive changed; regenerate the inventory first')
    if output==source or source in output.parents:parser.error('output must be outside source')
    output.mkdir(parents=True,exist_ok=True)
    rows=[]
    with zipfile.ZipFile(archive_path) as archive:
        selected=sorted((m for m in archive.infolist() if not m.is_dir() and m.filename.lower().endswith('.mp4')),key=lambda m:m.filename)
        if sum(m.file_size for m in selected)>512*1024*1024:raise ValueError('preview total exceeds 512 MiB bound')
        for index,member in enumerate(selected,1):
            parts=PurePosixPath(member.filename)
            if parts.is_absolute() or '..' in parts.parts or member.file_size>16*1024*1024:raise ValueError('unsafe or oversized preview')
            stem=f'P{index:03d}';dest=output/f'{stem}.mp4';data=archive.read(member);dest.write_bytes(data)
            poster=output/f'{stem}.jpg'
            thumb=member.filename.replace('/(Preview)/','/(Thumbnails)/').rsplit('.',1)[0]+'.jpg'
            if thumb in archive.namelist():
                if archive.getinfo(thumb).file_size>16*1024*1024:raise ValueError('oversized thumbnail')
                poster.write_bytes(archive.read(thumb))
            else:
                subprocess.run(['ffmpeg','-v','error','-y','-ss','0.5','-i',str(dest),'-frames:v','1','-vf','scale=320:-2',str(poster)],check=True,capture_output=True)
            rows.append({'id':stem,'name':parts.stem,'family':parts.parts[0],'member':member.filename,'file':dest.name,'poster':poster.name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'approval':'pending','evidence':'original packaged preview, not a new Clideo render'})
            if index%50==0:print(f'{index}/{len(selected)} previews extracted',flush=True)
    result={'source_archive':str(archive_path),'source_archive_sha256':record['sha256'],'preview_count':len(rows),'preview_bytes':sum(r['bytes'] for r in rows),'families':dict(collections.Counter(r['family'] for r in rows)),'boundary':'Only original MP4 previews and matching JPG posters extracted. No AEP, JSX or JSXBIN executed. These 301 packaged AEP presets are separate from 58 loose AEP files. Selection does not install or publish anything.','previews':rows}
    (output/'manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    data=json.dumps(rows,ensure_ascii=False).replace('</','<\\/')
    page='''<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>301 movimentos originais · Envato</title>
<style>*{box-sizing:border-box}body{margin:0;background:#10131a;color:#eee;font:16px -apple-system,BlinkMacSystemFont,Arial}main{max-width:1450px;margin:auto;padding:32px}h1{font-size:38px;margin-bottom:12px}p{color:#aab2c1;line-height:1.5}.layout{display:grid;grid-template-columns:1.25fr 1fr;gap:28px}.viewer{position:sticky;top:24px;align-self:start;background:#1c2230;padding:20px;border-radius:16px}video{width:100%;background:#000;max-height:55vh}button,input,select{background:#263246;color:#eee;border:1px solid #3a4b66;padding:12px;border-radius:8px;font:inherit}button{cursor:pointer}button:hover{background:#365347}button.active{border:2px solid #a4d8c2}input{width:100%;margin-bottom:12px}.item{display:flex;gap:12px;text-align:left;width:100%;margin:6px 0;align-items:center}.item img{width:95px;aspect-ratio:16/9;object-fit:contain;background:#000}.item span{flex:1}.item small{display:block;color:#a4d8c2;margin-top:4px}.tools{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}#status{color:#a4d8c2}#provenance{font-size:12px;word-break:break-all}#list{max-height:80vh;overflow:auto;padding-right:6px}@media(max-width:800px){.layout{display:block}.viewer{position:static;margin-bottom:24px}main{padding:18px}h1{font-size:28px}}</style>
<main><a href="../../ABRA%20AQUI.html" style="color:#a4d8c2">← Laboratório</a><h1>301 movimentos para escolher</h1><p>Prévias originais do pacote Motion Bro: câmera, bordas, voo, movimento e giros. Estes vídeos já vieram no arquivo; não são recriações novas do Clideo. Um vídeo toca por vez. Sua escolha fica neste navegador e pode ser exportada.</p><div class="layout"><section class="viewer"><video id="player" controls playsinline preload="metadata"></video><h2 id="title"></h2><p id="family"></p><div class="tools"><button id="previous">← Anterior</button><button id="next">Próximo →</button><button id="like">Gostei</button><button id="skip">Passar</button><button id="clear">Pendente</button></div><p id="status"></p><p id="provenance"></p><button id="export">Exportar escolhas JSON</button><p>Escolher aqui não instala, publica nem modifica bibliotecas. A integração depende da conversa com Matheus.</p></section><section><input id="search" placeholder="Buscar câmera, spin, flight, left…" aria-label="Buscar prévia"><select id="group"><option value="">Todas as famílias</option></select><p id="count"></p><div id="list"></div></section></div></main>
<script>const rows=__DATA__;let current=0;let decisions={};try{const parsed=JSON.parse(localStorage.getItem('clideo-envato-motion-bro-v1')||'{}');decisions=parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{}}catch{}function choice(row){const saved=decisions[row.id];return saved&&saved.sha256===row.sha256&&['gostei','passar','pendente'].includes(saved.decision)?saved.decision:'pendente'}const el=id=>document.getElementById(id);const families=[...new Set(rows.map(x=>x.family))];families.forEach(f=>{const o=document.createElement('option');o.value=f;o.textContent=f;el('group').append(o)});function show(index){current=(index+rows.length)%rows.length;const r=rows[current];el('player').pause();el('player').src=r.file;el('player').poster=r.poster;el('title').textContent=r.id+' · '+r.name;el('family').textContent=r.family;el('provenance').textContent='Arquivo interno: '+r.member+' | SHA-256: '+r.sha256;el('status').textContent='Escolha: '+choice(r);draw()}function choose(value){decisions[rows[current].id]={decision:value,sha256:rows[current].sha256};try{localStorage.setItem('clideo-envato-motion-bro-v1',JSON.stringify(decisions))}catch{}show(current)}function draw(){const q=el('search').value.toLowerCase();const f=el('group').value;const selected=rows.filter(r=>(!f||r.family===f)&&(r.id+' '+r.name).toLowerCase().includes(q));el('count').textContent=selected.length+' de '+rows.length+' prévias';el('list').replaceChildren();selected.forEach(r=>{const b=document.createElement('button');b.className='item'+(rows[current].id===r.id?' active':'');const im=document.createElement('img');im.src=r.poster;im.loading='lazy';im.alt='';const s=document.createElement('span');s.textContent=r.id+' · '+r.name;const small=document.createElement('small');small.textContent=r.family+' · '+choice(r);s.append(small);b.append(im,s);b.onclick=()=>show(rows.indexOf(r));el('list').append(b)})}el('previous').onclick=()=>show(current-1);el('next').onclick=()=>show(current+1);el('like').onclick=()=>choose('gostei');el('skip').onclick=()=>choose('passar');el('clear').onclick=()=>choose('pendente');el('search').oninput=draw;el('group').onchange=draw;el('export').onclick=()=>{const result={schemaVersion:1,kind:'motion-bro-preview-selection',decisions:rows.map(r=>({id:r.id,name:r.name,member:r.member,sha256:r.sha256,decision:choice(r)}))};const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='escolhas-motion-bro.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};show(0);</script></html>'''.replace('__DATA__',data)
    (output/'index.html').write_text(page)
    font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',14)
    for family in result['families']:
        subset=[r for r in rows if r['family']==family];columns=6;cellw,cellh=240,170
        sheet=Image.new('RGB',(columns*cellw,((len(subset)+columns-1)//columns)*cellh),'#11141b');draw=ImageDraw.Draw(sheet)
        for i,row in enumerate(subset):
            with Image.open(output/row['poster']) as img:
                img=img.convert('RGB');img.thumbnail((232,130));x=(i%columns)*cellw;y=(i//columns)*cellh;sheet.paste(img,(x,y));draw.text((x+4,y+132),row['id']+' '+row['name'][:28],font=font,fill='white');draw.text((x+4,y+150),row['name'][28:60],font=font,fill='#a4d8c2')
        sheet.save(output/f"sheet-{family.split('.')[0]}.jpg")
    print(json.dumps({k:v for k,v in result.items() if k!='previews'},ensure_ascii=False,indent=2))

if __name__=='__main__':main()
