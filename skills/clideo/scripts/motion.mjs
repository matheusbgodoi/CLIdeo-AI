#!/usr/bin/env node
/** Small agent-facing bridge: approved metadata, native scenes and local licensed sources. */
import {existsSync,readFileSync,realpathSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {python} from './paths.mjs';
import {listMotion,getMotion} from './motion_catalog.mjs';
import {importMotionAsset,resolveMotionAsset,motionSoundCues} from './motion_assets.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const [command,...args]=process.argv.slice(2);
const output=value=>console.log(JSON.stringify(value,null,2));
const usage='clideo motion list [--intent INTENT] | render SPEC OUT [--check|--frame N --still PNG] | import ID SOURCE | resolve ID | cues EVENTS [--at S] [--out CUES]';
try {
  if(command==='list') {
    if(args.length && (args.length!==2 || args[0]!=='--intent')) throw new Error(usage);
    output(listMotion({intent:args[1]}));
  } else if(command==='import' || command==='resolve') {
    if(args.length!==(command==='import'?2:1)) throw new Error(usage);
    const entry=getMotion(args[0]);
    output(command==='import'?importMotionAsset(entry,resolve(args[1])):resolveMotionAsset(entry));
  } else if(command==='render') {
    if(args.length<2) throw new Error(usage);
    const spec=JSON.parse(readFileSync(args[0],'utf8')),entry=getMotion(spec.effect);
    if(entry.kind!=='procedural') throw new Error('Private sources are resolved with motion resolve; render accepts original scene effects only');
    const result=spawnSync(python()[0],[join(here,'motion_render.py'),...args],{stdio:'inherit'});
    if(result.error) throw result.error;
    process.exitCode=result.status??1;
  } else if(command==='cues') {
    if(!args[0]) throw new Error(usage);
    let at=0,out;
    for(let i=1;i<args.length;i+=2) {
      if(!args[i+1]) throw new Error(usage);
      if(args[i]==='--at') at=Number(args[i+1]);
      else if(args[i]==='--out') out=args[i+1];
      else throw new Error(usage);
    }
    const track=JSON.parse(readFileSync(args[0],'utf8'));
    if(getMotion(track.effect).kind!=='procedural') throw new Error('Expected procedural scene events');
    const cues=motionSoundCues(track,{at,getEntry:getMotion});
    if(out) {
      const source=realpathSync(args[0]);
      const samePath=resolve(out)===source || (existsSync(out) && realpathSync(out)===source);
      const a=statSync(source),b=existsSync(out)?statSync(out):null;
      if(samePath || (b && a.dev===b.dev && a.ino===b.ino)) throw new Error('Cue output must not overwrite its input event track');
      const temporary=out+'.'+randomUUID()+'.tmp';
      try {writeFileSync(temporary,JSON.stringify(cues,null,2));renameSync(temporary,out);}
      finally {rmSync(temporary,{force:true});}
    } else output(cues);
  } else throw new Error(usage);
} catch(error) {console.error(`clideo motion: ${error.message}`);process.exitCode=1;}
