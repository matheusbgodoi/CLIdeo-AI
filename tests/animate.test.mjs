// node --test tests/
// The vendored animation toolkit (skills/clideo/animate) builds the example piece
// through the clideo CLI; no browser needed (build only checks the script).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = join(ROOT, "skills", "clideo");
const CLI = join(SKILL, "scripts", "clideo.mjs");
const clideo = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });

test("clideo animate builds the superpoderes example with the sketchbook style", () => {
  const piece = join(mkdtempSync(join(tmpdir(), "clideo-animate-")), "superpoderes");
  cpSync(join(SKILL, "examples", "animated-broll", "superpoderes"), piece, { recursive: true });
  const r = clideo("animate", "build", piece);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /style: sketchbook.*syntax ok/);
  const html = readFileSync(join(piece, "index.html"), "utf8");
  assert.match(html, /window\.renderFrame = renderFrame/);
  assert.match(html, /const FPS = 30, W = 1230, H = 600;/);
});

test("clideo animate lists the toolkit's tools when the tool is unknown", () => {
  const r = clideo("animate", "nope");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /usage: clideo animate <[^>]*build[^>]*export[^>]*>/);
});

test("the vendored toolkit keeps its MIT license and is not a second skill", () => {
  const animate = join(SKILL, "animate");
  assert.match(readFileSync(join(animate, "LICENSE"), "utf8"), /MIT License[\s\S]*Copyright \(c\) 2026 cth9191/);
  assert.ok(existsSync(join(animate, "ANIMATE.md")));
  assert.ok(!existsSync(join(animate, "SKILL.md")));
});
