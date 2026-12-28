// node --test tests/*.test.mjs — render flags, soundtrack runs, the local-only wrapper and the frame API's numbers.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { parse, runs } from "../skills/clideo/scripts/render.mjs";

const ENGINE = process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine");

test("the output name picks the format, and both flag spellings work", () => {
  const o = parse(["Id", "p.json", "a.mov", "--frames=3-9", "--scale", "0.4", "--concurrency=2", "--muted"]);
  assert.deepEqual([o.format, o.first, o.last, o.scale, o.workers, o.muted], ["mov", 3, 9, 0.4, 2, true]);
  assert.equal(parse(["Id", "p.json", "frames"]).format, "png-sequence");
  assert.equal(parse(["Id", "p.json", "x.png", "--frame", "12"]).last, 12);
});

test("wrong flags stop before any work", () => {
  for (const bad of [["a.avi"], ["a.mp4", "--frames", "9-3"], ["a.mp4", "--scale", "0"], ["a.mp4", "--codec=prores"], ["a.png", "--frames", "1-2"], []])
    assert.throws(() => parse(["Id", "p.json", ...bad]));
});

test("consecutive frames of a clip are one sound, a seek or a volume change starts another", () => {
  const f = (at, source, volume = 1, muted = false) => ({ kind: "video", src: "a.mp4", at, source, volume, muted });
  const list = runs([f(10, 0), f(11, 1), f(12, 50), f(13, 51, 0.5), f(14, 52, 1, true)], 10, 10);
  assert.deepEqual(list.map((r) => [r.at, r.from, r.seconds, r.volume]), [[0, 0, 0.2, 1], [0.2, 5, 0.1, 1], [0.3, 5.1, 0.1, 0.5]]);
});

test("the HyperFrames wrapper refuses commands that sign in, upload or bill", () => {
  for (const c of ["auth", "cloud", "publish", "share", "billing", "lambda", "telemetry", undefined]) {
    const r = spawnSync(process.execPath, ["bin/clideo.mjs", "hyperframes", ...(c ? [c] : [])], { encoding: "utf8" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /local commands only/);
  }
});

test("interpolation, easing, springs and seeds follow their definitions", { skip: !existsSync(join(ENGINE, "node_modules/react-dom")) && "run clideo setup" }, () => {
  const load = createRequire(join(ENGINE, "package.json"));
  const temp = mkdtempSync(join(tmpdir(), "clideo-frame-"));
  try {
    const out = join(temp, "api.cjs");
    load("esbuild").buildSync({ entryPoints: [resolve("skills/clideo/engine/remotion/compat/remotion.tsx")], outfile: out, bundle: true, platform: "node", format: "cjs", nodePaths: [join(ENGINE, "node_modules")] });
    const { interpolate, Easing, spring, random } = load(out);
    const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
    near(interpolate(15, [0, 10, 20], [0, 1, 3]), 2);
    near(interpolate(30, [0, 10], [0, 1]), 3);
    near(interpolate(30, [0, 10], [0, 1], { extrapolateRight: "clamp" }), 1);
    near(interpolate(5, [0, 10], [0, 1], { easing: Easing.in(Easing.cubic) }), 0.125);
    assert.throws(() => interpolate(1, [0, 0], [0, 1]));
    near(Easing.bezier(0, 0, 1, 1)(0.3), 0.3);
    near(Easing.bezier(0.42, 0, 0.58, 1)(0.5), 0.5);
    near(Easing.out(Easing.quad)(0.5), 0.75);
    assert.equal(spring({ frame: 0, fps: 30 }), 0);
    near(spring({ frame: 300, fps: 30 }), 1, 1e-3);
    assert.ok(spring({ frame: 10, fps: 30 }) > 1);
    assert.ok(spring({ frame: 10, fps: 30, config: { overshootClamping: true } }) <= 1);
    assert.equal(random("a"), random("a"));
    assert.notEqual(random("a"), random("b"));
    assert.ok(random(1) >= 0 && random(1) < 1);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
