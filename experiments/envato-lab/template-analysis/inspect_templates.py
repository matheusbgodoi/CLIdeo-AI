#!/usr/bin/env python3
"""Read template metadata and extract review evidence; never execute template code."""
import argparse, hashlib, json, re, subprocess, zipfile
from pathlib import Path

def label(value):
    return value.get('strDB',[{}])[0].get('str','') if isinstance(value,dict) else value

def inspect(root,out):
    out.mkdir(parents=True,exist_ok=True)
    thumbs=out/'thumbnails';thumbs.mkdir(exist_ok=True)
    records=[]
    for p in sorted(root.rglob('*.mogrt')):
        if p.name.startswith('._'):continue
        sha=hashlib.sha256(str(p.relative_to(root)).encode()).hexdigest()
        rec={'source':str(p.relative_to(root)),'path_id':sha}
        try:
            with zipfile.ZipFile(p) as z:
                definition=z.read('definition.json');d=json.loads(definition);rec['definition_sha256']=hashlib.sha256(definition).hexdigest()
                si=next(iter(d.get('sourceInfoLocalized',{}).values()),{})
                rec.update(name=d.get('capsuleName'),duration=si.get('duration'),frame_size=si.get('framesize'),effects=d.get('usedEffects'),fonts=d.get('usedFontsLocalized'),missing_assets_declared=si.get('missingassets'),controls=[{'name':label(c.get('uiName')),'type':c.get('type'),'value':label(c.get('value')),'min':c.get('min'),'max':c.get('max'),'options':[label(v) for v in c.get('menucontent',[])]} for c in d.get('clientControls',[])])
                if 'thumb.png' in z.namelist():
                    name=sha[:12]+'.png';(thumbs/name).write_bytes(z.read('thumb.png'));rec['thumbnail']='thumbnails/'+name
        except Exception as e:rec['error']=str(e)
        records.append(rec)
    (out/'mogrt-evidence.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
    aeps=[]
    for p in sorted(root.rglob('*.aep')):
        if p.name.startswith('._'):continue
        data=p.read_bytes(); strings=re.findall(rb'[\x20-\x7e]{6,}',data)
        effects=sorted(set(s.decode('ascii') for s in strings if s.startswith(b'ADBE ') or s.startswith(b'CC ') or s.startswith(b'Pseudo/')))
        aeps.append({'source':str(p.relative_to(root)),'sha256':hashlib.sha256(data).hexdigest(),'signature_hex':data[:16].hex(),'bytes':len(data),'effect_name_strings':effects,'limitation':'Static strings only; not a parsed composition/layer graph or proof of executed animation.'})
    (out/'aep-static-evidence.json').write_text(json.dumps(aeps,indent=2))
    print(json.dumps({'mogrt_files':len(records),'aep_files':len(aeps),'out':str(out)}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();inspect(a.source,a.output)
