/** Approved local media and event-to-mixer boundary. No commercial bytes ship with the skill. */
import {createHash, randomUUID} from 'node:crypto';
import {closeSync, copyFileSync, existsSync, openSync, mkdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname, extname, join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

export const motionRegistryPath = () => resolve(process.env.CLIDEO_MOTION_LIBRARY || join(homedir(),'.config/clideo/motion-library.json'));
const sfxPath = () => resolve(process.env.CLIDEO_SFX_LIB || join(homedir(),'.config/clideo/sfx-library.json'));
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex');
function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path,'utf8'));
}
function privateEntry(entry) {
  if (!['private-audio','private-video'].includes(entry.kind) || !/^[a-z][a-z0-9-]+$/.test(entry.id) || !/^[a-f0-9]{64}$/.test(entry.sourceSHA || '')) {
    throw new Error('Only a cataloged private asset with an approved source identity can be imported or resolved');
  }
}
function checked(path,entry) {
  if (!existsSync(path)) throw new Error(`Missing approved asset ${entry.id}: ${path}; run clideo motion import ${entry.id} SOURCE`);
  if (digest(path)!==entry.sourceSHA) throw new Error(`Source hash/identity mismatch for ${entry.id}: ${path}`);
  return {id:entry.id,path:resolve(path),sha256:entry.sourceSHA,...(entry.kind==='private-video'?{audioApproved:false}:{}),...(entry.approvedSourceExcerpt?{excerpt:entry.approvedSourceExcerpt}:{})};
}
function readRegistry(path) {
  const data=readJson(path,{version:1,assets:{}});
  if (data.version!==1 || !data.assets || typeof data.assets!=='object' || Array.isArray(data.assets)) throw new Error(`Invalid motion registry: ${path}`);
  return data;
}
export function importMotionAsset(entry,source,{registryPath=motionRegistryPath()}={}) {
  privateEntry(entry);checked(source,entry);
  const probe=spawnSync('ffprobe',['-v','error','-show_streams','-of','json',resolve(source)],{encoding:'utf8'});
  if (probe.status!==0) throw new Error(`Cannot probe source: ${probe.error?.message || probe.stderr}`);
  const kind=entry.kind==='private-video'?'video':'audio';
  if (!JSON.parse(probe.stdout).streams.some(stream=>stream.codec_type===kind)) throw new Error(`Expected ${kind} source for ${entry.id}`);
  mkdirSync(dirname(registryPath),{recursive:true});
  const lock=registryPath+'.lock';
  let descriptor;
  try {descriptor=openSync(lock,'wx');}
  catch(error) {if(error.code==='EEXIST') throw new Error(`Motion registry import is locked by another process: ${lock}`); throw error;}
  try {
    writeFileSync(descriptor,JSON.stringify({pid:process.pid}));
    return storeImportedAsset(entry,source,registryPath);
  } finally {closeSync(descriptor);unlinkSync(lock);}
}
function storeImportedAsset(entry,source,registryPath) {
  const registry=readRegistry(registryPath);
  const extension=extname(entry.sourceRelativePath || source).toLowerCase();
  if (!['.wav','.mp3','.mp4','.mov'].includes(extension)) throw new Error(`Unsupported approved source extension: ${extension}`);
  const destination=join(dirname(registryPath),'motion-assets',entry.id+extension);
  mkdirSync(dirname(destination),{recursive:true});
  if (existsSync(destination)) checked(destination,entry);
  else {
    const temporary=destination+'.'+randomUUID()+'.tmp';
    try {copyFileSync(source,temporary);checked(temporary,entry);renameSync(temporary,destination);}
    finally {rmSync(temporary,{force:true});}
  }
  const asset=checked(destination,entry);
  registry.assets[entry.id]={path:asset.path,sha256:asset.sha256};
  const temporary=registryPath+'.'+randomUUID()+'.tmp';
  try {writeFileSync(temporary,JSON.stringify(registry,null,2));renameSync(temporary,registryPath);}
  finally {rmSync(temporary,{force:true});}
  return asset;
}
export function resolveMotionAsset(entry,{registryPath=motionRegistryPath(),sfxLibraryPath=sfxPath()}={}) {
  privateEntry(entry);
  if (entry.preferredExistingSfxId) {
    const library=readJson(sfxLibraryPath,{items:[]});
    if (!Array.isArray(library.items)) throw new Error(`Invalid SFX library: ${sfxLibraryPath}`);
    const existing=library.items.find(item=>item.id===entry.preferredExistingSfxId);
    if (existing?.path && existsSync(existing.path) && digest(existing.path)===entry.sourceSHA) return checked(existing.path,entry);
  }
  const cached=readRegistry(registryPath).assets[entry.id];
  if (!cached?.path || cached.sha256!==entry.sourceSHA) throw new Error(`Approved asset ${entry.id} is not registered; run clideo motion import ${entry.id} SOURCE`);
  return checked(cached.path,entry);
}

/** Returns mix.py's existing sfx schema. Reveal-only events intentionally have no default sound. */
export function motionSoundCues(track,{at=0,getEntry,resolveAsset=resolveMotionAsset}={}) {
  if (track.version!==1 || !Number.isFinite(track.fps) || track.fps<=0 || !Number.isFinite(track.duration) || track.duration<=0 || !Array.isArray(track.events) || !Number.isFinite(at)) throw new Error('Invalid motion event timing');
  const cues=[];
  let previous=-1;
  for (const event of track.events) {
    if (!['typing','click','reveal'].includes(event.type)) throw new Error(`Unknown motion event: ${event.type}`);
    if (!Number.isFinite(event.at) || event.at<0 || event.at>=track.duration || event.at<previous || !Number.isInteger(event.frame) || Math.abs(event.frame/track.fps-event.at)>1/track.fps) throw new Error('Invalid motion event timing');
    previous=event.at;
    if (event.type==='reveal') continue;
    if (event.type==='click' && at+event.at<0) continue;
    const entry=getEntry(event.type==='typing'?'keyboard':'ui-click');
    if (event.type==='typing') {
      if (!Number.isFinite(event.durationS) || event.durationS<=0 || event.at+event.durationS>track.duration+1/track.fps) throw new Error('Invalid typing event timing');
      if (entry.approvedSourceExcerpt && (entry.approvedSourceExcerpt.startS!==0 || event.durationS+(entry.sourceAudio?.onsetS ?? 0)>entry.approvedSourceExcerpt.durationS)) throw new Error('Typing exceeds the reviewed source excerpt; split into shorter visual beats or keep it silent');
    }
    if(event.type==='typing' && at+event.at+event.durationS<=0) continue;
    const asset=resolveAsset(entry);
    const onset=entry.sourceAudio?.onsetS ?? 0;
    const head=Math.max(0,onset-(at+event.at));
    const playedDuration=Number((event.durationS+onset-head).toFixed(6));
    cues.push({path:asset.path,atS:Number((at+event.at).toFixed(6)),align:'onset',peakDb:event.type==='typing'?-20:-18,...(event.type==='typing'?{durS:playedDuration,fadeInS:0.01,fadeOutS:0.03}:{})});
  }
  return cues;
}
