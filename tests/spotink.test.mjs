// node --test tests/*.test.mjs — the Spot Ink motion kit is a pure function of time (Remotion paints frames in parallel
// and out of order): curves, springs, tracks, cameras, morphs and staggers give the same value for the same t and
// respect their documented ends. Bundled with the engine workspace's esbuild (skipped without it).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ESBUILD = join(process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine"), "node_modules", ".bin", "esbuild");
const t = existsSync(ESBUILD) ? test : test.skip;
let motion;
const load = () => {
  if (motion) return motion;
  const out = join(mkdtempSync(join(tmpdir(), "clideo-spotink-")), "motion.cjs");
  const r = spawnSync(ESBUILD, [join(ROOT, "skills/clideo/engine/remotion/clideo/lib/spotinkMotion.ts"), "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`, "--log-level=warning"]);
  assert.equal(r.status, 0, String(r.stderr));
  return (motion = createRequire(import.meta.url)(out));
};
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

t("named curves start at 0 and end at 1; whizz is almost still at both ends", () => {
  const { E } = load();
  for (const [name, f] of Object.entries(E)) {
    near(f(0), 0, 1e-3);
    near(f(1), 1, 1e-3);
    assert.ok(Number.isFinite(f(0.5)), name);
  }
  assert.ok(E.whizz(0.1) < 0.05 && E.whizz(0.9) > 0.95, "whizz throws in the middle");
});

t("springs settle at their target and kicks ring out to rest", () => {
  const { spring, kick, springTrack } = load();
  assert.equal(spring(1, 2), 0);
  near(spring(5, 0, { k: 170, damp: 0.45 }), 1, 1e-3);
  assert.ok(spring(0.25, 0, { k: 170, damp: 0.3 }) > 1, "an under-damped spring overshoots");
  assert.equal(kick(0, 1), 0);
  near(kick(6, 0), 0, 1e-3);
  near(springTrack(9, [[0, 10], [2, 40], [4, -5]]), -5, 1e-2);
});

t("tracks hold before the first key and after the last, and hit every key", () => {
  const { track } = load();
  const keys = [{ t: 1, v: 0 }, { t: 2, v: 10, ease: "outExpo" }, { t: 3, v: 4, ease: "whizz" }];
  assert.equal(track(0, keys), 0);
  near(track(2, keys), 10);
  assert.equal(track(9, keys), 4);
  assert.deepEqual(track(5, [{ t: 0, v: [0, 0] }, { t: 1, v: [3, 4] }]), [3, 4]);
});

t("the camera passes through its keys and reports a pan velocity", () => {
  const { cam } = load();
  const keys = [{ t: 0, x: 0, y: 0, zoom: 1 }, { t: 1, x: 100, zoom: 4, ease: "linear" }];
  const end = cam(1, keys);
  near(end.x, 100, 1e-3);
  near(end.zoom, 4, 1e-3);
  near(cam(0.5, keys).zoom, 2, 1e-3); // zoom interpolates in log space
  assert.ok(cam(0.5, keys).speed > 0);
  assert.deepEqual(cam(0.37, keys), cam(0.37, keys));
});

t("morphs land on their end shapes and staggers stay within the cap", () => {
  const { morphPoly, stagger } = load();
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const tri = [[0, 0], [20, 0], [10, 15]];
  const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2);
  near(area(morphPoly(square, tri, 0, 64)), 100, 1);
  near(area(morphPoly(square, tri, 1, 64)), 150, 1);
  assert.equal(morphPoly(square, tri, 0.5, 64).length, 64);
  for (const from of ["start", "end", "center", "edges"]) {
    const d = Array.from({ length: 40 }, (_, i) => stagger(i, 40, 0.08, { from }));
    assert.ok(Math.min(...d) >= 0 && Math.max(...d) <= 0.7 + 1e-9, `${from}: ${Math.max(...d)}`);
  }
});
