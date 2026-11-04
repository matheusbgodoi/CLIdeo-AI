import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { python } from '../skills/clideo/scripts/paths.mjs';

const dir = mkdtempSync(join(tmpdir(), 'clideo-motion-test-'));
after(() => rmSync(dir, {recursive: true, force: true}));
const script = resolve('skills/clideo/scripts/motion_render.py');
const [py, ...prefix] = python();
function run(spec, name, extra = []) {
  const input = join(dir, name + '.json');
  const output = join(dir, name + '.mp4');
  writeFileSync(input, JSON.stringify(spec));
  return {...spawnSync(py, [...prefix, script, input, output, ...extra], {encoding:'utf8'}), output};
}
const base = {width:360,height:640,fps:10,duration:1};

test('search renderer produces a silent playable MP4 and frame-aligned interaction cues', () => {
  const rendered = run({...base,effect:'search-bar',query:'ação útil'}, 'search');
  assert.equal(rendered.status, 0, rendered.stderr);
  const p = spawnSync('ffprobe', ['-v','error','-show_entries','stream=codec_name,codec_type,width,height,nb_frames','-of','json',rendered.output], {encoding:'utf8'});
  assert.equal(p.status,0,p.stderr);
  const streams=JSON.parse(p.stdout).streams;
  assert.equal(streams.length,1);
  assert.equal(streams[0].codec_name,'h264');
  assert.equal(streams[0].width,360);
  assert.equal(streams[0].height,640);
  assert.equal(streams[0].nb_frames,'10');
  const cues=JSON.parse(readFileSync(rendered.output.replace(/\.mp4$/,'.events.json'),'utf8'));
  assert.ok(cues.events.some(c=>c.type==='typing'));
  assert.ok(cues.events.some(c=>c.type==='click'));
  for(const c of cues.events){assert.equal(c.at,c.frame/10);assert.ok(c.frame>=0&&c.frame<10);}
});

const variants = [
  {effect:'search-answer',query:'Como editar melhor?',results:[{title:'Cortes claros',detail:'Respeite cada palavra.'},{title:'Áudio limpo'}]},
  {effect:'neon-check',text:'Ação concluída'},
  {effect:'social-comments',comments:[{author:'Demonstração',text:'Uma explicação útil!',likes:12},{author:'Exemplo',text:'Conteúdo ilustrativo.'}]},
  {effect:'text-entrance',text:'Uma ideia por vez.'},
];
for(const variant of variants) test(`${variant.effect} renders real configurable content and decodes fully`, () => {
  const result=run({...base,...variant},variant.effect);
  assert.equal(result.status,0,result.stderr);
  const decode=spawnSync('ffmpeg',['-v','error','-i',result.output,'-f','null','-'],{encoding:'utf8'});
  assert.equal(decode.status,0,decode.stderr);
});

test('random frame seeks are identical and every changed pixel stays inside the declared slot', () => {
  const spec={...base,effect:'neon-check',text:'Aprovação',slot:{x:50,y:150,width:240,height:170},theme:{background:'#112233'}};
  const first=join(dir,'frame-a.png');const second=join(dir,'frame-b.png');
  const a=run(spec,'seek-a',['--frame','7','--still',first]);
  assert.equal(a.status,0,a.stderr);
  const middle=run(spec,'seek-middle',['--frame','0','--still',join(dir,'frame-middle.png')]);
  assert.equal(middle.status,0,middle.stderr);
  const b=run(spec,'seek-b',['--frame','7','--still',second]);
  assert.equal(b.status,0,b.stderr);
  assert.deepEqual(readFileSync(first),readFileSync(second));
  const pixels=spawnSync('ffmpeg',['-v','error','-i',first,'-f','rawvideo','-pix_fmt','rgb24','-']);
  assert.equal(pixels.status,0,String(pixels.stderr));
  let foreground=0;
  for(let y=0;y<640;y++)for(let x=0;x<360;x++){
    const i=(y*360+x)*3;const pixel=pixels.stdout.subarray(i,i+3);
    if(x<50||x>=290||y<150||y>=320)assert.deepEqual([...pixel],[17,34,51]);
    else if(pixel[0]!==17||pixel[1]!==34||pixel[2]!==51)foreground++;
  }
  assert.ok(foreground>100,'the declared slot contains rendered content');
});

test('invalid dimensions, protected areas, missing fonts, and unreadable overflow fail before output', () => {
  for(const [suffix,changes,reason] of [
    ['odd',{width:361},/width must be even/],
    ['nan',{duration:null},/duration must be a finite number/],
    ['reserved',{reservedRects:[{x:0,y:200,width:360,height:200}]},/overlaps reservedRects/],
    ['font',{fontPath:join(dir,'missing.ttf')},/fontPath/],
    ['overflow',{text:'palavra '.repeat(40),slot:{x:50,y:150,width:200,height:30}},/does not fit/],
  ]){
    const result=run({...base,effect:'text-entrance',text:'Conteúdo',...changes},'invalid-'+suffix,['--check']);
    assert.notEqual(result.status,0);assert.match(result.stderr,reason);
  }
});

