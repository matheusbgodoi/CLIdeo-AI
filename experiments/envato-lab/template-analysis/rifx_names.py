#!/usr/bin/env python3
"""Inspect bounded RIFX chunk names without evaluating After Effects expressions."""
import argparse, json
from pathlib import Path

def item_names(data):
    if data[:4] != b'RIFX' or data[8:12] != b'Egg!':
        raise ValueError('Expected an After Effects RIFX/Egg! container')
    records=[];unparsed=[]
    def walk(start,end,path):
        while start+8 <= end:
            tag=data[start:start+4]
            size=int.from_bytes(data[start+4:start+8],'big')
            content=start+8;finish=content+size
            if finish > end:
                unparsed.append({'offset':start,'path':path,'reason':'Chunk length exceeds parent; branch left uninterpreted'})
                return
            if tag == b'LIST' and size >= 4:
                walk(content+4,finish,path+'/'+data[content:content+4].decode('latin1'))
            elif tag == b'Utf8' and path.endswith('/Item'):
                name=data[content:finish].decode('utf8','replace').strip('\0')
                if name: records.append({'offset':content,'path':path,'name':name})
            start=finish+(size%2)
    walk(12,len(data),'')
    return {'items':records,'unparsed_branches':unparsed,'limitation':'Partial RIFX name inventory; item names include folders, footage and compositions.'}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('project',type=Path);a=p.parse_args()
    print(json.dumps(item_names(a.project.read_bytes()),ensure_ascii=False,indent=2))
