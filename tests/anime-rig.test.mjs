import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ESBUILD = join(process.env.CLIDEO_ENGINE || join(homedir(), 'Developer/clideo-engine'), 'node_modules/.bin/esbuild');
const rigTest = existsSync(ESBUILD) ? test : test.skip;

function loadRig(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clideo-rig-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'projects/keymatic-anime'), { recursive: true });
  cpSync(join(ROOT, 'skills/clideo/engine/remotion/clideo/lib/anime'), join(dir, 'lib/anime'), { recursive: true });
  cpSync(join(ROOT, 'skills/clideo/examples/golden-hour-anime/keymatic-anime/cast'), join(dir, 'projects/keymatic-anime/cast'), { recursive: true });
  writeFileSync(join(dir, 'entry.ts'), "export * from './projects/keymatic-anime/cast/creator'; export * from './projects/keymatic-anime/cast/gestures';");
  const out = join(dir, 'rig.cjs');
  const r = spawnSync(ESBUILD, [join(dir, 'entry.ts'), '--bundle', '--platform=node', '--format=cjs', `--outfile=${out}`, '--log-level=warning']);
  assert.equal(r.status, 0, String(r.stderr));
  return createRequire(import.meta.url)(out);
}
function joints(arm, side) {
  const shoulder = [side * 50, -163];
  const elbow = arm.elbowPoint ?? [shoulder[0] + 82 * Math.sin(arm.a), shoulder[1] + 82 * Math.cos(arm.a)];
  const wrist = arm.wristPoint ?? [elbow[0] + 74 * Math.sin(arm.a + arm.b), elbow[1] + 74 * Math.cos(arm.a + arm.b)];
  return { shoulder, elbow, wrist };
}
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

rigTest('a lateral fist bump keeps its elbow outside the shoulder through approach, contact and return', t => {
  const { herFistBumpArm, herBody, herHand } = loadRig(t);
  for (const side of [-1, 1]) for (const scale of [1.2, 2.05, 3.4]) for (const lean of [-.08, 0, .08]) {
    const p = { x: 360, y: 1440, s: scale, lean };
    const target = herBody(p, [side * 140, -73]);
    let previous;
    for (let frame = 0; frame <= 200; frame++) {
      const amount = frame <= 100 ? frame / 100 : (200 - frame) / 100;
      const arm = herFistBumpArm(p, side, target, amount);
      const { shoulder, elbow, wrist } = joints(arm, side);
      assert.ok(side * (elbow[0] - shoulder[0]) >= 0, 'elbow folds inward across the shoulder');
      assert.ok(elbow[1] > shoulder[1], 'elbow rises above the shoulder during this low contact');
      assert.ok(distance(shoulder, elbow) <= 82.001, 'upper arm stretches');
      assert.ok(distance(elbow, wrist) <= 74.001, 'forearm stretches');
      assert.ok(side * (wrist[0] - elbow[0]) >= 0, 'wrist crosses back over the elbow');
      if (previous) assert.ok(distance(elbow, previous) < 2, 'elbow changes branch abruptly');
      previous = elbow;
      if (amount === 1) assert.ok(distance(herHand({ ...p, [side < 0 ? 'armL' : 'armR']: arm }, side), target) < .001, 'fist misses its contact point');
    }
  }
});

rigTest('the approved cup grip stays on the handle side, within the bone lengths, and meets the lips', t => {
  const { holdCoffee, herHead, herBody } = loadRig(t);
  for (const s of [1.95, 2.2]) for (const worry of [0, 1]) for (const sip of [0, .5, 1]) for (let step = 0; step <= 100; step++) {
    const lift = step / 100;
    const p = holdCoffee({ x: 440, y: 1440, s, lean: lift * .035, headTilt: -.03 + worry * .1, nod: lift * .3 + worry * .6 }, lift, 0, sip);
    const { shoulder, elbow, wrist } = joints(p.armR, 1);
    assert.equal(p.armR.hand, 'cup');
    assert.equal(p.holdL, undefined);
    assert.ok(elbow[0] >= 50 && wrist[0] > 35, 'cup arm crosses to the opposite side');
    assert.ok(elbow[1] > shoulder[1]);
    assert.ok(distance(shoulder, elbow) <= 82.001 && distance(elbow, wrist) <= 74.001, 'cup arm stretches');
    assert.ok(Math.abs(Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) + Math.PI / 2) < .65, 'cup wrist twists away from the forearm');
    if (lift === 1) {
      const height = 62 * .9 * (1 - .13 * .7 * sip);
      const rim = herBody(p, [wrist[0] - 4 - .73 * 62, wrist[1] - 15 - .45 * height]);
      assert.ok(distance(rim, herHead(p, [0, 33])) < .001, 'rim misses the mouth');
    }
  }
});

rigTest('contact actions reject impossible targets instead of silently stretching or crossing the body', t => {
  const { herFistBumpArm, herBody } = loadRig(t);
  const p = { x: 360, y: 1440, s: 2.05 };
  for (const side of [-1, 1]) {
    assert.throws(() => herFistBumpArm(p, side, herBody(p, [-side * 140, -73]), 1), /arm side/);
    assert.throws(() => herFistBumpArm(p, side, herBody(p, [side * 400, -73]), 1), /forearm reach/);
  }
  assert.throws(() => herFistBumpArm(p, 1, [NaN, 0], 1), /arm side/);
  assert.throws(() => herFistBumpArm(p, 1, [640, 1290], 1.5), /amount/);
});