test('changing supplied text changes pixels, and long accented content wraps without silent truncation', () => {
  const still=join(dir,'configured.png');const other=join(dir,'different.png');
  const spec={...base,effect:'text-entrance',text:'Organização, clareza e atenção: uma explicação por vez.',slot:{x:40,y:160,width:280,height:230}};
  const a=run(spec,'configured',['--frame','9','--still',still]);assert.equal(a.status,0,a.stderr);
  const b=run({...spec,text:'Uma frase diferente.'},'different',['--frame','9','--still',other]);assert.equal(b.status,0,b.stderr);
  assert.notDeepEqual(readFileSync(still),readFileSync(other));
  const check=run(spec,'fit',['--check']);assert.equal(check.status,0,check.stderr);
});

test('events sidecar cannot overwrite the input specification', () => {
  const input=join(dir,'collision.events.json');const output=join(dir,'collision.mp4');
  const original=JSON.stringify({...base,effect:'neon-check',text:'Preservar'});
  writeFileSync(input,original);
  const result=spawnSync(py,[...prefix,script,input,output],{encoding:'utf8'});
  assert.notEqual(result.status,0,'a colliding sidecar must be rejected');
  assert.equal(readFileSync(input,'utf8'),original);
  assert.match(result.stderr,/sidecar.*input spec/);
});

test('fully typed text preserves every glyph across hard wraps and explicit whitespace', () => {
  const check=spawnSync(py,[...prefix,'-c',`
import sys
sys.path.insert(0, sys.argv[1])
from PIL import Image
from motion_frames import MotionScene
for query in ['W'*65, 'Organização  e atenção: espaços preservados', 'primeira linha\\nsegunda linha']:
    scene=MotionScene({'effect':'search-bar','query':query})
    block=scene.blocks['query']
    complete=Image.new('RGBA',(scene.w,scene.h))
    typed=Image.new('RGBA',(scene.w,scene.h))
    block.paint(complete,0,0,'white')
    block.paint(typed,0,0,'white',text=query)
    assert complete.tobytes()==typed.tobytes(), 'Fully typed content lost glyphs: '+repr(query)
`,resolve('skills/clideo/scripts')],{encoding:'utf8'});
  assert.equal(check.status,0,check.stderr);
});

for(const effect of ['search-bar','search-answer']) test(`${effect} has a visible press on the exact emitted click frame`, () => {
  const spec={effect,query:'arquivo claro',...(effect==='search-answer'?{results:[{title:'Exemplo fornecido'}]}:{})};
  const before=join(dir,effect+'-before-click.png');const on=join(dir,effect+'-on-click.png');
  const a=run(spec,effect+'-press-a',['--frame','92','--still',before]);assert.equal(a.status,0,a.stderr);
  const b=run(spec,effect+'-press-b',['--frame','93','--still',on]);assert.equal(b.status,0,b.stderr);
  const events=JSON.parse(readFileSync(on.replace(/\.png$/,'.events.json'),'utf8'));
  assert.equal(events.events.find(e=>e.type==='click').frame,93);
  assert.equal(readFileSync(before).equals(readFileSync(on)),false,'press must change the visible picture at frame 93');
});

test('social comment panel opens with its first supplied comment already visible', () => {
  const still=join(dir,'comment-opening.png');
  const result=run({...base,effect:'social-comments',slot:{x:60,y:180,width:240,height:200},comments:[{author:'Exemplo',text:'Conteúdo desde o início.'}]},'comment-opening',['--frame','0','--still',still]);
  assert.equal(result.status,0,result.stderr);
  const decoded=spawnSync('ffmpeg',['-v','error','-i',still,'-vf','crop=180:60:80:230','-f','rawvideo','-pix_fmt','rgb24','-']);
  assert.equal(decoded.status,0,String(decoded.stderr));
  let inkPixels=0;
  for(let index=0;index<decoded.stdout.length;index+=3)if(decoded.stdout[index]<180&&decoded.stdout[index+1]<180&&decoded.stdout[index+2]<180)inkPixels++;
  assert.ok(inkPixels>20,'the opening card must contain body text, not an empty panel');
  const track=JSON.parse(readFileSync(still.replace(/\.png$/,'.events.json'),'utf8'));
  assert.equal(track.events.find(event=>event.target==='comment:0').frame,0);
  assert.equal(track.events.find(event=>event.target==='scene').frame,0);
});
