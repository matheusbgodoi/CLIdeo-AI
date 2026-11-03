// node --test tests/*.test.mjs — b-roll effects timing (lib/easeWizz, camera3d, typewriter, brollSfx), bundled with
// the engine workspace's esbuild (skipped without it).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE_DIR = process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine");
const ESBUILD = join(ENGINE_DIR, "node_modules", ".bin", "esbuild");
const t = existsSync(ESBUILD) ? test : test.skip;

let cached;
const load = () => {
  if (cached) return cached;
  const out = join(mkdtempSync(join(tmpdir(), "clideo-broll-")), "broll.cjs");
  const src = join(ROOT, "skills", "clideo", "engine", "remotion", "clideo", "lib", "brollSfxEntry.ts");
  const r = spawnSync(ESBUILD, [src, "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`, "--log-level=warning"]);
  assert.equal(r.status, 0, String(r.stderr));
  cached = createRequire(import.meta.url)(out);
  return cached;
};

t("every ease starts at 0 and ends at 1; overshooting curves overshoot", () => {
  const { EASES } = load();
  for (const [name, f] of Object.entries(EASES)) {
    assert.ok(Math.abs(f(0)) < 1e-6, `${name}(0)`);
    assert.ok(Math.abs(f(1) - 1) < 1e-3, `${name}(1)`);
  }
  const peak = (f) => Math.max(...Array.from({ length: 101 }, (_, i) => f(i / 100)));
  assert.ok(peak(EASES.backOut) > 1.05, "backOut overshoots");
  assert.ok(peak(EASES.elasticOut) > 1.05, "elasticOut overshoots");
  assert.ok(peak(EASES.expoOut) <= 1 + 1e-9, "expoOut does not");
});

t("a whizz is fastest in the middle, an expoOut at the start", () => {
  const { fastestAt } = load();
  assert.ok(Math.abs(fastestAt("whizz") - 0.5) < 0.03);
  assert.ok(fastestAt("expoOut") < 0.05);
  assert.ok(fastestAt("expoIn") > 0.95);
});

t("the camera holds before the first key, reaches each key, and zooms evenly in log space", () => {
  const { cameraAt } = load();
  const keys = [
    { atS: 1, fx: 0.2, fy: 0.3, zoom: 1, rx: 40 },
    { atS: 2, fx: 0.8, zoom: 4, rx: 0, ease: "linear" },
  ];
  assert.equal(cameraAt(keys, 0).rx, 40);
  const end = cameraAt(keys, 2);
  assert.deepEqual([end.fx, end.fy, end.zoom, end.rx], [0.8, 0.3, 4, 0]);
  assert.ok(Math.abs(cameraAt(keys, 1.5).zoom - 2) < 1e-9, "halfway from 1× to 4× is 2×");
});

t("camera throws get a whoosh at their fastest moment; drifts stay silent; highlights get their own sound", () => {
  const { screen3dCues } = load();
  const keys = [
    { atS: 0, fx: 0.5, fy: 0.5, zoom: 1, rx: 30 },
    { atS: 1, fx: 0.5, fy: 0.5, zoom: 1.03, rx: 29, ease: "linear" }, // drift
    { atS: 2, fx: 0.9, fy: 0.2, zoom: 2.5, rx: 5, ease: "whizz" }, // throw
  ];
  const cues = screen3dCues(keys, [{ atS: 2.2, kind: "marker" }, { atS: 2.6, kind: "circle" }], 10);
  const whooshes = cues.filter((c) => c.category === "whoosh");
  assert.equal(whooshes.length, 1);
  assert.ok(Math.abs(whooshes[0].atS - 11.5) < 0.03, `whoosh at ${whooshes[0].atS}`);
  assert.equal(whooshes[0].align, "peak");
  assert.deepEqual(cues.filter((c) => c.category !== "whoosh").map((c) => [c.atS, c.category]), [[12.2, "scribble"], [12.6, "pop"]]);
});

t("typing is repeatable per seed, one key cue per strike, a return cue between lines", () => {
  const { typeText, typewriterCues } = load();
  const a = typeText(["ab c.", "de"], { seed: 3, cps: 10 });
  const b = typeText(["ab c.", "de"], { seed: 3, cps: 10 });
  assert.deepEqual(a, b);
  assert.equal(a.strikes.length, 7);
  assert.ok(a.strikes.every((s, i) => i === 0 || s.atS > a.strikes[i - 1].atS), "strikes move forward in time");
  assert.equal(a.returns.length, 1);
  assert.ok(a.returns[0].atS > a.strikes[4].atS && a.returns[0].atS < a.strikes[5].atS);
  const cues = typewriterCues(a, 2);
  assert.equal(cues.filter((c) => /typewriter key/.test(c.find)).length, 6);
  assert.equal(cues.filter((c) => c.find === "typewriter space").length, 1);
  assert.equal(cues.filter((c) => c.find === "typewriter ending").length, 2, "the carriage return and the bell at the end");
  assert.equal(typewriterCues(a, 2, 11, null).filter((c) => c.find === "typewriter ending").length, 1, "endBell off");
  assert.ok(cues.every((c) => c.rate === undefined || (c.rate > 0.9 && c.rate < 1.1)));
  assert.ok(Math.abs(cues[0].atS - (2 + a.strikes[0].atS)) < 1e-9);
});

t("Morph UI tracks are pure and cyclic: the loop's last instant equals its first, value and speed", () => {
  const { track, step } = load();
  const g = { beats: 8, beat: 0.5 };
  const v = track(g, [[1, 100], [3, 300], [6, 50]]);
  const loop = g.beats * g.beat;
  assert.ok(Math.abs(v(0) - v(loop)) < 1e-6, "same value");
  const speed = (t) => (v(t + 1e-3) - v(t)) / 1e-3;
  assert.ok(Math.abs(speed(0) - speed(loop)) < 1e-3, "same speed");
  assert.ok(Math.abs(v(3 * 0.5 + 1.4) - 300) < 3, "settles on the key's value before the next key");
  assert.ok(step(10, { f: 2, z: 1 }) > 0.999 && step(0, { f: 2, z: 1 }) === 0);
  const peak = Math.max(...Array.from({ length: 400 }, (_, i) => step(i / 200, { f: 1.9, z: 0.84 })));
  assert.ok(peak > 1 && peak < 1.06, `a tiny overshoot at most (${peak.toFixed(3)})`);
});

t("a Morph UI flood grows from 0 to its reach after each key and reports the colour underneath", () => {
  const { flood } = load();
  const g = { beats: 8, beat: 0.5 };
  const keys = [{ b: 0, color: "#111111" }, { b: 4, color: "#ffffff" }];
  const early = flood(g, 4 * 0.5 + 0.01, keys, 1000), late = flood(g, 4 * 0.5 + 1.5, keys, 1000);
  assert.equal(early.over, "#ffffff");
  assert.equal(early.under, "#111111");
  assert.ok(early.radius < 50 && late.radius > 900);
});
