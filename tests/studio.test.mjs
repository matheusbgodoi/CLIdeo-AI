import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function studio(...args) {
  return spawnSync(process.execPath, ["bin/clideo.mjs", "studio", ...args], { encoding: "utf8" });
}

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), "clideo-studio-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("each mode returns one working guide without shared setup or a full catalog", () => {
  for (const [mode, cue] of Object.entries({
    pastel: "GlassShell", "vfx-2d": "Comic_Halftone_Shader", curves: "VECTOR",
    anime: "Ghibli_Anime_Comp", three: "setup-three", hardware: "8765",
    brief: "shoot", score: "studio-sampler.md", sound: "clideo sfx", vfx: "plate", color: "Resolve",
    edit: "clideo silences", asset: "clideo animate", "film-2d": "animatic",
    "film-3d": "clideo studio audit", create: "create-script.md",
  })) {
    const r = studio(mode);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes(cue), mode);
    assert.ok(Buffer.byteLength(r.stdout) < 3600);
    if (mode !== "film-3d") assert.ok(!r.stdout.includes("studio-plugins.md"));
  }
  assert.notEqual(studio("../SKILL").status, 0);
});

function json(dir, name, data) {
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(data));
  return path;
}

const timeline = {
  fps: [24000, 1001],
  shots: [
    { id: "wait", frames: 20, key: 10 },
    { id: "turn", frames: 12, key: 4, cues: [{ id: "latch", kind: "sfx", frame: 4, attack: 120 }] },
  ],
};

test("a retimed shot moves its sync point and sample attack on the fractional clock", (t) => {
  const dir = workspace(t);
  for (const extra of [0, 5]) {
    const cut = structuredClone(timeline);
    cut.shots[0].frames += extra;
    const result = studio("plan", json(dir, "cut.json", cut));
    assert.equal(result.status, 0, result.stderr);
    const { frames, samples, cues, review } = JSON.parse(result.stdout);
    assert.equal(frames, 32 + extra);
    assert.equal(samples, 64064 + extra * 2002);
    assert.deepEqual(review, [0, 10, 19 + extra, 20 + extra, 24 + extra, 31 + extra]);
    assert.equal(cues[0].sample, 48048 + extra * 2002);
    assert.equal(cues[0].start, 47928 + extra * 2002);
  }
});

test("reject ambiguous IDs, out-of-shot events, bad frame rates and preroll outside the cut", (t) => {
  const dir = workspace(t);
  for (const change of [
    (c) => c.shots[0].id = "turn",
    (c) => c.shots[1].cues[0].frame = 12,
    (c) => c.shots[1].cues[0].attack = 50000,
    (c) => c.fps[1] = 0,
    (c) => c.shots[1].cues.push(c.shots[1].cues[0]),
    (c) => c.shots[0].frames = 0,
  ]) {
    const c = structuredClone(timeline);
    change(c);
    assert.notEqual(studio("plan", json(dir, "cut.json", c)).status, 0);
  }
});

test("review samples exact display frames with labels and refuses missing frames", (t) => {
  const dir = workspace(t), src = join(dir, "source.mp4"), out = join(dir, "review.jpg");
  const ff = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc2=s=96x54:r=4:d=1", src]);
  assert.equal(ff.status, 0, String(ff.stderr));
  const r = studio("sheet", src, "3,0,3", out);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout).frames, [0, 3]);
  assert.notEqual(studio("sheet", src, "1,4", join(dir, "missing.jpg")).status, 0);
  assert.notEqual(studio("sheet", src, "2", out).status, 0);
});

