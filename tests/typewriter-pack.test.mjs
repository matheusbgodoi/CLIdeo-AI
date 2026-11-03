// node --test tests/*.test.mjs — scripts/typewriter-pack.py on a tiny template made of generated images.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TMP = mkdtempSync(join(tmpdir(), "clideo-twpack-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));
const img = (path, src) => {
  mkdirSync(dirname(path), { recursive: true });
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", src, "-frames:v", "1", path]);
  assert.equal(r.status, 0, String(r.stderr));
};

test("finds strike sequences, the space bar, textures and the bail; writes a pack the engine can load", () => {
  const src = join(TMP, "Template", "Assets");
  for (const k of ["Key 01", "Key 02"]) for (const n of [1, 2, 10]) img(join(src, "Video", k, `${k}_${String(n).padStart(3, "0")}.png`), "color=c=black@0.5:s=384x216,format=rgba");
  for (const n of [1, 2]) img(join(src, "Video", "Key Space", `Key Space_${String(n).padStart(3, "0")}.png`), "color=c=black:s=384x216,format=rgba");
  img(join(src, "Image", "Texture", "Texture Paper.jpg"), "color=c=gray:s=600x400");
  img(join(src, "Image", "Texture", "Texture Text.jpg"), "color=c=white:s=600x400");
  img(join(src, "Image", "Typewriter", "Typewriter-Part.png"), "color=c=black:s=660x34,format=rgba");
  const engine = join(TMP, "engine");
  const [cmd, ...pre] = python();
  const r = spawnSync(cmd, [...pre, join(ROOT, "skills/clideo/scripts/typewriter-pack.py"), src, "--name", "tw", "--width", "192"], { encoding: "utf8", env: { ...process.env, CLIDEO_ENGINE: engine } });
  assert.equal(r.status, 0, r.stderr);
  const pack = JSON.parse(readFileSync(join(engine, "public/clideo/packs/tw/pack.json"), "utf8"));
  assert.equal(pack.strikes.length, 2);
  assert.deepEqual(pack.strikes[0].map((p) => p.split("/").pop()), ["strike1_01.png", "strike1_02.png", "strike1_03.png"], "numbered order (1, 2, 10)");
  assert.equal(pack.space.length, 2);
  for (const k of ["paper", "ink", "bail"]) assert.ok(existsSync(join(engine, "public", pack[k])), k);
  assert.equal(pack.impactFrame, 2);
});

test("measures each sequence's impact frame and the strike point (where the typebar shows on impact)", () => {
  const src = join(TMP, "Measured", "Assets");
  const rest = "color=c=black@0.5:s=384x216,format=rgba";
  const bar = `${rest},drawbox=x=115:y=86:w=10:h=24:color=white@1:t=fill`; // centre x 120 → 0.3125 of the width, inside the ribbon band
  for (const [n, f] of [[1, rest], [2, rest], [3, bar], [4, rest]]) img(join(src, "Video", "Key 01", `Key 01_00${n}.png`), f);
  for (const n of [1, 2]) img(join(src, "Video", "Key 02", `Key 02_00${n}.png`), rest);
  const engine = join(TMP, "engine2");
  const [cmd, ...pre] = python();
  const r = spawnSync(cmd, [...pre, join(ROOT, "skills/clideo/scripts/typewriter-pack.py"), src, "--name", "m", "--width", "384"], { encoding: "utf8", env: { ...process.env, CLIDEO_ENGINE: engine } });
  assert.equal(r.status, 0, r.stderr);
  const pack = JSON.parse(readFileSync(join(engine, "public/clideo/packs/m/pack.json"), "utf8"));
  assert.deepEqual(pack.impacts, [2, 2], "the bar's frame; a still sequence falls back to frame 2");
  assert.ok(Math.abs(pack.strikeX - 0.3125) < 0.01, `strike point ${pack.strikeX}`);
  const forced = spawnSync(cmd, [...pre, join(ROOT, "skills/clideo/scripts/typewriter-pack.py"), src, "--name", "m", "--width", "384", "--strike-x", "0.4"], { encoding: "utf8", env: { ...process.env, CLIDEO_ENGINE: engine } });
  assert.equal(forced.status, 0, forced.stderr);
  assert.equal(JSON.parse(readFileSync(join(engine, "public/clideo/packs/m/pack.json"), "utf8")).strikeX, 0.4);
});
