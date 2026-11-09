import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';

const cli = resolve('skills/clideo/scripts/clideo.mjs');
const run = (...args) => spawnSync(process.execPath, [cli, 'film', ...args], {
  encoding: 'utf8', env: {...process.env, CLIDEO_NO_UPDATE_CHECK: '1'},
});

test('film rejects unresolved clocks, broken intervals and out-of-scene events before creating anything', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-invalid-'));
  try {
    for (const change of [s => {s.clock = 'automatic';}, s => {s.scenes[0].from = 1;},
      s => {s.scenes[0].events[0].frame = 180;}, s => {s.scenes[0].durationInFrames = 179;},
      s => {s.scenes[0].type = 'image'; s.scenes[0].asset = './missing.png';}]) {
      const input = join(root, 'spec.json'), project = join(root, 'film'), value = spec();
      change(value); writeFileSync(input, JSON.stringify(value));
      assert.notEqual(run('new', project, '--spec', input).status, 0);
      assert.ok(!existsSync(project), 'invalid input must not leave a project');
    }
  } finally {rmSync(root, {recursive: true, force: true});}
});

test('film exports frame-derived picture events and opt-in mixer cues with trim and composition offset', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-cues-'));
  try {
    const input = join(root, 'spec.json'), project = join(root, 'film'), value = spec();
    value.scenes[0].events.push({frame: 60, type: 'reveal', sound: {category: 'pop', peakDb: -18}});
    writeFileSync(input, JSON.stringify(value));
    assert.equal(run('new', project, '--spec', input).status, 0);
    const result = run('cues', project, '--at', '2', '--trim-frames', '30');
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), [{category: 'pop', peakDb: -18, atS: 3, clipStartS: 2, clipEndS: 7}]);
    const events = run('events', project);
    assert.equal(events.status, 0, events.stderr);
    assert.deepEqual(JSON.parse(events.stdout).events.map(e => [e.frame, e.atS]), [[15, 0.5], [60, 2]]);
    assert.notEqual(run('cues', project, '--out', join(project, 'clideo-film.json')).status, 0);
    assert.equal(JSON.parse(readFileSync(join(project, 'clideo-film.json'))).schemaVersion, 1);
    assert.notEqual(run('check', project).status, 0, 'missing dependencies must not be reported as a complete check');
    const manifestOnly = run('check', project, '--manifest-only');
    assert.equal(manifestOnly.status, 0, manifestOnly.stderr);
    assert.equal(JSON.parse(manifestOnly.stdout).typecheck, 'not-run');
  } finally {rmSync(root, {recursive: true, force: true});}
});

test('film drops source-trimmed sounds before applying a positive insert offset and bounds straddling sounds', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-trim-'));
  try {
    const input = join(root, 'spec.json'), project = join(root, 'film'), value = spec();
    value.scenes[0].events = [
      {frame: 5, type: 'removed', sound: {category: 'pop'}},
      {frame: 15, type: 'straddling', durationInFrames: 60, sound: {category: 'keyboard'}},
    ];
    writeFileSync(input, JSON.stringify(value));
    assert.equal(run('new', project, '--spec', input).status, 0);
    const result = run('cues', project, '--at', '2', '--trim-frames', '30');
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), [{category: 'keyboard', atS: 1.5, durS: 2, clipStartS: 2, clipEndS: 3.5}]);
  } finally {rmSync(root, {recursive: true, force: true});}
});

test('film fails preflight when a declared local sound is absent', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-sound-'));
  try {
    const input = join(root, 'spec.json'), project = join(root, 'film'), value = spec();
    value.scenes[0].events[0].sound = {path: 'missing.wav'};
    writeFileSync(input, JSON.stringify(value));
    const result = run('new', project, '--spec', input);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /sound|ENOENT/);
    assert.ok(!existsSync(project));
  } finally {rmSync(root, {recursive: true, force: true});}
});

