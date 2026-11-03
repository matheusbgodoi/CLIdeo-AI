// node --test tests/*.test.mjs — the Golden Hour Anime library stays deterministic (parallel render workers must paint
// identical frames): seeded randomness and noise, bundled with the engine workspace's esbuild (skipped without it).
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
const load = () => {
  const out = join(mkdtempSync(join(tmpdir(), "clideo-anime-")), "random.cjs");
  const r = spawnSync(ESBUILD, [join(ROOT, "skills/clideo/engine/remotion/clideo/lib/anime/random.ts"), "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`, "--log-level=warning"]);
  assert.equal(r.status, 0, String(r.stderr));
  return createRequire(import.meta.url)(out);
};

t("seeded randomness repeats exactly; different seeds differ; noise stays in [0, 1)", () => {
  const { Rand, noise2, hashString } = load();
  const seq = (seed) => { const r = new Rand(seed); return Array.from({ length: 50 }, () => r.next()); };
  assert.deepEqual(seq("cloud band 3"), seq("cloud band 3"));
  assert.notDeepEqual(seq("cloud band 3"), seq("cloud band 4"));
  assert.equal(hashString("glasshouse"), hashString("glasshouse"));
  for (let i = 0; i < 200; i++) {
    const v = noise2(i * 0.37, i * 0.11, "fog");
    assert.ok(v >= 0 && v < 1, `noise ${v}`);
  }
});
