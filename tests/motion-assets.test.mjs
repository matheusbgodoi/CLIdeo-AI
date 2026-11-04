import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {linkSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {test, after} from 'node:test';
import {importMotionAsset, resolveMotionAsset, motionSoundCues} from '../skills/clideo/scripts/motion_assets.mjs';
const root=mkdtempSync(join(tmpdir(),'clideo-motion-assets-'));
after(()=>rmSync(root,{recursive:true,force:true}));
const source=join(root,'click.wav');
const generated=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=1000:duration=0.2','-y',source]);
assert.equal(generated.status,0,String(generated.stderr));
const bytes=readFileSync(source), sha=createHash('sha256').update(bytes).digest('hex');
const entry={id:'ui-click',kind:'private-audio',sourceSHA:sha,sourceRelativePath:'click.wav',preferredExistingSfxId:'click-10'};
const options={registryPath:join(root,'private','library.json'),sfxLibraryPath:join(root,'absent.json')};
test('import copies the approved bytes privately and resolution detects later tampering',()=>{
 const asset=importMotionAsset(entry,source,options);
 assert.notEqual(asset.path,source);assert.equal(asset.sha256,sha);
 assert.deepEqual(readFileSync(asset.path),bytes);
 assert.equal(resolveMotionAsset(entry,options).path,asset.path);
 writeFileSync(asset.path,'changed');
 assert.throws(()=>resolveMotionAsset(entry,options),/hash|identity/i);
 writeFileSync(asset.path,bytes);
});
test('an unapproved source is rejected before private state is created',()=>{
 const wrong=join(root,'wrong.wav');writeFileSync(wrong,'different');
 assert.throws(()=>importMotionAsset(entry,wrong,options),/hash|identity/i);
 assert.deepEqual(readFileSync(source),bytes);
});
test('same catalog ID is insufficient: existing SFX must match approved bytes',()=>{
 const lib=join(root,'sfx.json');writeFileSync(lib,JSON.stringify({items:[{id:'click-10',path:source}]}));
 assert.equal(resolveMotionAsset(entry,{...options,sfxLibraryPath:lib}).path,source);
 writeFileSync(lib,JSON.stringify({items:[{id:'click-10',path:join(root,'wrong.wav')}]}));
 assert.notEqual(resolveMotionAsset(entry,{...options,sfxLibraryPath:lib}).path,join(root,'wrong.wav'));
});
test('continuous keyboard audio is trimmed to the picture interval and offset into the reel',()=>{
 const events={version:1,effect:'search-answer',fps:30,duration:6,events:[{type:'typing',at:0.5,frame:15,durationS:2},{type:'click',at:3,frame:90},{type:'reveal',at:3.2,frame:96}]};
 const lookup=id=>({id,kind:'private-audio',sourceSHA:sha,sourceRelativePath:'click.wav',approvedSourceExcerpt:{startS:0,durationS:5.5}});
 const resolve=()=>({path:source,sha256:sha});
 const cues=motionSoundCues(events,{at:4,getEntry:lookup,resolveAsset:resolve});
 assert.equal(cues.length,2);assert.equal(cues[0].atS,4.5);assert.equal(cues[0].durS,2);assert.equal(cues[1].atS,7);
 assert.equal(cues[0].align,'onset');assert.ok(cues[0].peakDb<0);
});
test('invalid timing and unheard keyboard tail do not produce cues',()=>{
 const base={version:1,effect:'search-answer',fps:30,duration:8,events:[{type:'typing',at:0,frame:0,durationS:7}]};
 const options={getEntry:id=>({id,approvedSourceExcerpt:{startS:0,durationS:5.5}}),resolveAsset:()=>({path:source})};
 assert.throws(()=>motionSoundCues(base,options),/excerpt|reviewed/i);
 assert.throws(()=>motionSoundCues({...base,events:[{type:'click',at:-1,frame:0}]},options),/timing/i);
});

test('measured leading silence is included so keyboard ends with the last typed frame',()=>{
 const track={version:1,effect:'search-answer',fps:30,duration:6,events:[{type:'typing',at:1,frame:30,durationS:2}]};
 const lookup=id=>({id,sourceAudio:{onsetS:0.289},approvedSourceExcerpt:{startS:0,durationS:5.5}});
 const cues=motionSoundCues(track,{getEntry:lookup,resolveAsset:()=>({path:source})});
 assert.equal(cues[0].durS,2.289);
 assert.throws(()=>motionSoundCues({...track,events:[{type:'typing',at:0,frame:0,durationS:5.3}]},{getEntry:lookup,resolveAsset:()=>({path:source})}),/excerpt/);
});

test('cue CLI preserves its input through same-file and hardlink aliases',()=>{
 const script=new URL('../skills/clideo/scripts/motion.mjs',import.meta.url);
 const track=join(root,'track.json');const input=JSON.stringify({version:1,effect:'search-bar',fps:30,duration:2,events:[]});writeFileSync(track,input);
 const result=spawnSync(process.execPath,[script.pathname,'cues',track,'--out',track],{encoding:'utf8'});
 assert.notEqual(result.status,0);assert.match(result.stderr,/overwrite/);assert.equal(readFileSync(track,'utf8'),input);
 const alias=join(root,'alias.json');linkSync(track,alias);
 const linked=spawnSync(process.execPath,[script.pathname,'cues',track,'--out',alias],{encoding:'utf8'});
 assert.notEqual(linked.status,0);assert.match(linked.stderr,/overwrite/);assert.equal(readFileSync(track,'utf8'),input);
});

test('concurrent real imports preserve every successful registration and fail closed when locked',async()=>{
 const {spawn}=await import('node:child_process');
 const {mkdirSync}=await import('node:fs');
 const parallelRegistry=join(root,'parallel','registry.json');mkdirSync(join(root,'parallel'));
 writeFileSync(parallelRegistry+'.lock',JSON.stringify({pid:process.pid}));
 assert.throws(()=>importMotionAsset(entry,source,{registryPath:parallelRegistry}),/locked/);
 rmSync(parallelRegistry+'.lock');
 const moduleUrl=new URL('../skills/clideo/scripts/motion_assets.mjs',import.meta.url).href;
 const jobs=Array.from({length:8},(_,i)=>{
  const definition={...entry,id:`sound-${i}`};
  const code=`import {importMotionAsset} from ${JSON.stringify(moduleUrl)};try {importMotionAsset(${JSON.stringify(definition)},${JSON.stringify(source)},{registryPath:${JSON.stringify(parallelRegistry)}})}catch(e){console.error(e.message);process.exit(1)}`;
  return new Promise(resolve=>{const child=spawn(process.execPath,['--input-type=module','-e',code]);let stderr='';child.stderr.on('data',d=>stderr+=d);child.on('exit',status=>resolve({id:definition.id,status,stderr}));});
 });
 const results=await Promise.all(jobs);const registry=JSON.parse(readFileSync(parallelRegistry));
 const successful=results.filter(r=>r.status===0).map(r=>r.id).sort();assert.ok(successful.length);
 assert.deepEqual(Object.keys(registry.assets).sort(),successful);
 for(const failed of results.filter(r=>r.status!==0))assert.match(failed.stderr,/locked/);
});

test('a head-trimmed scene keeps only audible overlap and lets mixer trim source head',()=>{
 const track={version:1,effect:'search-answer',fps:30,duration:6,events:[{type:'click',at:0,frame:0},{type:'typing',at:1,frame:30,durationS:2}]};
 const cues=motionSoundCues(track,{at:-1.5,getEntry:id=>({id,sourceAudio:{onsetS:.289},approvedSourceExcerpt:{startS:0,durationS:5.5}}),resolveAsset:()=>({path:source})});
 assert.equal(cues.length,1);assert.equal(cues[0].atS,-.5);assert.equal(cues[0].durS,1.5);
});