test("a sample attack hits its picture frame and overlapping peaks fail before writing", (t) => {
  const dir = workspace(t), wav = join(dir, "tap.wav"), out = join(dir, "stem.wav");
  const ff = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i",
    "aevalsrc=if(eq(n\\,120)\\,0.75\\,0):s=48000:d=0.01", wav]);
  assert.equal(ff.status, 0, String(ff.stderr));
  const cut = json(dir, "cut.json", timeline);
  const entry = { cue: "latch", file: "tap.wav", db: 0 };
  const r = studio("stem", cut, json(dir, "track.json", [entry]), out);
  assert.equal(r.status, 0, r.stderr);
  const { stdout, status } = spawnSync("ffmpeg", ["-v", "error", "-i", out, "-f", "f32le", "-"]);
  assert.equal(status, 0);
  assert.equal(stdout.length, 64064 * 8);
  assert.ok(stdout.readFloatLE(48048 * 8) > 0.7);
  assert.equal(stdout.readFloatLE(48047 * 8), 0);
  const hot = studio("stem", cut, json(dir, "track.json", [entry, entry]), join(dir, "clip.wav"));
  assert.notEqual(hot.status, 0);
  assert.match(hot.stderr, /peak/i);
});

test("queue assigns whole shots by benchmark, keeping completed revisions off the farm", (t) => {
  const dir = workspace(t), cut = json(dir, "cut.json", timeline);
  const fleet = { nodes: { local: 2, gpu: 1 }, completed: [] };
  const run = () => studio("queue", cut, json(dir, "fleet.json", fleet));
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const jobs = JSON.parse(r.stdout);
  assert.deepEqual(jobs.map(j => [j.node, j.id, j.seconds]), [["gpu","wait",20],["local","turn",24]]);
  fleet.completed = ["wait"];
  assert.deepEqual(JSON.parse(run().stdout).map(j => j.id), ["turn"]);
  fleet.completed = ["stale"];
  assert.notEqual(run().status, 0);
  fleet.completed = [];
  fleet.nodes.local = 0;
  assert.notEqual(run().status, 0);
});

test("sampler selects velocity layer, transposes the recorded pitch and releases into silence", (t) => {
  const dir = workspace(t), out = join(dir, "cue.wav");
  for (const hz of [220, 330]) {
    const r = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i",
      "sine=frequency=" + hz + ":sample_rate=48000:duration=1", join(dir, hz + ".wav")]);
    assert.equal(r.status, 0, String(r.stderr));
  }
  const score = {
    bank: [
      { part: "lead", file: "330.wav", hz: 330, velocity: 0.2, attack: 0 },
      { part: "lead", file: "220.wav", hz: 220, velocity: 0.9, attack: 0 },
    ],
    notes: [{ part: "lead", cue: "tone", hz: 440, velocity: 0.9, length: 12000, release: 1200, db: -6 }],
  };
  const cut = json(dir, "cut.json", { fps: [24,1], shots: [{id:"a",frames:24,key:6,
    cues:[{id:"tone",frame:6,kind:"music"}]}] });
  const render = () => studio("sample", cut, json(dir, "score.json", score), out);
  const r = render();
  assert.equal(r.status, 0, r.stderr);
  const pcm = spawnSync("ffmpeg", ["-v","error","-i",out,"-f","f32le","-"]).stdout;
  let crossings = 0;
  for (let i = 12000; i < 24000; i++) {
    if (pcm.readFloatLE(i * 8) <= 0 && pcm.readFloatLE((i + 1) * 8) > 0) crossings++;
  }
  assert.ok(Math.abs(crossings - 110) <= 1, String(crossings));
  assert.equal(pcm.readFloatLE(26000 * 8), 0);
  score.notes[0].length = 44000;
  rmSync(out);
  assert.notEqual(render().status, 0);
});

test("style jobs reject invalid frames, unknown effects and incomplete liquid inputs before rendering", () => {
  for (const args of [["pastel","out","0"],["vfx","missing","out"],["vfx","liquid","out","3,8"]]) {
    const r = spawnSync(process.execPath, ["bin/clideo.mjs","style",...args],{encoding:"utf8"});
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /frames|effect|Alembic/);
  }
});
