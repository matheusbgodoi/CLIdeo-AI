import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {join} from 'node:path';
import {after, test} from 'node:test';

const root = mkdtempSync(join(tmpdir(), 'clideo-edit-intent-'));
after(() => rmSync(root, {recursive: true, force: true}));
// Illustrative Portuguese speech: "I nearly discarded this code before testing."
const words = 'Eu quase descartei este código antes de testar.'.split(' ').map((word, i) => ({word, start: i * .4, end: i * .4 + .35}));
const base = {language: 'pt-BR', blocks: [{mode: 'hook', from: 0, to: 8, style: 'glow'}]};
let index = 0;
function plan(extra) {
  const id = ++index;
  const source = join(root, `${id}-spec.json`), out = join(root, `${id}-plan.json`), transcript = join(root, `${id}-words.json`);
  writeFileSync(source, JSON.stringify({...base, ...extra}));
  writeFileSync(transcript, JSON.stringify(words));
  const result = spawnSync(process.execPath, [new URL('../skills/clideo/scripts/make-plan.mjs', import.meta.url).pathname, '--words', transcript, '--spec', source, '--out', out], {encoding: 'utf8'});
  return {...result, props: result.status === 0 ? JSON.parse(readFileSync(out)) : undefined};
}

test('viral intent requires an independently authored opening headline instead of silently copying speech', () => {
  const result = plan({editingIntent: 'viral-short'});
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /openingHook/);
});

const headline = {text: 'Teste antes de jogar seu trabalho fora', avoidRects: []}; // "Test before discarding your work."
test('complementary opening keeps every spoken token and timestamp while using simple captions', () => {
  const result = plan({editingIntent: 'viral-short', openingHook: headline});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.props.hookStrategy, 'complementary');
  assert.equal(result.props.blocks[0].mode, 'simple');
  assert.deepEqual(result.props.blocks.flatMap(b => b.words), words.map(w => ({word: w.word, startMs: Math.round(w.start * 1000), endMs: Math.round(w.end * 1000)})));
  assert.equal(result.props.openingHook.startMs, 0);
  assert.equal(result.props.openingHook.endMs, 3000);
  assert.match(result.stderr, /meaning and evidence/);
});

test('legacy plans and nonviral intentions keep the existing spoken hook', () => {
  const legacy = plan({});
  assert.equal(legacy.status, 0, legacy.stderr);
  assert.equal(legacy.props.editingIntent, undefined);
  assert.equal(legacy.props.blocks[0].mode, 'hook');
  for (const editingIntent of ['ad', 'long-form', 'standard']) {
    const result = plan({editingIntent});
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.props.blocks[0].mode, 'hook');
    assert.equal(result.props.openingHook, undefined);
  }
});

test('explicit verbatim and no-hook requests override the viral default', () => {
  const verbatim = plan({editingIntent: 'viral-short', hookStrategy: 'verbatim'});
  assert.equal(verbatim.status, 0, verbatim.stderr);
  assert.equal(verbatim.props.blocks[0].mode, 'hook');
  const none = plan({editingIntent: 'viral-short', hookStrategy: 'none'});
  assert.equal(none.status, 0, none.stderr);
  assert.equal(none.props.blocks[0].mode, 'simple');
  assert.deepEqual(none.props.blocks[0].words, verbatim.props.blocks[0].words);
  assert.notEqual(plan({hookStrategy: 'none', openingHook: headline}).status, 0);
});

test('literal copies, unmeasured exclusions and impossible timeline holds fail before a plan is written', () => {
  const duplicate = plan({editingIntent: 'viral-short', openingHook: {...headline, text: 'EU QUASE DESCARTEI ESTE CÓDIGO!'}});
  assert.notEqual(duplicate.status, 0);
  assert.match(duplicate.stderr, /repeats the spoken/);
  const unmeasured = plan({openingHook: {text: headline.text}});
  assert.notEqual(unmeasured.status, 0);
  assert.match(unmeasured.stderr, /avoidRects/);
  const beyond = plan({durationInSeconds: 2, openingHook: headline});
  assert.notEqual(beyond.status, 0);
  assert.match(beyond.stderr, /ends after/);
  assert.notEqual(plan({openingHook: {...headline, endMs: 0}}).status, 0);
});

test('a complementary opening cannot silently overlay a full editorial or CTA card', () => {
  const result = plan({openingHook: headline, blocks: [{mode: 'editorial', from: 0, to: 8}]});
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /simple spoken captions/);
});

test('explicit complementary treatment also works in an ad; invalid strategy names never silently fall back', () => {
  const ad = plan({editingIntent: 'ad', hookStrategy: 'complementary', openingHook: headline});
  assert.equal(ad.status, 0, ad.stderr);
  assert.equal(ad.props.blocks[0].mode, 'simple');
  assert.notEqual(plan({editingIntent: 'viral-ish'}).status, 0);
  assert.notEqual(plan({hookStrategy: 'random'}).status, 0);
});

const engine = process.env.CLIDEO_ENGINE || join(homedir(), 'Developer/clideo-engine');
test('check rejects directly edited props that contradict an explicit no-hook strategy', {skip: !existsSync(join(engine, 'node_modules/.bin/esbuild'))}, () => {
  const result = plan({editingIntent: 'viral-short', hookStrategy: 'none'});
  assert.equal(result.status, 0, result.stderr);
  result.props.blocks[0].mode = 'hook'; // A caller edited props after compilation.
  const file = join(root, 'contradictory-plan.json');
  writeFileSync(file, JSON.stringify(result.props));
  const checked = spawnSync(process.execPath, [new URL('../skills/clideo/scripts/check-plan.mjs', import.meta.url).pathname, file], {encoding: 'utf8'});
  assert.notEqual(checked.status, 0);
  assert.match(checked.stderr, /compiled|strategy|clideo plan/i);
});
