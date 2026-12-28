// node --test tests/setup.test.mjs — refreshing the workspace never deletes the user's own files.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("setup keeps your own components and projects, and refreshes CLIdeo's", (t) => {
  const engine = mkdtempSync(join(tmpdir(), "clideo-setup-"));
  t.after(() => rmSync(engine, { recursive: true, force: true }));
  const src = join(engine, "src/clideo");
  for (const d of ["components/kit", "projects", "fonts"]) mkdirSync(join(src, d), { recursive: true });
  // present faces are not downloaded again
  for (const f of ["PlayfairDisplay-Italic", "SpecialElite-Regular", "CutiveMono-Regular", "Geist", "GeistMono"]) writeFileSync(join(src, "fonts", `${f}.woff2`), "face");
  writeFileSync(join(src, "components/MyKit.tsx"), "mine");
  writeFileSync(join(src, "components/kit/Deep.tsx"), "mine too");
  writeFileSync(join(src, "projects/film.tsx"), "film");
  writeFileSync(join(src, "components/Typewriter.tsx"), "outdated");
  const r = spawnSync(process.execPath, ["skills/clideo/scripts/setup.mjs", "--engine", engine, "--skip-npm", "--skip-pip", "--skip-animate", "--skip-paint"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(src, "components/MyKit.tsx"), "utf8"), "mine");
  assert.equal(readFileSync(join(src, "components/kit/Deep.tsx"), "utf8"), "mine too");
  assert.equal(readFileSync(join(src, "projects/film.tsx"), "utf8"), "film");
  assert.notEqual(readFileSync(join(src, "components/Typewriter.tsx"), "utf8"), "outdated");
  assert.ok(existsSync(join(engine, "src/compat/remotion.tsx")));
  assert.match(r.stdout, /kept your own files: .*MyKit\.tsx/);
});