test('exported straddling cues trim the actual source audio at the insert start and stop at the event end', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-mix-'));
  try {
    const input = join(root, 'spec.json'), project = join(root, 'film'), sound = join(root, 'sound.wav');
    const encoded = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=0.5',
      '-f', 'lavfi', '-i', 'sine=frequency=880:duration=1.5', '-filter_complex', '[0:a][1:a]concat=n=2:v=0:a=1', sound], {encoding: 'utf8'});
    assert.equal(encoded.status, 0, encoded.stderr);
    const value = spec(); value.scenes[0].events = [{frame: 15, type: 'sound', durationInFrames: 60, sound: {path: 'sound.wav', gainDb: -6}}];
    writeFileSync(input, JSON.stringify(value));
    assert.equal(run('new', project, '--spec', input).status, 0);
    const exported = run('cues', project, '--at', '2', '--trim-frames', '30');
    assert.equal(exported.status, 0, exported.stderr);
    const plan = join(root, 'mix.json'), mix = join(root, 'mix.wav');
    writeFileSync(plan, JSON.stringify({duration: 5, sfx: JSON.parse(exported.stdout)}));
    const mixed = spawnSync(process.execPath, [cli, 'mix', plan, mix], {encoding: 'utf8', env: {...process.env, CLIDEO_NO_UPDATE_CHECK: '1'}});
    assert.equal(mixed.status, 0, mixed.stderr);
    const samples = (start, duration) => {
      const decoded = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(start), '-i', mix, '-t', String(duration), '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], {maxBuffer: 4 * 1024 * 1024});
      assert.equal(decoded.status, 0, decoded.stderr.toString());
      return new Float32Array(decoded.stdout.buffer.slice(decoded.stdout.byteOffset, decoded.stdout.byteOffset + decoded.stdout.byteLength));
    };
    assert.ok(samples(0, 1.99).every(v => Math.abs(v) < 0.001), 'no sound before the picture insert');
    const active = samples(2.1, 0.25);
    const crossings = active.slice(1).reduce((n, v, i) => n + (v * active[i] < 0 ? 1 : 0), 0);
    assert.ok(crossings > 400 && crossings < 480, 'the removed 220 Hz head must be gone; 880 Hz remains');
    assert.ok(samples(3.55, 0.25).every(v => Math.abs(v) < 0.001), 'no tail after the event interval');
    const ratePlan = JSON.parse(readFileSync(plan));
    ratePlan.sfx[0].rate = 2;
    writeFileSync(plan, JSON.stringify(ratePlan));
    const faster = spawnSync(process.execPath, [cli, 'mix', plan, mix], {encoding: 'utf8', env: {...process.env, CLIDEO_NO_UPDATE_CHECK: '1'}});
    assert.equal(faster.status, 0, faster.stderr);
    const sped = samples(2.1, 0.125);
    const fastCrossings = sped.slice(1).reduce((n, v, i) => n + (v * sped[i] < 0 ? 1 : 0), 0);
    assert.ok(fastCrossings > 400 && fastCrossings < 480, 'the retained tone changes pitch with playback rate');
    assert.ok(samples(2.6, 0.25).every(v => Math.abs(v) < 0.001), 'rate-adjusted source head must be cut in the playback clock');
    rmSync(JSON.parse(exported.stdout)[0].path);
    const missing = run('check', project, '--manifest-only');
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /Missing local sound in scene explain/);
  } finally {rmSync(root, {recursive: true, force: true});}
});
const spec = () => ({schemaVersion: 1, mode: 'mixed', clock: 'voice', width: 1080, height: 1920,
  fps: 30, durationInFrames: 180, safeZone: 'instagram-reels',
  scenes: [{id: 'explain', from: 0, durationInFrames: 180, type: 'title', title: 'Uma ideia clara',
    purpose: 'Explain the supplied narration', source: 'Supplied script',
    events: [{frame: 15, type: 'click'}]}]});

test('film scaffolds an isolated editable motion project without modifying an existing directory', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-'));
  try {
    const input = join(root, 'spec.json'), project = join(root, 'film');
    writeFileSync(input, JSON.stringify(spec()));
    const result = run('new', project, '--spec', input);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(readFileSync(join(project, 'clideo-film.json'))).clock, 'voice');
    assert.ok(existsSync(join(project, 'src', 'fx', 'Seam.tsx')));
    assert.ok(existsSync(join(project, 'package-lock.json')));
    assert.ok(!existsSync(join(project, 'node_modules')));
    writeFileSync(join(project, 'keep.txt'), 'owned material');
    const again = run('new', project, '--spec', input);
    assert.notEqual(again.status, 0);
    assert.match(again.stderr, /already exists/);
    assert.equal(readFileSync(join(project, 'keep.txt'), 'utf8'), 'owned material');
  } finally { rmSync(root, {recursive: true, force: true}); }
});

test('film copies supplied media and rejects changed bytes or a public symlink escape', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-media-'));
  try {
    const input = join(root, 'spec.json'), asset = join(root, 'picture.png'), project = join(root, 'film');
    writeFileSync(asset, 'fixture bytes');
    const value = spec(); Object.assign(value.scenes[0], {type: 'image', asset: 'picture.png'});
    writeFileSync(input, JSON.stringify(value));
    assert.equal(run('new', project, '--spec', input).status, 0);
    const copied = JSON.parse(readFileSync(join(project, 'clideo-film.json'))).scenes[0].asset;
    assert.equal(readFileSync(join(project, 'public', copied), 'utf8'), 'fixture bytes');
    assert.equal(run('check', project, '--manifest-only').status, 0);
    writeFileSync(join(project, 'public', copied), 'changed');
    assert.match(run('check', project, '--manifest-only').stderr, /Asset changed/);
    rmSync(join(project, 'public', copied)); symlinkSync(asset, join(project, 'public', copied));
    assert.match(run('check', project, '--manifest-only').stderr, /unsafe public asset/);
  } finally {rmSync(root, {recursive: true, force: true});}
});

test('film inspects decoded media and rejects a file with the wrong frame count', () => {
  const root = mkdtempSync(join(tmpdir(), 'clideo-film-inspect-'));
  try {
    const input = join(root, 'spec.json'), project = join(root, 'film'), video = join(root, 'picture.mp4');
    const value = spec(); Object.assign(value, {width: 160, height: 240, fps: 24, durationInFrames: 24});
    value.scenes[0].durationInFrames = 24;
    writeFileSync(input, JSON.stringify(value));
    assert.equal(run('new', project, '--spec', input).status, 0);
    const encoded = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=160x240:r=24:d=1',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video], {encoding: 'utf8'});
    assert.equal(encoded.status, 0, encoded.stderr);
    const accepted = run('inspect', project, video);
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.equal(JSON.parse(accepted.stdout).decodedFrames, 24);
    assert.equal(JSON.parse(accepted.stdout).visual, 'not-reviewed');
    value.durationInFrames = 48; value.scenes[0].durationInFrames = 48;
    writeFileSync(join(project, 'clideo-film.json'), JSON.stringify(value));
    const rejected = run('inspect', project, video);
    assert.notEqual(rejected.status, 0);
    assert.match(JSON.parse(rejected.stdout).failures.join(), /frame count/);
  } finally {rmSync(root, {recursive: true, force: true});}
});
