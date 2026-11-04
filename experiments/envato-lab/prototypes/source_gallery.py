"""Build a private, searchable source contact book without executing templates."""
import argparse
import hashlib
import html
import json
from pathlib import Path
import shutil


def build(root, source):
    metadata=root/'fontes'/'metadados'; records=json.loads((metadata/'mogrt-evidence.json').read_text())
    cards=[]
    for r in records:
        if not r.get('thumbnail'): continue
        controls=[str(c.get('name','')) for c in r.get('controls',[])]
        name=r.get('name') or Path(r['source']).stem
        cards.append(f'<article data-search="{html.escape((str(name)+" "+r["source"]+" "+" ".join(controls)).lower(),quote=True)}"><img loading="lazy" src="metadados/{html.escape(r["thumbnail"])}"><h2>{html.escape(str(name))}</h2><p>{html.escape(r["source"])}</p><small>{html.escape(str(r.get("frame_size")))} · {len(controls)} controles</small><details><summary>Controles disponíveis</summary>{html.escape(" · ".join(controls))}</details></article>')
    gifs=root/'fontes'/'gifs';gifs.mkdir(exist_ok=True); gif_manifest=[]
    for path in sorted(source.rglob('*.gif')):
        if path.name.startswith('._') or '__MACOSX' in path.parts: continue
        sha=hashlib.sha256(path.read_bytes()).hexdigest();target=gifs/(sha[:16]+'.gif')
        if not target.exists():shutil.copy2(path,target)
        gif_manifest.append({'source':str(path.relative_to(source)),'sha256':sha,'file':str(target.relative_to(root))})
        cards.append(f'<article data-search="{html.escape(path.stem.lower())}"><img loading="lazy" src="gifs/{target.name}"><h2>{html.escape(path.stem)}</h2><p>GIF animado original · {html.escape(str(path.relative_to(source)))}</p></article>')
    (gifs/'manifest.json').write_text(json.dumps(gif_manifest,ensure_ascii=False,indent=2))
    page='''<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Clideo · Fontes visuais do acervo</title><style>body{background:#141a1d;color:#f7f3e8;font-family:-apple-system,sans-serif;margin:35px}h1{font-size:44px;letter-spacing:-1px}p{color:#b8c3c7;line-height:1.6}input{position:sticky;top:10px;width:90%;max-width:700px;background:#293239;color:white;padding:15px;border:1px solid #536169;border-radius:8px;z-index:2;font:inherit}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:18px;margin-top:25px}article{min-width:0;background:#20292e;padding:15px;border-radius:10px;overflow-wrap:anywhere}img{width:100%;height:220px;object-fit:contain;background:#111}h2{font-size:19px}small,details{font-size:12px;color:#aebec4}a{color:#d4ff4f}[hidden]{display:none}</style><a href="../ABRA%20AQUI.html">← Laboratório</a><h1>Templates, controles e movimentos.</h1><p>__COUNT__ thumbnails de MOGRT e __GIFS__ GIFs originais. Miniaturas estáticas mostram composição; os GIFs mostram a animação. Estes itens ainda não são componentes do Clideo. O nome de um controle não comprova os keyframes internos.</p><input id="search" placeholder="Buscar por nome, família ou controle" aria-label="Buscar no acervo"><main>__CARDS__</main><script>document.querySelector('input').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('article').forEach(a=>a.hidden=!a.dataset.search.includes(q))}</script></html>'''
    (root/'fontes'/'CATALOGO-VISUAL.html').write_text(page.replace('__COUNT__',str(len(cards)-len(gif_manifest))).replace('__GIFS__',str(len(gif_manifest))).replace('__CARDS__',''.join(cards)))
    print(f'{len(cards)-len(gif_manifest)} MOGRT thumbnails, {len(gif_manifest)} GIFs')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('source',type=Path);a=p.parse_args();build(a.root,a.source)
