// node --test tests/*.test.mjs — `clideo sfx gen` (scripts/sfx_gen.py): requests, cue sheets, validation, take QA.
// No network, no credits: --dry-run, and the measurement/trim/score functions on synthetic signals.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills/clideo/scripts");
const CLI = join(SCRIPTS, "clideo.mjs");
const TMP = mkdtempSync(join(tmpdir(), "clideo-sfxgen-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));
const env = { ...process.env, CLIDEO_NO_UPDATE_CHECK: "1" };
const gen = (...args) => spawnSync(process.execPath, [CLI, "sfx", "gen", ...args], { encoding: "utf8", env });

test("one sound: dry run builds the ElevenLabs request and estimates 40 credits per second", () => {
  const r = gen("dry single camera shutter click", "x.wav", "--dur", "0.6", "--influence", "0.7", "--dry-run");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.requests, [{ text: "dry single camera shutter click", prompt_influence: 0.7, model_id: "eleven_text_to_sound_v2", duration_seconds: 0.6, takes: 1 }]);
  assert.equal(out.estimate, "24 credits");
});

test("cue sheet: per-cue settings, takes multiply the cost, model-chosen lengths are flagged", () => {
  const cues = join(TMP, "cues.json");
  writeFileSync(cues, JSON.stringify([
    { id: "shutter", atS: 6.1, prompt: "dry camera shutter", dur: 0.5, influence: 0.8, takes: 2 },
    { id: "room", atS: 0, prompt: "quiet cafe room tone", dur: 10, influence: 0.3, loop: true },
  ]));
  const out = JSON.parse(gen("--cues", cues, "--dry-run").stdout);
  assert.equal(out.estimate, "440 credits");
  assert.equal(out.requests[1].loop, true);
  assert.equal(out.requests[0].takes, 2);
  writeFileSync(cues, JSON.stringify([{ prompt: "boom" }]));
  assert.match(JSON.parse(gen("--cues", cues, "--dry-run").stdout).estimate, /model-chosen/);
});

test("rejects values outside the API range and empty cue sheets", () => {
  assert.notEqual(gen("boom", "x.wav", "--dur", "31", "--dry-run").status, 0);
  assert.notEqual(gen("boom", "x.wav", "--dur", "0.2", "--dry-run").status, 0);
  assert.notEqual(gen("boom", "x.wav", "--influence", "1.5", "--dry-run").status, 0);
  assert.notEqual(gen("boom", "x.wav", "--takes", "9", "--dry-run").status, 0);
  const cues = join(TMP, "empty.json"); writeFileSync(cues, "[]");
  assert.notEqual(gen("--cues", cues, "--dry-run").status, 0);
});

test("take QA: trims the lead to 5 ms before the onset and prefers a decayed tail and a quiet floor", () => {
  const [cmd, ...pre] = python();
  const code = `
import sys, json, numpy as np
sys.path.insert(0, ${JSON.stringify(SCRIPTS)})
import sfx_gen as g
SR = g.SR; t = np.arange(SR) / SR
hit = np.zeros(SR, np.float32); i = int(0.2 * SR)
hit[i:] = np.exp(-(t[: SR - i]) * 30) * np.sin(2 * np.pi * 900 * t[: SR - i])
clean = np.stack([hit, hit], 1)
noisy = clean + np.random.default_rng(1).normal(0, 0.03, clean.shape).astype(np.float32)
a, b = g.measure(clean), g.measure(noisy)
tr = g.measure(g.trim(clean, a))
print(json.dumps({"onset": a["onsetS"], "trimmedOnset": tr["onsetS"], "cleanBetter": g.score(a, False) < g.score(b, False),
                  "floorClean": a["floorDb"], "floorNoisy": b["floorDb"]}))`;
  const r = spawnSync(cmd, [...pre, "-c", code], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const o = JSON.parse(r.stdout);
  assert.ok(Math.abs(o.onset - 0.2) < 0.01, `onset ${o.onset}`);
  assert.ok(o.trimmedOnset <= 0.006, `trimmed onset ${o.trimmedOnset}`);
  assert.ok(o.cleanBetter);
  assert.ok(o.floorNoisy > o.floorClean);
});

test("synthesized kinds still go to sfx.py", () => {
  const r = spawnSync(process.execPath, [CLI, "sfx", "nope", "x.wav"], { encoding: "utf8" });
  assert.match(r.stderr, /invalid choice/);
});
