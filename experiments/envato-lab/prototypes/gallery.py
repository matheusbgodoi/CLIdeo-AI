"""Build an offline review gallery; choices never install or publish anything."""
import argparse
import hashlib
import html
import json
from pathlib import Path


def build(root):
    recipes = json.loads(Path(__file__).with_name('recipes.json').read_text())
    by_id = {r['id']: r for r in recipes}
    audition_path=root/'analise'/'source-auditions.json'
    auditions={r['id']:r for r in json.loads(audition_path.read_text())} if audition_path.exists() else {}
    ae_path=root/'fontes'/'ae-renders'/'manifest.json'
    ae_records={Path(r['file']).stem:r for r in json.loads(ae_path.read_text())} if ae_path.exists() else {}
    entries=[]
    for path in sorted((root/'demos').glob('*.mp4')):
        id=path.stem.split('-')[0].strip(); recipe=by_id.get(id,{})
        audition=auditions.get(id,{})
        entries.append({'id':path.stem,'number':id,'name':recipe.get('name',audition.get('title',path.stem.replace('-',' '))),
            'usage':recipe.get('usage','Amostra do asset original · ver proveniência na análise'),
            'source':recipe.get('sourceFamily',audition.get('source','Asset local · detalhes em analise/ e fontes/')),
            'kind':'Estudo original' if recipe else 'Asset original / audição',
            'file':path.relative_to(root).as_posix(), 'poster':path.with_suffix('.jpg').relative_to(root).as_posix() if path.with_suffix('.jpg').exists() else '',
            'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
    for path in sorted((root/'fontes').rglob('*.mp4')):
        if '/ae-renders/' not in str(path) and not path.name.startswith('ae-'): continue
        record=ae_records.get(path.stem,{})
        warnings=' · '.join(str(v) for v in record.get('limitations',[]))
        entries.append({'id':'ae-'+path.stem,'number':'AE','name':path.stem,'usage':'Render real do projeto AE em cópia'+(' · '+warnings if warnings else ''),'source':record.get('source','Template original em fontes/')+' · Comp: '+record.get('comp',''),'kind':'Render AE','file':path.relative_to(root).as_posix(),'poster':path.with_suffix('.jpg').relative_to(root).as_posix() if path.with_suffix('.jpg').exists() else '','sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
    (root/'catalogo-revisao.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2))
    data=json.dumps(entries,ensure_ascii=False).replace('<','\\u003c')
    images=[]
    for path in sorted((root/'fontes'/'folhas').glob('*.jpg')):
        images.append(f'<a href="{html.escape(path.relative_to(root).as_posix())}"><img loading="lazy" src="{html.escape(path.relative_to(root).as_posix())}"><span>{html.escape(path.stem)}</span></a>')
    page='''<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Clideo · Laboratório Envato</title>
<style>
:root{color-scheme:dark;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#121719;color:#f6f4ee}*{box-sizing:border-box}body{margin:0}header{max-width:1500px;margin:auto;padding:60px 36px 25px}h1{font-size:clamp(36px,6vw,74px);letter-spacing:-3px;margin:12px 0 20px;font-weight:650}p{max-width:850px;line-height:1.6;color:#bac3c6}.eyebrow{color:#d4ff4f;font-size:14px;letter-spacing:2px}button,input,select,textarea{font:inherit;border:1px solid #455053;background:#21292d;color:#f6f4ee;border-radius:8px;padding:12px}button{cursor:pointer}button.primary{background:#d4ff4f;color:#15191c;border:none;font-weight:650}nav{position:sticky;top:0;background:#121719f5;border-block:1px solid #354044;padding:16px 36px;z-index:2;display:flex;gap:12px;flex-wrap:wrap;align-items:center}#count{margin-left:auto;color:#d4ff4f}.grid{max-width:1500px;margin:auto;padding:30px 36px;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:24px}.card{min-width:0;background:#1b2326;border:1px solid #354044;border-radius:14px;overflow:hidden}.card video{width:100%;aspect-ratio:9/16;object-fit:contain;background:#0c1012;display:block;max-height:650px}.info{padding:20px}.label{font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#b8cf83}h2{font-size:22px;line-height:1.2;margin:12px 0}.info p{font-size:14px;min-height:45px}.info select,.info textarea{width:100%;margin-top:10px}.info textarea{resize:vertical;height:70px}details{font-size:12px;line-height:1.5;color:#aab4b7;overflow-wrap:anywhere;margin-top:16px}section.sources{padding:40px 36px;max-width:1500px;margin:auto}.sources-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}.sources img{width:100%;max-height:280px;object-fit:contain;background:#222}.sources a{color:#d4ff4f;text-decoration:none;display:flex;flex-direction:column;gap:12px}footer{padding:36px;color:#aab4b7;border-top:1px solid #354044}a{color:#d4ff4f}.hide{display:none}.empty{padding:50px}small{font-size:12px;color:#aab4b7}
</style>
<header><div class="eyebrow">CLIDEO / LABORATÓRIO ENVATO</div><h1>Um efeito por vez.</h1><p>Assista, compare e marque o que vale entrar no Clideo. Os estudos são propostas originais inspiradas nas famílias encontradas; os assets e renders AE mostram o material de origem. Aprovar aqui registra sua preferência — a integração será feita depois que você enviar as escolhas.</p><p>Os vídeos de estudo são demonstrações isoladas, sem narração. Os sons têm audições próprias. Os textos são exemplos, não promessas de resultado ou provas de viralização.</p><a href="analise/LEIA-ME.md">Relatório e próximos passos</a> · <a href="#fontes">Evidências</a> · <a href="fontes/CATALOGO-VISUAL.html">MOGRTs e GIFs</a> · <a href="fontes/fontes-tipograficas/index.html">Mostruário de fontes</a> · <a href="fontes/motion-bro-previews/index.html">301 previews Motion Bro</a> · <a href="fontes/novos-sons/index.html">110 sons para avaliar</a> · <a href="catalogo-revisao.json">Catálogo técnico</a></header>
<nav><input id="search" placeholder="Buscar efeito, família ou uso" aria-label="Buscar"><select id="filter" aria-label="Filtrar"><option value="all">Todos</option><option value="pending">Pendentes</option><option value="approved">Aprovados</option><option value="revise">Ajustar</option><option value="rejected">Descartados</option></select><button class="primary" id="export">Baixar minhas escolhas</button><span id="count"></span></nav>
<main id="grid" class="grid"></main><section class="sources" id="fontes"><h2>O que foi observado nos templates</h2><p>Folhas dos tutoriais e thumbnails locais. Elas comprovam aparência e controles visíveis; não equivalem a recuperar todos os keyframes do projeto.</p><div class="sources-grid">__IMAGES__</div></section>
<footer>Arquivos de origem preservados. Estudos em branch separada. Bibliotecas e pipeline ativos ainda não alterados.</footer>
<script>
const entries=__DATA__;const storageKey='clideo-envato-review-v1';let saved={};try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{}
const el=s=>document.querySelector(s);const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function choice(e){const old=saved[e.id];return old&&old.preview_sha256===e.sha256?old:{decision:'pending',notes:'',preview_sha256:e.sha256}}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{el('#count').textContent='Baixe as escolhas para salvar.'}}
function totals(){const n=entries.filter(e=>choice(e).decision==='approved').length;el('#count').textContent=`${entries.length} vídeos · ${n} aprovados`}
function show(){const q=el('#search').value.toLowerCase(),filter=el('#filter').value;el('#grid').innerHTML='';for(const e of entries){const c=choice(e);if(filter!=='all'&&c.decision!==filter)continue;if(![e.name,e.usage,e.source,e.id].join(' ').toLowerCase().includes(q))continue;const card=document.createElement('article');card.className='card';card.innerHTML=`<video controls preload="none" playsinline ${e.poster?'poster="'+escape(e.poster)+'"':''} src="${escape(e.file)}"></video><div class="info"><span class="label">${escape(e.kind)} · ${escape(e.number)}</span><h2>${escape(e.name)}</h2><p>${escape(e.usage)}</p><select aria-label="Decisão sobre ${escape(e.name)}"><option value="pending">Ainda não decidi</option><option value="approved">Aprovar para integrar</option><option value="revise">Quero um ajuste</option><option value="rejected">Descartar</option></select><textarea placeholder="O que manter ou mudar?" aria-label="Observações">${escape(c.notes)}</textarea><details><summary>Origem e identificação</summary>${escape(e.source)}<br>SHA-256 do vídeo: ${e.sha256}</details></div>`;const select=card.querySelector('select'),notes=card.querySelector('textarea');select.value=c.decision;const update=()=>{saved[e.id]={decision:select.value,notes:notes.value,preview_sha256:e.sha256};persist();totals()};select.addEventListener('change',update);notes.addEventListener('input',update);card.querySelector('video').addEventListener('play',event=>document.querySelectorAll('video').forEach(v=>{if(v!==event.target)v.pause()}));el('#grid').append(card)}totals()}
el('#search').addEventListener('input',show);el('#filter').addEventListener('change',show);el('#export').addEventListener('click',()=>{const body={schemaVersion:1,createdAt:new Date().toISOString(),scope:'visual-review-only',decisions:entries.map(e=>({id:e.id,...choice(e)}))};const url=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='clideo-envato-escolhas.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});show();
</script></html>'''
    (root/'ABRA AQUI.html').write_text(page.replace('__DATA__',data).replace('__IMAGES__',''.join(images)))
    print(f'{len(entries)} review videos indexed')

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('root',type=Path);build(parser.parse_args().root)
