// Releases: the skill's VERSION matches package.json, and version comparison is numeric.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newer, localVersion } from "../skills/clideo/scripts/update.mjs";

test("skills/clideo/VERSION matches package.json", () => {
  assert.equal(localVersion(), JSON.parse(readFileSync("package.json", "utf8")).version);
});

test("versions compare numerically, with or without a leading v", () => {
  assert.ok(newer("v0.10.0", "0.9.1"));
  assert.ok(newer("1.0.0", "v0.12.3"));
  assert.ok(!newer("v0.9.1", "0.9.1"));
  assert.ok(!newer("0.9.0", "0.10.0"));
});
