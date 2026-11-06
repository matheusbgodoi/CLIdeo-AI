import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const MODULE = new URL("../skills/clideo/scripts/update.mjs", import.meta.url).href;
const RELEASE = { tag_name: "v99.0.0", html_url: "https://github.com/example/releases/v99.0.0", body: "Release notes" };

function checkRelease(t, { status = 404, gh = true, ghStatus = 0, ghRelease = RELEASE, action = "version", networkError = false, cached } = {}) {
  const temp = mkdtempSync(join(tmpdir(), "clideo-release-discovery-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const bin = join(temp, "bin");
  mkdirSync(bin);
  if (gh) {
    const command = join(bin, "gh");
    writeFileSync(command, `#!${process.execPath}\nconst {writeFileSync} = require('node:fs');\nwriteFileSync(${JSON.stringify(join(temp, "gh-args.json"))}, JSON.stringify(process.argv.slice(2)));\nconsole.log(${JSON.stringify(JSON.stringify(ghRelease))});\nprocess.exit(${ghStatus});\n`);
    chmodSync(command, 0o755);
  }
  if (cached) {
    mkdirSync(join(temp, "clideo"));
    writeFileSync(join(temp, "clideo/update-check.json"), JSON.stringify(cached));
  }
  const script = `
    globalThis.fetch = async () => {
      ${networkError ? "throw new Error('offline');" : ""}
      return { status: ${status}, ok: ${status === 200}, json: async () => (${JSON.stringify(RELEASE)}) };
    };
    const api = await import(${JSON.stringify(MODULE)});
    ${action === "update" ? "await api.update();" : "await api.version(['--check']);"}
    ${action === "notice" ? "api.notice('plan');" : ""}
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8", env: { ...process.env, XDG_CACHE_HOME: temp, PATH: bin,
      CLIDEO_NO_UPDATE_CHECK: "", CLIDEO_AUTO_UPDATE: "" },
  });
  const cache = join(temp, "clideo/update-check.json");
  const args = join(temp, "gh-args.json");
  return { ...result, cached: existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : null,
    cacheMode: existsSync(cache) ? statSync(cache).mode & 0o777 : null,
    ghArgs: existsSync(args) ? JSON.parse(readFileSync(args, "utf8")) : null };
}

test("a private release is found through existing gh authentication after anonymous 404", (t) => {
  const result = checkRelease(t);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /v99\.0\.0 available/);
  assert.doesNotMatch(result.stdout, /no release published/);
  assert.equal(result.cached?.tag, "v99.0.0");
  assert.deepEqual(result.ghArgs, ["api", "--hostname", "github.com", "repos/matheusbgodoi/CLIdeo-AI/releases/latest"]);
});

test("public release discovery keeps the anonymous path without invoking gh", (t) => {
  const result = checkRelease(t, { status: 200 });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /v99\.0\.0 available/);
  assert.equal(result.ghArgs, null);
  assert.equal(result.cached?.notes, "Release notes");
});

test("authentication failures and network errors can use authenticated discovery", (t) => {
  for (const options of [{ status: 401 }, { status: 403 }, { networkError: true }]) {
    const result = checkRelease(t, options);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /v99\.0\.0 available/);
    assert.equal(result.cached?.tag, "v99.0.0");
  }
});

test("missing or denied gh access reports uncertainty without claiming no releases", (t) => {
  for (const options of [{ gh: false }, { ghStatus: 1 }]) {
    const result = checkRelease(t, options);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /could not check GitHub releases.*repository access/);
    assert.doesNotMatch(result.stdout, /no release published|up to date/);
    assert.equal(result.cached, null);
  }
});

test("authenticated release results feed the existing cached update notice", (t) => {
  const result = checkRelease(t, { action: "notice" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /CLIdeo v99\.0\.0 is available.*clideo update/);
  assert.equal(result.cached?.url, RELEASE.html_url);
});

test("failed discovery preserves the previous cache without reporting it as current", (t) => {
  const cached = { tag: "v98.0.0", url: "https://example.com/old", checkedAt: 1 };
  const result = checkRelease(t, { ghStatus: 1, cached });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /could not check GitHub releases/);
  assert.deepEqual(result.cached, cached);
});

test("update does not report up to date when discovery fails and no release is cached", (t) => {
  const result = checkRelease(t, { gh: false, action: "update" });
  assert.notEqual(result.status, 0);
  assert.doesNotMatch(result.stdout, /up to date/);
  assert.match(result.stderr, /could not determine.*release/i);
});

test("invalid authenticated responses cannot poison the cache", (t) => {
  const result = checkRelease(t, { ghRelease: null });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /could not check GitHub releases/);
  assert.equal(result.cached, null);
});

test("authenticated metadata stays private in new and existing cache files", (t) => {
  for (const options of [{}, { cached: { tag: "v98.0.0", checkedAt: 1 } }]) {
    const result = checkRelease(t, options);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.cacheMode, 0o600);
  }
});
