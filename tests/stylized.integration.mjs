import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { cleanProfile, findBlender } from "../skills/clideo/scripts/blender.mjs";
import { python } from "../skills/clideo/scripts/paths.mjs";

function run(command, ...args) {
  const p = spawnSync(command, args, { encoding: "utf8", maxBuffer: 8 << 20, env: cleanProfile() });
  assert.equal(p.status, 0, String(p.error || p.stderr + p.stdout).slice(-2400));
  return p.stdout;
}
const style = (...args) => run(process.execPath, "bin/clideo.mjs", "style", ...args);
function report(dir) {
  const r = JSON.parse(readFileSync(join(dir, "report.json")));
  assert.equal(r.fps, 24);
  if (r.blender) {
    assert.match(r.blender, /^5\.2\.2\b/);
    assert.equal(r.engine, "BLENDER_EEVEE");
    assert.equal(r.view, "Standard");
    assert.equal(r.renderSeconds.length, r.frames.length);
  }
  return r;
}

test("synthetic 5.2.2 passes, native rig checks and a 24 fps WebGL export", () => {
  const scratch = mkdtempSync(join(tmpdir(), "clideo-styles-"));
  const dir = (name) => join(scratch, name);
  try {
    style("layers", dir("art"));
    const file = dir("art/layers.json");
    const summary = JSON.parse(style("three", file, dir("web")));
    assert.equal(summary.frames, 24);
    assert.equal(summary.report, dir("web/report.json"));
    assert.equal(report(dir("web")).engine, "HyperFrames");
    const stream = JSON.parse(
      run(
        "ffprobe",
        "-v",
        "error",
        "-count_frames",
        "-show_streams",
        "-of",
        "json",
        dir("web/preview.mp4"),
      ),
    ).streams[0];
    assert.deepEqual(
      [stream.codec_name, stream.avg_frame_rate, stream.nb_read_frames],
      ["h264", "24/1", "24"],
    );
    for (const variant of ["hero", "focus", "plates"]) {
      style("anime", file, dir(variant), "1,24", variant);
      const { layers, lineStrokes, effects, depth } = report(dir(variant)).details;
      assert.deepEqual(layers, ["BLENDED", "BLENDED", "DITHERED"]);
      assert.ok(depth);
      if (variant !== "plates") {
        assert.ok(lineStrokes.some((n) => n > 0));
        assert.deepEqual(effects, ["FX_GLOW", "FX_RIM", "FX_BLUR", "FX_COLORIZE"]);
      }
    }
    style("pastel", dir("pastel"), "1,12,24");
    const glass = report(dir("pastel")).details;
    assert.ok(Math.abs(glass.ior - 0.999) < 0.00001 && glass.foldWidth > 0.008 && glass.foldWidth < 0.012);
    style("curves", dir("curves"), "1,7,8,13,16,19");
    const rig = report(dir("curves")).details;
    assert.deepEqual(rig.smear, [8, 9]);
    assert.equal(rig.bounceHeightRatio, 0.25);
    const checks = {
      first: 1,
      last: 13,
      arcs: [{ rig: "Armature", root: "Contact", spin: "Spin", from: 1, to: 13, height: 1.5 }],
      smears: [{ mesh: "Seed", key: "Smear" }],
      switches: [{ rig: "Armature", bone: "Contact", property: "IK", takeoff: 1, landing: 13 }],
    };
    const audit = ["bin/clideo.mjs", "studio", "audit", dir("curves/scene.blend"), dir("checks.json")];
    writeFileSync(dir("checks.json"), JSON.stringify(checks));
    assert.deepEqual(JSON.parse(run(process.execPath, ...audit)).hits, []);
    checks.switches[0].landing = 11;
    writeFileSync(dir("checks.json"), JSON.stringify(checks));
    const failed = spawnSync(process.execPath, audit, { encoding: "utf8" });
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /IK\/FK/);
    const baked = JSON.parse(style("bake", dir("bake")));
    assert.equal(baked.engine, "Mantaflow");
    assert.equal(baked.frames, 12);
    for (const name of ["fire", "comic", "waterfall", "explosion", "liquid", "smoke", "impact", "slash"]) {
      style("vfx", name, dir(name), "all", ...(name === "liquid" ? [dir("bake/liquid.abc")] : []));
      const details = report(dir(name)).details;
      assert.equal(details.eeveeOnly, !["fire", "impact", "slash"].includes(name));
      if (name === "liquid") assert.ok(new Set(details.meshCounts).size > 1);
    }
    const [py, ...flags] = python();
    run(
      py,
      ...flags,
      "-c",
      `
from pathlib import Path
from PIL import Image,ImageChops
import sys
root=Path(sys.argv[1])
for name in ("hero","plates","pastel","web","focus"):
    a,b=[Image.open(root/name/f"f_{i:04}.png").convert("RGB") for i in (1,24)]
    assert a.size == (640,360) and ImageChops.difference(a,b).getbbox(), name
for name in ("fire","comic","waterfall","explosion","liquid","smoke","impact","slash"):
    seen=set()
    for file in (root/name).glob("f_*.png"):
        with Image.open(file) as image:
            alpha=image.getchannel("A")
            bounds=alpha.getbbox()
            if bounds:
                x,y,u,v=bounds
                assert x>0 and y>0 and u<image.width and v<image.height, (file,bounds)
                seen.add(hash(image.tobytes()))
    assert len(seen)>=3,name
`,
      scratch,
    );
    run(
      findBlender(),
      "-b",
      "--factory-startup",
      "--disable-autoexec",
      "-t",
      "3",
      "--python-exit-code",
      "1",
      "-P",
      resolve("tests/stylized_checks.py"),
      "--",
      resolve("skills/clideo/stylized"),
      scratch,
    );
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
