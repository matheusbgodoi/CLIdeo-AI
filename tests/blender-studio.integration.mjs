import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { cleanProfile, findBlender } from "../skills/clideo/scripts/blender.mjs";

test("a saved Blender scene reports a slipping marker, a rotation step and a surface crossing", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-mesh-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, "build.py");
  writeFileSync(script, `import bpy, math, sys
from pathlib import Path
root = Path(sys.argv[-1])
a = bpy.data.objects["Cube"]
b = a.copy()
b.data = a.data.copy()
b.name = "Shell"
b.location.x = 4
bpy.context.scene.collection.objects.link(b)
bpy.ops.wm.save_as_mainfile(filepath=str(root / "stable.blend"))
for i in range(1, 4):
    a.location.x = 2.8 if i == 2 else 0
    a.rotation_euler.z = math.pi / 2 if i == 2 else 0
    for key in ["location", "rotation_euler"]:
        a.keyframe_insert(data_path=key, frame=i)
bpy.ops.wm.save_as_mainfile(filepath=str(root / "broken.blend"))
`);
  const built = spawnSync(findBlender(), ["-b", "--factory-startup", "--python-exit-code", "1", "-P", script, "--", dir], { env: cleanProfile() });
  assert.equal(built.status, 0, String(built.stderr));
  const checks = join(dir, "checks.json");
  writeFileSync(checks, JSON.stringify({
    first: 1, last: 3, contacts: [{object: "Cube", from: 1, to: 3, mm: 5}],
    joints: [{object: "Cube", degrees: 35}], pairs: [["Cube", "Shell"]],
  }));
  const audit = name => spawnSync(process.execPath, ["bin/clideo.mjs", "studio", "audit", join(dir, name), checks], {encoding:"utf8"});
  const stable = audit("stable.blend");
  assert.equal(stable.status, 0, stable.stderr);
  assert.deepEqual(JSON.parse(stable.stdout).hits, []);
  const broken = audit("broken.blend");
  assert.equal(broken.status, 1);
  const {hits} = JSON.parse(broken.stdout);
  assert.deepEqual(hits.map(h => [h.kind, h.frame]), [["slide_mm",2], ["step_degrees",2], ["surface_pairs",2]]);
  assert.ok(Math.abs(hits[0].max - 2800) < 0.01);
  assert.ok(Math.abs(hits[1].max - 90) < 0.01);
  writeFileSync(checks, "{}");
  assert.notEqual(audit("stable.blend").status, 0);
});

test("clash.py names two parts that cross, forgives a declared seat and stays quiet when they are apart", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-clash-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, "build.py");
  writeFileSync(script, `import bpy, json, sys
from pathlib import Path
root = Path(sys.argv[-1])
a = bpy.data.objects["Cube"]; a.name = "tube"; a["part"] = "COOLER"
b = a.copy(); b.data = a.data.copy(); b.name = "stick"; b["part"] = "RAM"
bpy.context.scene.collection.objects.link(b)
for frame, x in ((1, 5), (2, 1.5)):
    b.location.x = x; b.keyframe_insert("location", frame=frame)
bpy.ops.wm.save_as_mainfile(filepath=str(root / "scene.blend"))
bpy.context.scene["clash_seats"] = json.dumps([["tube", "stick"]])
bpy.ops.wm.save_as_mainfile(filepath=str(root / "seated.blend"))
`);
  const run = (...args) => spawnSync(findBlender(), ["-b", ...args], { env: cleanProfile(), encoding: "utf8" });
  assert.equal(run("--factory-startup", "--python-exit-code", "1", "-P", script, "--", dir).status, 0);
  const clash = (scene, frames) => run(join(dir, scene), "-P", "skills/clideo/examples/blender-broll/clash.py", "--", frames);
  assert.equal(clash("scene.blend", "1").status, 0);
  const hit = clash("scene.blend", "1-2");
  assert.equal(hit.status, 1);
  assert.match(hit.stdout, /CLASH COOLER \/ RAM: tube through stick, frames 2-2/);
  assert.equal(clash("seated.blend", "1-2").status, 0);
});

test("clideo lips apply keys a face in a copy, shuts it on p, b and m, and refuses another frame rate", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-lips-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, "face.py");
  writeFileSync(script, `import bpy, sys
face = bpy.data.objects["Cube"]
face.name = "Face"
for name in ("Basis", "jawOpen", "mouthClose", "mouthSmile_L"):
    face.shape_key_add(name=name)
bpy.context.scene.render.fps = 24
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1])
`);
  const read = join(dir, "read.py");
  writeFileSync(read, `import bpy, json
scene, keys = bpy.context.scene, bpy.data.objects["Face"].data.shape_keys.key_blocks
values = []
for frame in range(1, 40):
    scene.frame_set(frame)
    values.append([keys["jawOpen"].value, keys["mouthClose"].value, keys["mouthSmile_L"].value])
print("VALUES " + json.dumps(values))
`);
  const face = join(dir, "face.blend");
  const spoken = join(dir, "spoken.blend");
  const run = (...args) => spawnSync(findBlender(), ["-b", ...args], { env: cleanProfile(), encoding: "utf8" });
  assert.equal(run("--factory-startup", "--python-exit-code", "1", "-P", script, "--", face).status, 0);
  const cli = (...args) => spawnSync(process.execPath, ["skills/clideo/scripts/clideo.mjs", "lips", ...args], { encoding: "utf8" });
  writeFileSync(join(dir, "words.json"), JSON.stringify([{ w: "mamãe", s: 0.3, e: 0.8 }, { w: "bebe", s: 0.8, e: 1.2 }]));
  const lips = join(dir, "lips.json");
  assert.equal(cli(join(dir, "words.json"), lips).status, 0);
  const applied = cli("apply", face, "Face", lips, spoken);
  assert.equal(applied.status, 0, applied.stderr);
  assert.deepEqual(JSON.parse(applied.stdout).shapeKeys, ["jawOpen", "mouthClose", "mouthSmile_L"]);
  const values = JSON.parse(run(spoken, "-P", read).stdout.match(/VALUES (.*)/)[1]);
  const { closures } = JSON.parse(readFileSync(lips, "utf8"));
  assert.equal(closures.length, 4);
  for (const { frames } of closures) for (const f of frames) assert.ok(values[f][1] >= values[f][0] - 0.02 && values[f][1] > 0, `frame ${f + 1} is open`);
  assert.ok(Math.max(...values.map((v) => v[0])) > 0.25);
  assert.match(cli("apply", face, "Lamp", lips, join(dir, "x.blend")).stderr, /has no shape keys. Objects that do: Face/);
  cli(join(dir, "words.json"), lips, "--fps", "30");
  assert.match(cli("apply", face, "Face", lips, join(dir, "x.blend")).stderr, /make them again with --fps 24/);
});
