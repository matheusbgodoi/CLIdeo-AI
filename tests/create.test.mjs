// Create mode: the shared walkthrough schedule and the retime rule (silence only in existing pauses).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Walkthrough, stateAt, cropAt } from "../skills/clideo/create/kit/walkthrough.js";

const states = [1, 2, 3].map((index) => ({ index, scrollY: index === 3 ? 500 : 0, boxes: { btn: { x: 100, y: 200, width: 40, height: 20 } }, tall: { file: `${index}.png`, width: 1512, height: 2000 } }));

test("walkthrough never steps back and keeps a minimum gap", () => {
  const K = Walkthrough(states).state(-99, 1).state(2, 3).state(1.98, 2).done();
  const t = K.S.map((s) => s[0]);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] >= t[i - 1] + 0.04 - 1e-9);
  assert.deepEqual(stateAt(K.S, 2.5).slice(0, 2), [3, 2]);
});

test("cursor targets use tall coordinates (viewport y + scrollY)", () => {
  const K = Walkthrough(states).done();
  assert.deepEqual(K.boxT(1, "btn"), [120, 210]);
  assert.deepEqual(K.boxT(3, "btn"), [120, 710]);
  assert.equal(K.boxT(1, "missing"), null);
});

test("crops ease from one framing to the next", () => {
  const C = Walkthrough(states).crop(-99, 0, 0, 400, 0).crop(1, 100, 100, 800, 1).done().CROP;
  assert.deepEqual(cropAt(C, 0.5).map(Math.round), [0, 0, 400]);
  const mid = cropAt(C, 1.5);
  assert.ok(mid[0] > 0 && mid[0] < 100 && mid[2] > 400 && mid[2] < 800);
  assert.deepEqual(cropAt(C, 3).map(Math.round), [100, 100, 800]);
});

test("retime adds silence after a sentence end and refuses a pad where nobody paused", () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-retime-"));
  // two "words" of tone, a 0.4 s silence, then a word glued to the previous one (no pause)
  const ff = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=220:d=1", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-f", "lavfi", "-i", "sine=f=330:d=1",
    "-filter_complex", "[1]atrim=0:0.4[s];[0][s][2]concat=n=3:v=0:a=1,aresample=48000", "-ac", "1", join(dir, "take.wav")]);
  if (ff.status !== 0) return; // no ffmpeg on this machine
  writeFileSync(join(dir, "words.json"), JSON.stringify([{ w: "One.", s: 0, e: 1 }, { w: "Two", s: 1.4, e: 1.9 }, { w: "three.", s: 1.9, e: 2.4 }]));
  writeFileSync(join(dir, "pads.json"), JSON.stringify({ "One.": 0.5, Two: 0.3 }));
  const r = spawnSync("python3", ["skills/clideo/scripts/create/retime.py", "--take", join(dir, "take.wav"), "--words", join(dir, "words.json"),
    "--out-wav", join(dir, "n.wav"), "--out-words", join(dir, "n.json"), "--pads", join(dir, "pads.json"), "--lead", "0"], { encoding: "utf8" });
  if (r.status !== 0 && /No module named 'numpy'/.test(r.stderr)) return;
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /skip pad after Two/);
  const w = JSON.parse(readFileSync(join(dir, "n.json"), "utf8"));
  assert.equal(w[0].s, 0);
  assert.ok(Math.abs(w[1].s - 1.9) < 1e-6, `"Two" moves by the 0.5 s pad: ${w[1].s}`);
  assert.ok(Math.abs(w[2].s - w[1].e) < 1e-6, "no silence inserted inside the glued words");
});

test("silences finds the short clean gap between two phrases that touch", () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-silences-"));
  const ff = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=200:d=1", "-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono", "-f", "lavfi", "-i", "sine=f=300:d=1",
    "-filter_complex", "[1]atrim=0:0.08[s];[0]aresample=16000[a];[2]aresample=16000[b];[a][s][b]concat=n=3:v=0:a=1", "-ac", "1", join(dir, "a.wav")]);
  if (ff.status !== 0) return;
  const r = spawnSync("python3", ["skills/clideo/scripts/silences.py", join(dir, "a.wav"), join(dir, "s.json")], { encoding: "utf8" });
  if (r.status !== 0 && /No module named 'numpy'/.test(r.stderr)) return;
  assert.equal(r.status, 0, r.stderr);
  const d = JSON.parse(readFileSync(join(dir, "s.json"), "utf8"));
  assert.equal(d.silences.length, 0, "an 80 ms gap is not a silence");
  const v = d.valleys.find((g) => g.at > 0.98 && g.at < 1.1);
  assert.ok(v && v.db <= -38, `the gap is a clean valley: ${JSON.stringify(d.valleys)}`);
});
