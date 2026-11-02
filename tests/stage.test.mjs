// node --test tests/*.test.mjs — bundles lib/stage.ts with the engine workspace's esbuild (skipped without it).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE_DIR = process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine");
const ESBUILD = join(ENGINE_DIR, "node_modules", ".bin", "esbuild");
const t = existsSync(ESBUILD) ? test : test.skip;

const load = () => {
  const out = join(mkdtempSync(join(tmpdir(), "clideo-stage-")), "stage.cjs");
  const src = join(ROOT, "skills", "clideo", "engine", "remotion", "clideo", "lib", "stage.ts");
  const r = spawnSync(ESBUILD, [src, "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`, "--log-level=warning"]);
  assert.equal(r.status, 0, String(r.stderr));
  return createRequire(import.meta.url)(out);
};

const GEO = {
  width: 1080,
  height: 1920,
  face: { x: 540, y: 725, top: 480, bottom: 970 },
  seamY: 1000,
  fadePx: 230,
  headGap: 18,
  transitionMs: 450,
  chinGap: 26,
  splitCaptionTop: 650,
};
const SEGS = [
  { fromMs: 0, mode: "full", zoom: 1.15 },
  { fromMs: 2000, mode: "split", panel: "a" },
  { fromMs: 5000, mode: "split", panel: "a", zoom: 1.07 },
  { fromMs: 6000, mode: "full", zoom: 1.25 },
];

t("full mode puts the face as low as the caption room allows and keeps the frame covered", () => {
  const { poseFor } = load();
  for (const zoom of [1.15, 1.25, 1.32]) {
    const p = poseFor({ fromMs: 0, mode: "full", zoom }, GEO);
    const chin = p.faceY + (GEO.face.bottom - GEO.face.y) * zoom;
    assert.ok(Math.abs(chin - (GEO.seamY - 80 - GEO.chinGap)) < 1e-9, `chin just above a running caption (zoom ${zoom})`);
    assert.ok(p.faceY - GEO.face.y * zoom <= 0, "top edge above the frame (no gap)");
    assert.ok(p.faceY + (GEO.height - GEO.face.y) * zoom >= GEO.height, "bottom edge below the frame (no gap)");
    assert.equal(p.panel, 0);
  }
  // the 5-repos take at 1.25: bottom-aligned put the face centre at ~426 (the author's face cut by the dead zone)
  assert.ok(poseFor({ fromMs: 0, mode: "full", zoom: 1.25 }, GEO).faceY > 560);
});

t("full mode never leaves a gap: a face too big for the caption room stays bottom-aligned", () => {
  const { poseFor } = load();
  const big = { ...GEO, face: { x: 480, y: 790, top: 300, bottom: 1040 }, seamY: 1040, chinGap: 10 };
  const p = poseFor({ fromMs: 0, mode: "full", zoom: 1.1 }, big);
  assert.ok(Math.abs(p.faceY - (big.height - (big.height - big.face.y) * 1.1)) < 1e-9);
});

t("fullAnchor bottom keeps the pre-0.5 placement (posted reels re-render unchanged)", () => {
  const { poseFor } = load();
  for (const zoom of [1.15, 1.25, 1.32]) {
    const p = poseFor({ fromMs: 0, mode: "full", zoom }, { ...GEO, fullAnchor: "bottom" });
    assert.ok(Math.abs(p.faceY + (GEO.height - GEO.face.y) * zoom - GEO.height) < 1e-9, "bottom aligned");
  }
});

t("split mode puts the hair just under the seam", () => {
  const { poseFor } = load();
  const p = poseFor({ fromMs: 0, mode: "split" }, GEO);
  assert.equal(p.panel, 1);
  assert.equal(p.faceY - (GEO.face.y - GEO.face.top), GEO.seamY + GEO.headGap);
});

t("mode changes ease over transitionMs; zoom changes in the same mode are a hard punch", () => {
  const { poseAt, poseFor } = load();
  const mid = poseAt(SEGS, 2000 + GEO.transitionMs / 2, GEO);
  assert.ok(mid.panel > 0.4 && mid.panel < 0.6, `panel halfway: ${mid.panel}`);
  assert.deepEqual(poseAt(SEGS, 2000 + GEO.transitionMs, GEO), poseFor(SEGS[1], GEO));
  assert.deepEqual(poseAt(SEGS, 5000, GEO), poseFor(SEGS[2], GEO), "punch-in is instant");
  assert.ok(poseAt(SEGS, 6100, GEO).panel > 0 && poseAt(SEGS, 6100, GEO).panel < 1, "exit slide");
});

t("caption cards stay under the chin in full mode and may rise to splitCaptionTop in split", () => {
  const { captionTopAt, poseFor } = load();
  const full = poseFor(SEGS[0], GEO);
  const chin = full.faceY + (GEO.face.bottom - GEO.face.y) * full.zoom;
  assert.equal(captionTopAt(SEGS, 1000, GEO), chin + GEO.chinGap);
  assert.ok(captionTopAt(SEGS, 1000, GEO) < GEO.seamY, "room left for captions above the baseline");
  assert.equal(captionTopAt(SEGS, 3000, GEO), GEO.splitCaptionTop);
});
