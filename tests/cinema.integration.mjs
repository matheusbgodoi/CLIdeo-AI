// Painterly, character and rig-free studies in the installed Blender 5.2. Each block runs in its own process.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { cleanProfile, findBlender } from "../skills/clideo/scripts/blender.mjs";
import { python } from "../skills/clideo/scripts/paths.mjs";

const scratch = mkdtempSync(join(tmpdir(), "clideo-cinema-"));
const dir = (name) => join(scratch, name);
const run = (command, ...args) =>
  new Promise((done, fail) =>
    execFile(command, args, { maxBuffer: 8 << 20, env: cleanProfile() }, (error, stdout, stderr) =>
      error ? fail(new Error((stderr + stdout).slice(-2400) || error.message)) : done(stdout),
    ),
  );
const style = (...args) => run(process.execPath, "bin/clideo.mjs", "style", ...args);
const report = (name) => JSON.parse(readFileSync(join(dir(name), "report.json")));
const hash = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

// [folder, mode, frames, variant]
const jobs = [
  [
    ["painterly", "painterly", "1,13", "paint"],
    ["smooth", "painterly", "1", "smooth"],
    ["voronoi", "voronoi", "1,20", "paint"],
    ["plain", "voronoi", "1", "plain"],
    ["organic", "organic", "1,20", "alive"],
  ],
  [
    ["metal", "brush-normal", "1,13", "paint"],
    ["polished", "brush-normal", "1", "smooth"],
    ["tangent", "brush-normal", "1", "tangent"],
    ["character", "character", "1,20", "final"],
  ],
];

before(async () => {
  await Promise.all(
    jobs.map(async (queue) => {
      for (const [name, mode, frames, variant] of queue) await style(mode, dir(name), frames, variant);
    }),
  );
});
after(() => rmSync(scratch, { recursive: true, force: true }));

test("studies report the engine and the view they were designed for", () => {
  for (const [name, mode, frames] of jobs.flat()) {
    const r = report(name);
    assert.match(r.blender, /^5\.2\./);
    const cycles = !["voronoi", "organic"].includes(mode);
    assert.deepEqual([r.engine, r.view], cycles ? ["CYCLES", "AgX"] : ["BLENDER_EEVEE", "Standard"], name);
    assert.deepEqual(r.frames.join(), frames);
  }
  assert.ok(report("painterly").details.seams.every((s) => s < 1.1));
  assert.ok(report("metal").details.strokes > 1000);
  assert.ok(report("character").details.strands > 5000);
});

test("paint changes the picture and time moves it", async () => {
  const [py, ...flags] = python();
  const code = `
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
import sys
root = Path(sys.argv[1])
def frame(name, f): return Image.open(root / name / f"f_{f:04}.png").convert("RGB")
def gap(a, b): return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3
for a, b in (("painterly", "smooth"), ("voronoi", "plain"), ("metal", "polished")):
    assert gap(frame(a, 1), frame(b, 1)) > 2, (a, b)
for name, f in (("painterly", 13), ("voronoi", 20), ("organic", 20), ("metal", 13), ("character", 20)):
    assert gap(frame(name, 1), frame(name, f)) > 0.2, name
# The tangent re-bake must light like the object-space original
assert gap(frame("metal", 1), frame("tangent", 1)) < 2, gap(frame("metal", 1), frame("tangent", 1))
for name in ("painterly", "metal", "character"):
    assert max(ImageStat.Stat(frame(name, 1)).mean) > 25, name + " is black"
`;
  await run(py, ...flags, "-c", code, scratch);
});

test("the egg take loops: its last frame leads back into its first", async () => {
  const [py, ...flags] = python();
  await style("organic", dir("loop"), "1,2,24,48", "alive");
  const code = `
from PIL import Image, ImageChops, ImageStat
import sys
f = {n: Image.open(f"{sys.argv[1]}/f_{n:04}.png").convert("RGB") for n in (1, 2, 24, 48)}
gap = lambda a, b: sum(ImageStat.Stat(ImageChops.difference(f[a], f[b])).mean) / 3
assert gap(48, 1) < 0.6 * gap(24, 1), (gap(48, 1), gap(24, 1))
`;
  await run(py, ...flags, "-c", code, dir("loop"));
});

