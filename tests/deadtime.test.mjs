// node --test tests/*.test.mjs — dead time in long recordings (scripts/deadtime.py), on synthetic recordings with sound.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills", "clideo", "scripts");
const [PY, ...PY_ARGS] = python();
const py = (...args) => spawnSync(PY, [...PY_ARGS, ...args], { encoding: "utf8", env: { ...process.env, CLIDEO_THREADS: "2" } });
const skip = py("-c", "import cv2, numpy").status === 0 && spawnSync("ffmpeg", ["-version"]).status === 0 ? false : "needs ffmpeg and the CLIdeo venv";
const tmp = mkdtempSync(join(tmpdir(), "clideo-deadtime-"));

const record = (name, scene) => {
  const json = join(tmp, `${name}.json`), video = join(tmp, `${name}.mov`);
  writeFileSync(json, JSON.stringify({ width: 320, height: 180, fps: 25, ...scene }));
  const r = py(join(ROOT, "tests", "face_scene.py"), json, video);
  assert.equal(r.status, 0, r.stderr);
  return video;
};
/** One word every 0.4 s over the spoken stretches; the last of each ends the sentence. */
const wordsFor = (name, voice, extra = []) => {
  const words = voice.flatMap(([a, b]) => {
    const n = Math.max(1, Math.round((b - a) / 0.4));
    return Array.from({ length: n }, (_, i) => ({ word: `${i === n - 1 ? "fim." : "fala"}`, start: a + (i * (b - a)) / n, end: a + ((i + 1) * (b - a)) / n, probability: 0.9 }));
  });
  const file = join(tmp, `${name}.words.json`);
  writeFileSync(file, JSON.stringify([...words, ...extra].sort((a, b) => a.start - b.start)));
  return file;
};
const deadtime = (video, name, ...flags) => {
  const out = join(tmp, `${name}.out.json`);
  const r = py(join(SCRIPTS, "deadtime.py"), video, out, ...flags);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(readFileSync(out, "utf8"));
};
const cutAt = (d, t) => d.cuts.find((c) => c.start <= t && t < c.end);
const person = { x: 160, y: 70, w: 50 };

const VOICE = [[4, 9], [9.6, 14], [20, 25], [36, 40], [46, 50]];
const SCENE = { voice: VOICE, bangs: [30], shots: [
  { seconds: 36, people: [person] },
  { seconds: 20, wall: [60, 120, 70], people: [{ ...person, x: 60 }], box: { from: 4, to: 10 } }, // shows something, silently
] };

test("silence with a still picture goes; breaths, reactions and quiet demonstrations stay", { skip }, () => {
  const video = record("talk", SCENE);
  // the transcriber stretched a word over the silence before the third sentence
  const words = wordsFor("talk", VOICE, [{ word: "Então", start: 15, end: 20.1, probability: 0.8 }]);
  const d = deadtime(video, "talk", "--words", words);
  assert.equal(cutAt(d, 1).kind, "start");
  assert.equal(cutAt(d, 9.3), undefined, "a 0.6 s breath stays");
  assert.match(cutAt(d, 17).reason, /quiet for .* picture still/, "a stretched word does not keep a silence");
  assert.ok(cutAt(d, 27) && cutAt(d, 34), "quiet on both sides of the reaction");
  for (const t of [29.4, 30.1, 30.9]) assert.equal(cutAt(d, t), undefined, `the reaction keeps its surroundings (${t}s)`);
  assert.ok(d.kept.some((k) => k.why === "a loud reaction"));
  assert.equal(cutAt(d, 43), undefined, "nobody speaks but something moves");
  assert.ok(d.kept.some((k) => /movement/.test(k.why) && k.start < 43 && k.end > 43));
  assert.equal(cutAt(d, 54).kind, "end");
  for (const c of d.cuts) for (const [a, b] of VOICE) assert.ok(c.end <= a || c.start >= b, `no cut touches a sentence: ${JSON.stringify(c)}`);
  // blocks and cuts tile the recording, and the words moved with it
  assert.ok(Math.abs(d.blocks.reduce((n, b) => n + b.end - b.start, 0) - d.newDuration) < 0.01);
  const moved = JSON.parse(readFileSync(d.words, "utf8"));
  assert.ok(moved.every((w, i) => w.end <= d.newDuration + 0.01 && (i === 0 || w.start >= moved[i - 1].start - 1e-6)));
  assert.ok(moved[0].start < 0.4);
});

