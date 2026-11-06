import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {test} from 'node:test';
import {python} from '../skills/clideo/scripts/paths.mjs';
const cli = resolve('skills/clideo/scripts/clideo.mjs');
const script = resolve('skills/clideo/scripts/reference.py');
const [py,...pyArgs] = python();
const run = (command,args) => spawnSync(command,args,{encoding:'utf8',env:{...process.env,CLIDEO_NO_UPDATE_CHECK:'1'}});
function ok(r) { assert.equal(r.status,0,r.stderr || r.stdout); return r; }
function reverse(...args) { return ok(run(py,[...pyArgs,script,...args])); }
const read = p => JSON.parse(readFileSync(p,'utf8'));
function fixture(t,rate='60',filter="color=c=black:s=160x90:r=60:d=1,drawbox=x=0:y=0:w=iw:h=ih:c=white:t=fill:enable='eq(n,30)'") {
  const dir=mkdtempSync(join(tmpdir(),'clideo-reverse-test-')); t.after(()=>rmSync(dir,{recursive:true}));
  const video=join(dir,'reference.mp4');
  ok(run('ffmpeg',['-v','error','-y','-f','lavfi','-i',filter,'-an','-r',rate,'-c:v','libx264','-crf','0','-pix_fmt','yuv420p',video]));
  return {dir,video};
}
test('native events preserve a single high-fps flash and ROI changes',t=>{
  const {dir,video}=fixture(t);
  const out=join(dir,'events.json'); reverse('events',video,'--out',out);
  const data=read(out); assert.equal(data.media.fps,'60/1'); assert.equal(data.media.frames,60);
  assert.deepEqual(data.events.filter(x=>x.kind==='flash').map(x=>[x.frame,x.endFrame]),[[30,31]]);
  const frames=join(dir,'frames'); reverse('frames',video,frames,'--range','29,32','--roi','0,0,80,45');
  assert.deepEqual(read(join(frames,'frames.json')).frames.map(x=>x.frame),[29,30,31]);
  assert.ok(existsSync(join(frames,'sheet.png')));
});
test('start uses picture duration and rational fps, protects source and refuses overwrite',t=>{
  const {dir,video}=fixture(t,'30000/1001','color=c=red:s=160x90:r=30000/1001:d=1');
  const before=readFileSync(video); const project=join(dir,'project');
  ok(run(process.execPath,[cli,'reverse','start',video,project]));
  const data=read(join(project,'project.json'));
  assert.equal(data.media.fps,'30000/1001'); assert.equal(data.media.frames,30);
  assert.equal(data.media.duration,30*1001/30000); assert.equal(data.shots[0].status,'pending');
  assert.deepEqual(readFileSync(video),before);
  const attempt=run(py,[...pyArgs,script,'start',video,project]);
  assert.notEqual(attempt.status,0); assert.match(attempt.stderr,/exist|empty/i);
  assert.equal(read(join(project,'project.json')).shots[0].status,'pending');
});
test('ink reports foreground bounds and rejects invalid regions',t=>{
  const {dir,video}=fixture(t,'30','color=c=white:s=160x90:r=30:d=1,drawbox=x=20:y=30:w=60:h=20:c=black:t=fill');
  const out=join(dir,'ink.json'); reverse('ink',video,'--frame','0','--roi','0,0,160,90','--out',out);
  assert.deepEqual(read(out).bounds,[20,30,60,20]);
  const r=run(py,[...pyArgs,script,'ink',video,'--roi','-1,0,160,90','--out',out]);
  assert.notEqual(r.status,0); assert.match(r.stderr,/ROI|region/i);
});
test('editable native layers render and compare against their reference',t=>{
  const {dir,video}=fixture(t,'30','color=c=white:s=160x90:r=30:d=1,drawbox=x=20:y=30:w=60:h=20:c=black:t=fill');
  const project=join(dir,'project'); reverse('start',video,project);
  const file=join(project,'project.json'); const data=read(file);
  const unfinished=run(py,[...pyArgs,script,'check',project]); assert.notEqual(unfinished.status,0);
  data.shots[0].status='rebuilt'; data.shots[0].background='#ffffff';
  data.shots[0].layers=[{id:'measured-box',type:'rect',x:20,y:30,width:60,height:20,color:'#000000'}];
  writeFileSync(file,JSON.stringify(data)); reverse('check',project);
  const rendered=join(dir,'rebuilt.mp4'); reverse('render',project,rendered);
  const report=join(dir,'comparison'); reverse('compare',video,rendered,report);
  const result=read(join(report,'comparison.json'));
  assert.equal(result.durationDeltaFrames,0); assert.equal(result.comparedFrames,30);
  assert.ok(result.visual.meanSsim>0.98,JSON.stringify(result.visual));
  assert.deepEqual(result.cuts.missing,[]); assert.equal(result.audio.status,'both-silent');
  assert.ok(existsSync(join(report,'worst.png'))); assert.ok(existsSync(join(report,'report.md')));
});
test('comparison identifies missing cuts, a shortened render and the changed region',t=>{
  const {dir,video}=fixture(t,'30',"color=c=red:s=160x90:r=30:d=1,drawbox=x=0:y=0:w=iw:h=ih:c=blue:t=fill:enable='gte(n,15)'");
  const shorter=join(dir,'shorter.mp4');
  ok(run('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=red:s=160x90:r=30:d=0.8','-pix_fmt','yuv420p',shorter]));
  const out=join(dir,'diff'); reverse('compare',video,shorter,out);
  const result=read(join(out,'comparison.json'));
  assert.equal(result.durationDeltaFrames,-6); assert.equal(result.comparedFrames,24);
  assert.deepEqual(result.cuts.missing.map(x=>x.frame),[15]);
  assert.ok(result.visual.worst.some(x=>x.frame>=15 && x.ssim<0.5));
  assert.ok(result.visual.worst[0].worstCell.bounds.length===4);
});
test('layer validation rejects unknown types, duplicate IDs and source passthrough',t=>{
  const {dir,video}=fixture(t); const project=join(dir,'p'); reverse('start',video,project);
  const file=join(project,'project.json'),data=read(file); data.shots[0].status='rebuilt';
  data.shots[0].layers=[{id:'a',type:'video',src:video,x:0,y:0,width:160,height:90}];
  writeFileSync(file,JSON.stringify(data));
  let result=run(py,[...pyArgs,script,'check',project]); assert.notEqual(result.status,0); assert.match(result.stderr,/reference|passthrough/i);
  data.shots[0].layers=[{id:'a',type:'oops'}]; writeFileSync(file,JSON.stringify(data));
  result=run(py,[...pyArgs,script,'check',project]); assert.notEqual(result.status,0); assert.match(result.stderr,/type/i);
});
test('audio comparison finds delayed nonperiodic audio and reports missing audio',t=>{
  const {dir,video}=fixture(t,'30','color=c=red:s=160x90:r=30:d=3');
  const withAudio=join(dir,'audio.mp4'),delayed=join(dir,'delayed.mp4');
  const wave=join(dir,'voice.wav');
  const generate=run(py,[...pyArgs,'-c',"import wave,numpy as np,sys; r=np.random.default_rng(11); a=r.normal(0,0.15,48000); a[:1000]=0; a[3000:6200]*=0.01; a[12000:18100]*=0.05; a[22000:27000]*=0.01; a[35000:42000]*=0.02; w=wave.open(sys.argv[1],'wb'); w.setparams((1,2,16000,0,'NONE','not compressed')); w.writeframes((a*32767).astype('<i2').tobytes()); w.close()",wave]); ok(generate);
  ok(run('ffmpeg',['-v','error','-y','-i',video,'-i',wave,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac',withAudio]));
  ok(run('ffmpeg',['-v','error','-y','-i',withAudio,'-af','adelay=200:all=1','-c:v','copy',delayed]));
  const out=join(dir,'audio-diff'); reverse('compare',withAudio,delayed,out);
  const result=read(join(out,'comparison.json'));
  assert.equal(result.audio.status,'measured'); assert.ok(Math.abs(result.audio.offsetSeconds-0.2)<0.025,JSON.stringify(result.audio));
  const missing=join(dir,'missing'); reverse('compare',withAudio,video,missing);
  assert.equal(read(join(missing,'comparison.json')).audio.status,'missing-candidate-audio');
});
test('keyframed layer positions are deterministic at native frames',t=>{
  const {dir,video}=fixture(t,'30','color=c=white:s=160x90:r=30:d=1'); const project=join(dir,'p');
  reverse('start',video,project); const file=join(project,'project.json'),data=read(file);
  data.shots[0].status='rebuilt'; data.shots[0].background='#ffffff';
  data.shots[0].layers=[{id:'moving',type:'rect',x:0,y:20,width:10,height:10,color:'#000000',keyframes:[{frame:10,x:100,ease:'linear'}]}];
  writeFileSync(file,JSON.stringify(data)); const rendered=join(dir,'move.mp4'); reverse('render',project,rendered);
  const ink=join(dir,'ink.json'); reverse('ink',rendered,'--frame','5','--out',ink); assert.deepEqual(read(ink).bounds,[50,20,10,10]);
  const inkEnd=join(dir,'ink-end.json'); reverse('ink',rendered,'--frame','20','--out',inkEnd); assert.deepEqual(read(inkEnd).bounds,[100,20,10,10]);
  data.shots[0].layers.push({...data.shots[0].layers[0]}); writeFileSync(file,JSON.stringify(data));
  const duplicate=run(py,[...pyArgs,script,'check',project]); assert.notEqual(duplicate.status,0); assert.match(duplicate.stderr,/unique/i);
});
test('video sub-assets and images render as independent layers',t=>{
  const {dir,video}=fixture(t,'30','color=c=white:s=160x90:r=30:d=1'); const project=join(dir,'p');
  const asset=join(dir,'asset.mp4'); ok(run('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=blue:s=40x40:r=30:d=1','-pix_fmt','yuv420p',asset]));
  reverse('start',video,project); const file=join(project,'project.json'),data=read(file);
  data.shots[0].status='rebuilt'; data.shots[0].background='#ffffff';
  data.shots[0].layers=[{id:'clip',type:'video',src:asset,x:20,y:20,width:40,height:40}];
  writeFileSync(file,JSON.stringify(data)); const rendered=join(dir,'asset-render.mp4'); reverse('render',project,rendered);
  const out=join(dir,'ink.json'); reverse('ink',rendered,'--out',out); assert.deepEqual(read(out).bounds,[20,20,40,40]);
});
test('comparison records extra cuts and refuses to invent lag for silence',t=>{
  const {dir,video}=fixture(t,'30','color=c=red:s=160x90:r=30:d=1');
  const edited=join(dir,'edited.mp4'); ok(run('ffmpeg',['-v','error','-y','-f','lavfi','-i',"color=c=red:s=160x90:r=30:d=1,drawbox=x=0:y=0:w=iw:h=ih:c=blue:t=fill:enable='gte(n,15)'",'-pix_fmt','yuv420p',edited]));
  const out=join(dir,'out'); reverse('compare',video,edited,out); assert.deepEqual(read(join(out,'comparison.json')).cuts.extra.map(x=>x.frame),[15]);
  const a=join(dir,'a.mp4'),b=join(dir,'b.mp4');
  for (const dest of [a,b]) ok(run('ffmpeg',['-v','error','-y','-i',video,'-f','lavfi','-i','anullsrc=r=8000:cl=mono','-map','0:v','-map','1:a','-c:v','copy','-t','1',dest]));
  const silence=join(dir,'silence'); reverse('compare',a,b,silence);
  assert.equal(read(join(silence,'comparison.json')).audio.status,'ambiguous');
  assert.equal(read(join(silence,'comparison.json')).audio.offsetSeconds,null);
});
test('picture duration ignores long audio; VFR is rejected for reconstruction',t=>{
  const {dir,video}=fixture(t,'30','color=c=red:s=160x90:r=30:d=1');
  const long=join(dir,'long.mp4'); ok(run('ffmpeg',['-v','error','-y','-i',video,'-f','lavfi','-i','sine=duration=2','-map','0:v','-map','1:a','-c:v','copy',long]));
  const project=join(dir,'p'); reverse('start',long,project); assert.equal(read(join(project,'project.json')).media.frames,30); assert.equal(read(join(project,'project.json')).media.duration,1);
  const vfr=join(dir,'vfr.mp4'); ok(run('ffmpeg',['-v','error','-y','-i',video,'-vf',"select='lt(n,15)+not(mod(n,2))'",'-fps_mode','vfr',vfr]));
  const attempt=run(py,[...pyArgs,script,'start',vfr,join(dir,'vfr-project')]); assert.notEqual(attempt.status,0); assert.match(attempt.stderr,/Variable frame rate/);
});
test('full-resolution ROI comparison exposes local text changes',t=>{
  const {dir,video}=fixture(t,'30','color=c=white:s=160x90:r=30:d=1');
  const other=join(dir,'other.mp4'); ok(run('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=white:s=160x90:r=30:d=1,drawbox=x=10:y=10:w=20:h=10:c=black:t=fill','-pix_fmt','yuv420p',other]));
  const out=join(dir,'roi'); reverse('compare',video,other,out,'--roi','0,0,40,30','--side','1280');
  const result=read(join(out,'comparison.json')); assert.deepEqual(result.roi,[0,0,40,30]); assert.ok(result.visual.meanSsim<0.8);
});
test('extract freezes a cropped native-frame subclip without overwriting',t=>{
  const {dir,video}=fixture(t); const clip=join(dir,'crop.mp4');
  reverse('extract',video,clip,'--range','29,32','--roi','0,0,80,40');
  const out=join(dir,'e.json'); reverse('events',clip,'--out',out);
  const result=read(out); assert.equal(result.media.width,80); assert.equal(result.media.height,40); assert.equal(result.media.frames,3);
  assert.notEqual(run(py,[...pyArgs,script,'extract',video,clip,'--range','29,32']).status,0);
});
test('measurement outputs and extraction provenance never overwrite existing files',t=>{
  const {dir,video}=fixture(t); const before=readFileSync(video);
  for (const tool of ['events','ink']) {
    const result=run(py,[...pyArgs,script,tool,video,'--out',video]);
    assert.notEqual(result.status,0); assert.deepEqual(readFileSync(video),before);
  }
  const crop=join(dir,'crop.mp4'),sidecar=crop+'.source.json'; writeFileSync(sidecar,'existing provenance');
  const result=run(py,[...pyArgs,script,'extract',video,crop,'--range','0,10']);
  assert.notEqual(result.status,0); assert.equal(readFileSync(sidecar,'utf8'),'existing provenance'); assert.equal(existsSync(crop),false);
});
test('comparison supports a narrow valid ROI without empty spatial cells',t=>{
  const {dir,video}=fixture(t); const out=join(dir,'tiny');
  reverse('compare',video,video,out,'--roi','0,0,1,1');
  const data=read(join(out,'comparison.json')); assert.equal(data.visual.meanSsim,1);
});
test('a whole-frame subclip exported from the reference is not accepted as reconstruction',t=>{
  const {dir,video}=fixture(t); const project=join(dir,'p'); reverse('start',video,project);
  const asset=join(dir,'reference-copy.mp4'); reverse('extract',video,asset,'--range','0,60');
  const file=join(project,'project.json'),data=read(file); data.shots[0].status='rebuilt';
  data.shots[0].layers=[{id:'passthrough',type:'video',src:asset,x:0,y:0,width:160,height:90}]; writeFileSync(file,JSON.stringify(data));
  const result=run(py,[...pyArgs,script,'check',project]); assert.notEqual(result.status,0); assert.match(result.stderr,/passthrough|reference/i);
});
test('video layers reject VFR instead of retiming on an average clock',t=>{
  const {dir,video}=fixture(t,'30','color=c=red:s=160x90:r=30:d=2'); const asset=join(dir,'vfr.mp4');
  ok(run('ffmpeg',['-v','error','-y','-i',video,'-vf',"select='lt(n,15)+not(mod(n,2))'",'-fps_mode','vfr',asset]));
  const project=join(dir,'p'); reverse('start',video,project); const file=join(project,'project.json'),data=read(file);
  data.shots[0].status='rebuilt'; data.shots[0].layers=[{id:'vfr',type:'video',src:asset,x:0,y:0,width:160,height:90,playbackRate:0.5}];
  writeFileSync(file,JSON.stringify(data)); const result=run(py,[...pyArgs,script,'check',project]);
  assert.notEqual(result.status,0); assert.match(result.stderr,/Variable frame rate|VFR/i);
});
test('caption-region events expose a local switch that is not a whole-scene cut',t=>{
  const {dir,video}=fixture(t,'30',"color=c=white:s=160x90:r=30:d=1,drawbox=x=10:y=10:w=20:h=10:c=black:t=fill:enable='gte(n,15)'");
  const whole=join(dir,'whole.json'),roi=join(dir,'roi.json');
  reverse('events',video,'--out',whole); reverse('events',video,'--out',roi,'--roi','0,0,40,30');
  assert.equal(read(whole).events.length,0); assert.deepEqual(read(roi).events.map(x=>x.frame),[15]);
});
test('rotated media is measured in displayed pixel coordinates',t=>{
  const {dir,video}=fixture(t,'30','color=c=white:s=160x90:r=30:d=1'); const rotated=join(dir,'rotated.mp4');
  ok(run('ffmpeg',['-v','error','-y','-i',video,'-c','copy','-metadata:s:v:0','rotate=90',rotated]));
  const out=join(dir,'r.json'); reverse('events',rotated,'--out',out); const data=read(out);
  assert.equal(data.media.width,90); assert.equal(data.media.height,160); assert.equal(data.media.frames,30);
});