test("a saved prop is painted into a copy, with maps on disk", async () => {
  const scene = join(dir("polished"), "scene.blend");
  const original = hash(scene);
  await style("paint-normals", scene, "Ewer", dir("prop"), "--size", "512", "--for-animation");
  assert.equal(hash(scene), original);
  assert.equal(report("prop").details.space, "TANGENT");
  for (const map of ["normal_object", "normal_tangent", "base_color"]) assert.ok(readFileSync(join(dir("prop"), `Ewer_${map}.png`)).length > 1000);
  await assert.rejects(style("paint-normals", scene, "Ewer", dir("prop")), /fresh output/);
  await assert.rejects(style("paint-normals", scene, "Nobody", dir("none")), /No mesh named/);
});

test("hygiene reports a clean character and the shipped brushes match the generator", async () => {
  const [seen] = await Promise.all([
    style("hygiene", join(dir("character"), "scene.blend"), "Nilo"),
    style("brushes", dir("brushes")),
  ]);
  assert.deepEqual(JSON.parse(seen.match(/CLIDEO_HYGIENE (.*)/)[1]).problems, []);
  const [py, ...flags] = python();
  const same = `import sys;from PIL import Image,ImageChops
for n in ("diffuse","normal"):
    a,b=[Image.open(f"{d}/brush_{n}.png").convert("RGB") for d in sys.argv[1:3]]
    assert max(hi for lo,hi in ImageChops.difference(a,b).getextrema())<=1,n`;
  await run(py, ...flags, "-c", same, dir("brushes"), "skills/clideo/templates/textures/painterly");
});

test("hair follows a head turn, keeps its length and settles back into the haircut", async () => {
  const scene = join(scratch, "wig.blend");
  await run(findBlender(), "-b", "--factory-startup", "--python-exit-code", "1", "-P", "tests/wig_scene.py", "--", scene);
  const original = hash(scene);
  await Promise.all([
    style("hair-motion", scene, "Wig", dir("wig"), "1,13,40", "--collide", "Skull,Shoulders"),
    style("angles", scene, "Wig", dir("angles"), "--close", "Skull", "--size", "160"),
  ]);
  assert.equal(hash(scene), original);
  const d = report("wig").details;
  assert.ok(d.stretch < 1e-3 && d.restOffset < 0.005 && d.folded < 0.05, JSON.stringify(d));
  assert.ok(d.tipLag > 0.01 && d.settled < d.tipLag / 20, JSON.stringify(d)); // it swings, then it is still
  assert.ok(d.jerk < 0.03 && d.headDegreesPerSecond > 100, JSON.stringify(d));
  assert.equal(report("angles").details.views.length, 13);
  assert.ok(readFileSync(join(dir("angles"), "angles.png")).length > 5000);
  await assert.rejects(style("hair-motion", scene, "Skull", dir("bald"), "1"), /No Curves object/);
  await assert.rejects(style("angles", scene, "Nobody", dir("nobody")), /No object or collection/);
});

test("the check passes a wig that grows on the head and names a hole, a floating tuft and a loose earring", async () => {
  const scene = join(scratch, "check.blend");
  await run(findBlender(), "-b", "--factory-startup", "--python-exit-code", "1", "-P", "tests/wig_scene.py", "--", scene);
  await style("hair-check", scene, "Wig", dir("sound"), "--head", "Skull", "--attach", "Stud");
  assert.deepEqual(report("sound").faults, []);
  await assert.rejects(style("hair-check", scene, "Patchy", dir("faulty"), "--head", "Skull", "--attach", "Loose"), /do not start on the head/);
  // By name, not by place in the list: the tuft in the air also makes the rest look flat, which is a fourth fault.
  const { faults } = report("faulty");
  for (const fault of [/do not start on the head/, /scalp has no hair/, /Loose is not fixed/])
    assert.equal(faults.filter((f) => fault.test(f)).length, 1, `${fault} in ${faults.join("; ")}`);
  assert.ok(report("faulty").bareAt[1] > 0, "the hole is at the back");
  await style("hair-check", scene, "Wig", dir("crown"), "--head", "Bust", "--scalp", "Crown", "--frames", "1");
  await assert.rejects(style("hair-check", scene, "Wig", dir("chin"), "--head", "Bust", "--scalp", "Chin", "--frames", "1"), /scalp has no hair/);
});

test("node groups, linked light, rig helpers and repairs", async () => {
  const seen = await run(
    findBlender(), "-b", "--factory-startup", "-t", "3", "--python-exit-code", "1", "-P", resolve("tests/cinema_checks.py"),
    "--", resolve("skills/clideo/stylized"), scratch,
  );
  assert.match(seen, /CLIDEO_CHECKS ok/);
});
