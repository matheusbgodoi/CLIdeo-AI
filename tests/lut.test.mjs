// node --test tests/*.test.mjs — the LUT library (scripts/lut.py) with LUTs written here (no licensed pack needed).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LUT = join(ROOT, "skills/clideo/scripts/lut.py");
const TMP = mkdtempSync(join(tmpdir(), "clideo-lut-test-"));
const LIB = join(TMP, "luts.json");
after(() => rmSync(TMP, { recursive: true, force: true }));

const run = (...args) => {
  const [cmd, ...pre] = python();
  return spawnSync(cmd, [...pre, LUT, ...args, "--lib", LIB], { encoding: "utf8" });
};
// a 2-point .cube: identity, or one that inverts the picture (easy to measure)
const cube = (path, invert) => {
  mkdirSync(dirname(path), { recursive: true });
  const rows = [];
  for (let b = 0; b < 2; b++) for (let g = 0; g < 2; g++) for (let r = 0; r < 2; r++) rows.push(invert ? `${1 - r} ${1 - g} ${1 - b}` : `${r} ${g} ${b}`);
  writeFileSync(path, `LUT_3D_SIZE 2\n${rows.join("\n")}\n`);
};
cube(join(TMP, "Pack/Normal/Invert.cube"), true);
cube(join(TMP, "Pack/Log/Apple/Invert[iPhone].cube"), false);
cube(join(TMP, "Pack/Log/Sony/SLOG3/Invert_SLG3.cube"), false);

const meanLuma = (file) => {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-vf", "scale=16:16,format=gray", "-frames:v", "1", "-f", "rawvideo", "-"]);
  return r.stdout.reduce((s, v) => s + v, 0) / r.stdout.length;
};

test("index separates normal and per-camera log versions of one look", () => {
  const r = run("index", join(TMP, "Pack"));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /3 LUTs/);
  assert.match(r.stdout, /looks: Invert\n/);
  assert.match(r.stdout, /apple, sony-slog3/);
});

test("apply picks the normal LUT by default, the camera's log LUT with --log, and mixes by strength", () => {
  const src = join(TMP, "dark.mp4");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x202020:s=64x64:d=0.5", "-pix_fmt", "yuv420p", src]);
  const out = (name, ...extra) => {
    const f = join(TMP, `${name}.mp4`);
    const r = run("apply", src, f, "--look", "invert", ...extra);
    assert.equal(r.status, 0, r.stderr);
    return meanLuma(f);
  };
  const before = meanLuma(src);
  assert.ok(out("normal") > 200, "the normal Invert LUT inverts");
  assert.ok(Math.abs(out("apple", "--log", "iphone") - before) < 4, "the Apple log version (identity here) leaves it");
  const half = out("half", "--strength", "0.5");
  assert.ok(half > before + 60 && half < 200, `strength 0.5 lands between (${half})`);
  const missing = run("apply", src, join(TMP, "x.mp4"), "--look", "invert", "--log", "canon");
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /no log version for canon/);
});
