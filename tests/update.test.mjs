// Releases: the skill's VERSION matches package.json, and version comparison is numeric.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newer, localVersion, updateTarget } from "../skills/clideo/scripts/update.mjs";

test("skills/clideo/VERSION matches package.json", () => {
  assert.equal(localVersion(), JSON.parse(readFileSync("package.json", "utf8")).version);
});

test("versions compare numerically, with or without a leading v", () => {
  assert.ok(newer("v0.10.0", "0.9.1"));
  assert.ok(newer("1.0.0", "v0.12.3"));
  assert.ok(!newer("v0.9.1", "0.9.1"));
  assert.ok(!newer("0.9.0", "0.10.0"));
});

test("update installs the release read now, never an older one from a stale cache", () => {
  // the reported case: cache stuck at v0.10.0, latest v0.15.0, installed 0.14.3 → v0.10.0 was installed
  assert.equal(updateTarget({ latest: { tag: "v0.15.0" }, cached: { tag: "v0.10.0" }, installed: "0.14.3" }), "v0.15.0");
  assert.equal(updateTarget({ latest: null, cached: { tag: "v0.10.0" }, installed: "0.14.3" }), null);
  assert.equal(updateTarget({ latest: null, cached: { tag: "v0.15.0" }, installed: "0.14.3" }), "v0.15.0");
  assert.equal(updateTarget({ latest: { tag: "v0.15.0" }, installed: "0.15.0" }), null);
  assert.equal(updateTarget({ asked: "0.12.0", latest: { tag: "v0.15.0" }, installed: "0.15.0" }), "v0.12.0");
});
