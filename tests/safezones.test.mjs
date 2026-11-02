// node --test tests/*.test.mjs — platform safe zones (lib/safeZones.ts, bundled with the engine workspace's esbuild; skipped before `clideo setup`).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE_DIR = process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine");
const ESBUILD = join(ENGINE_DIR, "node_modules", ".bin", "esbuild");
const t = existsSync(ESBUILD) ? test : test.skip;
const tmp = mkdtempSync(join(tmpdir(), "clideo-zones-"));

const load = () => {
  const out = join(tmp, "zones.cjs");
  const src = join(ROOT, "skills", "clideo", "engine", "remotion", "clideo", "lib", "safeZones.ts");
  const r = spawnSync(ESBUILD, [src, "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`, "--log-level=warning"]);
  assert.equal(r.status, 0, String(r.stderr));
  return createRequire(import.meta.url)(out);
};

t("the measured sheets: Reels, TikTok (540x960 doubled) and Shorts", () => {
  const { safeZoneFor } = load();
  const pick = (z) => [z.top, z.bottom, z.left, z.right, z.railTop, z.railLeft];
  assert.deepEqual(pick(safeZoneFor("instagram-reels", 1080, 1920)), [420, 1500, 48, 1032, 1100, 840]);
  assert.deepEqual(pick(safeZoneFor("tiktok", 1080, 1920)), [252, 1216, 120, 960, 360, 840]);
  assert.deepEqual(pick(safeZoneFor("youtube-shorts", 1080, 1920)), [240, 1540, 60, 960, 720, 880]);
  assert.deepEqual(pick(safeZoneFor("tiktok", 540, 960)), [126, 608, 60, 480, 180, 420]);
});

t("all-platforms is inside every platform's safe area", () => {
  const { safeZoneFor } = load();
  const all = safeZoneFor("all-platforms", 1080, 1920);
  for (const p of ["instagram-reels", "tiktok", "youtube-shorts"]) {
    const z = safeZoneFor(p, 1080, 1920);
    assert.ok(all.top >= z.top && all.bottom <= z.bottom, `${p}: vertical`);
    assert.ok(all.left >= (z.sidesDead ? z.left : 0) && all.right <= (z.sidesDead ? z.right : 1080), `${p}: sides`);
    // wherever the platform has its rail, all-platforms has one at least as far left
    assert.ok(all.railTop <= z.railTop && all.railLeft <= z.railLeft, `${p}: rail`);
  }
});

t("centred captions: Reels keeps the full-width band above the rail; TikTok/Shorts narrow it around the centre", () => {
  const { safeZoneFor, fullWidthBand } = load();
  assert.deepEqual(fullWidthBand(safeZoneFor("instagram-reels", 1080, 1920), 1080), { top: 420, bottom: 1100, width: 984, centerY: 760 });
  const tt = fullWidthBand(safeZoneFor("tiktok", 1080, 1920), 1080);
  assert.deepEqual(tt, { top: 252, bottom: 1216, width: 600, centerY: 734 });
  assert.ok(540 + tt.width / 2 <= 840 && 540 - tt.width / 2 >= 120, "inside the left margin and the rail");
  assert.equal(fullWidthBand(safeZoneFor("youtube-shorts", 1080, 1920), 1080).width, 680);
});

test("make-plan accepts the platform presets and rejects unknown ones", () => {
  const SKILL = join(ROOT, "skills", "clideo");
  const words = join(tmp, "w.json");
  writeFileSync(words, JSON.stringify([{ word: " Oi", start: 0, end: 0.3 }, { word: " gente.", start: 0.3, end: 0.6 }]));
  const run = (safeZone) => {
    const spec = join(tmp, "s.json");
    writeFileSync(spec, JSON.stringify({ language: "pt-BR", safeZone, blocks: [{ mode: "simple", from: 0, to: 2 }] }));
    return spawnSync(process.execPath, [join(SKILL, "scripts", "make-plan.mjs"), "--words", words, "--spec", spec, "--out", join(tmp, "p.json")], { encoding: "utf8" });
  };
  for (const p of ["tiktok", "youtube-shorts", "all-platforms"]) assert.equal(run(p).status, 0, p);
  const bad = run("snapchat");
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /not a preset/);
});
