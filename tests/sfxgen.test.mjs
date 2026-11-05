// node --test tests/*.test.mjs — `clideo sfx gen` (scripts/sfx_gen.py): request body, validation and routing.
// Uses --dry-run only: no network, no credits.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "skills/clideo/scripts/clideo.mjs");
const gen = (...args) => spawnSync(process.execPath, [CLI, "sfx", "gen", ...args], { encoding: "utf8", env: { ...process.env, CLIDEO_NO_UPDATE_CHECK: "1" } });

test("dry run builds the ElevenLabs request and estimates 40 credits per second", () => {
  const r = gen("dry single camera shutter click", "x.wav", "--dur", "0.6", "--influence", "0.7", "--dry-run");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.request, { text: "dry single camera shutter click", prompt_influence: 0.7, model_id: "eleven_text_to_sound_v2", duration_seconds: 0.6 });
  assert.equal(out.estimate, "24 credits");
});

test("loop and model-chosen length", () => {
  const out = JSON.parse(gen("rain on a tin roof", "x.wav", "--loop", "--dry-run").stdout);
  assert.equal(out.request.loop, true);
  assert.equal("duration_seconds" in out.request, false);
});

test("rejects durations and influence outside the API range", () => {
  assert.notEqual(gen("boom", "x.wav", "--dur", "31", "--dry-run").status, 0);
  assert.notEqual(gen("boom", "x.wav", "--dur", "0.2", "--dry-run").status, 0);
  assert.notEqual(gen("boom", "x.wav", "--influence", "1.5", "--dry-run").status, 0);
});

test("synthesized kinds still go to sfx.py", () => {
  const r = spawnSync(process.execPath, [CLI, "sfx", "nope", "x.wav"], { encoding: "utf8" });
  assert.match(r.stderr, /invalid choice/);
});