test("without words the same silences go; without contrast in the sound it says so and does not guess", { skip }, () => {
  const video = record("plain", SCENE);
  const d = deadtime(video, "plain");
  assert.ok(cutAt(d, 17) && cutAt(d, 34) && !cutAt(d, 43) && !cutAt(d, 30.2));
  const noisy = deadtime(record("noisy", { ...SCENE, noise: -20 }), "noisy");
  assert.match(noisy.warnings.join(), /silence is not used/);
  assert.ok(noisy.cuts.every((c) => c.end - c.start >= 4), "only long still stretches");

  // a recording without a sound track: somebody who talks is not dead time, a frozen picture is
  const mute = join(tmp, "mute.mp4");
  const talker = record("talker", { shots: [{ seconds: 9, people: [{ ...person, talks: true }] }, { seconds: 9, people: [person] }] });
  assert.equal(spawnSync("ffmpeg", ["-v", "error", "-y", "-i", talker, "-an", "-c:v", "copy", mute]).status, 0);
  const silent = deadtime(mute, "mute", "--render", join(tmp, "mute.cut.mp4"));
  assert.equal(cutAt(silent, 5), undefined);
  assert.equal(cutAt(silent, 13).reason, "picture still");
});

test("a long quiet stretch with movement keeps its busiest part", { skip }, () => {
  const video = record("long", { voice: [[0.5, 5], [55, 59.6]], shots: [{ seconds: 60, people: [person], box: { from: 5, to: 55 } }] });
  const d = deadtime(video, "long", "--max-quiet", "20");
  const quiet = d.cuts.filter((c) => c.kind === "long-quiet").reduce((n, c) => n + c.end - c.start, 0);
  assert.ok(quiet > 27 && quiet < 31, `${quiet} s of 50 removed`);
  assert.equal(deadtime(video, "long-all", "--max-quiet", "0").cuts.length, 0);
});

test("the rough cut is frame-exact, in sync, without clicks, with chapters and short candidates", { skip }, () => {
  // sentences of 4 s with pauses, a new set every 66 s, and a low hum: joined without a crossfade it steps by up to 0.012
  const voice = Array.from({ length: 30 }, (_, i) => [2 + i * 6.5, 6 + i * 6.5 - (i % 3) * 0.3]);
  const scene = { width: 160, height: 90, fps: 25, noise: -80, hum: 0.006, voice, shots: [
    { seconds: 66, people: [person] }, { seconds: 66, wall: [40, 40, 200], people: [person] }, { seconds: 68, wall: [200, 180, 40], people: [person] }] };
  const video = record("show", scene);
  const cut = join(tmp, "show.cut.mov");
  const d = deadtime(video, "show", "--words", wordsFor("show", voice), "--render", cut);
  const probe = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,duration,nb_frames", "-show_chapters", "-of", "json", cut], { encoding: "utf8" }).stdout);
  const [picture, sound] = ["video", "audio"].map((t) => Number(probe.streams.find((s) => s.codec_type === t).duration));
  assert.ok(Math.abs(picture - d.newDuration) < 0.001 && Math.abs(sound - picture) < 0.002, `${picture} ${sound} ${d.newDuration}`);

  assert.ok(d.chapters.length >= 3);
  assert.equal(d.chapters[0].at, 0);
  assert.ok(d.chapters.every((c, i) => (d.chapters[i + 1]?.at ?? d.newDuration) - c.at >= 10));
  assert.equal(probe.chapters.length, d.chapters.length);
  assert.ok(d.chapters.some((c) => Math.abs(c.sourceAt - 67) < 3), "one at the change of set");
  assert.ok(d.shorts.length >= 2 && d.shorts.every((s) => s.why.length && s.seconds >= 20 && s.seconds <= 60 && s.source.length));

  // every kept moment of the sound lands where the cut list says; joins are no rougher than the room itself
  const decode = (file) => {
    const { stdout } = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
    return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
  };
  const before = decode(video), after = decode(cut);
  let at = 0, worst = 0;
  for (const [i, b] of d.blocks.entries()) {
    const middle = (b.end - b.start) / 2, from = Math.round((b.start + middle) * 48000), to = Math.round((at + middle) * 48000);
    for (let k = 0; k < 480; k++) assert.ok(Math.abs(before[from + k] - after[to + k]) < 1e-4, `block ${i} is out of place`);
    at += b.end - b.start;
    if (i < d.blocks.length - 1) for (let k = -960; k < 960; k++) worst = Math.max(worst, Math.abs(after[Math.round(at * 48000) + k] - after[Math.round(at * 48000) + k - 1]));
  }
  assert.ok(worst < 0.001, `largest step at a join ${worst}`);
});
