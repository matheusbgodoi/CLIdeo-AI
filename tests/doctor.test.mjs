import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "skills/clideo/scripts/clideo.mjs");

function run(t, args, extraEnv = {}) {
  const temp = mkdtempSync(join(tmpdir(), "clideo-doctor-"));
  t.after(() => rmSync(temp, { recursive: true }));
  const env = { ...process.env, HOME: temp, CLIDEO_ENGINE: join(temp, "missing-engine"),
    CLIDEO_VENV: join(temp, "missing-venv"), PATH: "", ...extraEnv };
  const result = spawnSync(process.execPath, [CLI, "doctor", ...args], { env, encoding: "utf8" });
  return { ...result, temp };
}

test("plan preflight does not require an engine, Python, FFmpeg or setup", (t) => {
  const result = run(t, ["--for", "plan", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.ok, true);
  assert.equal(report.workflow, "plan");
  assert.deepEqual(readdirSync(result.temp), []);
});

test("missing render dependencies return actionable structured errors without creating files", (t) => {
  const result = run(t, ["--for", "render", "--json"]);
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout);
  assert.equal(report.ok, false);
  assert.ok(report.checks.some((c) => c.id === "render-entry" && c.status === "error"));
  assert.ok(report.checks.some((c) => c.id === "hyperframes-cli" && c.status === "error"));
  assert.ok(report.checks.filter((c) => c.status === "error").every((c) => c.hint));
  assert.deepEqual(readdirSync(result.temp), []);
});

test("a configured render workspace passes dependency checks without launching a browser", (t) => {
  const engine = mkdtempSync(join(tmpdir(), "clideo-doctor-engine-"));
  t.after(() => rmSync(engine, { recursive: true }));
  mkdirSync(join(engine, "src/clideo"), { recursive: true });
  mkdirSync(join(engine, "node_modules/hyperframes/bin"), { recursive: true });
  mkdirSync(join(engine, "src/compat"), { recursive: true });
  writeFileSync(join(engine, "src/compat/remotion.tsx"), "// Fixture; never evaluated\n");
  writeFileSync(join(engine, "src/clideo/index.ts"), "// Fixture; never evaluated\n");
  writeFileSync(join(engine, "node_modules/hyperframes/bin/hyperframes.mjs"), "throw new Error('must not execute');\n");
  writeFileSync(join(engine, "package.json"), '{"name":"fixture"}\n');
  const before = readFileSync(join(engine, "package.json"), "utf8");
  const missingBinary = run(t, ["--for", "render", "--json"], { CLIDEO_ENGINE: engine, PATH: join(engine, "empty") });
  assert.equal(missingBinary.status, 1);
  assert.ok(JSON.parse(missingBinary.stdout).checks.some((c) => c.id === "ffmpeg-path" && c.status === "error"));
  const bin = join(engine, "bin");
  mkdirSync(bin);
  for (const name of ["ffmpeg", "ffprobe"]) {
    writeFileSync(join(bin, name), "#!/bin/sh\nexit 99\n"); // Availability only; never launched.
    chmodSync(join(bin, name), 0o755);
  }
  const result = run(t, ["--for", "render", "--json"], { CLIDEO_ENGINE: engine, PATH: bin });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).ok, true);
  assert.equal(readFileSync(join(engine, "package.json"), "utf8"), before);
});

test("media-aware plan checks ffprobe only when requested", (t) => {
  const result = run(t, ["--for", "plan", "--media", "--json"]);
  assert.equal(result.status, 1);
  assert.ok(JSON.parse(result.stdout).checks.some((c) => c.id === "ffprobe" && c.status === "error"));
});

test("transcription checks the selected backend and reports a missing Python", (t) => {
  const result = run(t, ["--for", "transcribe", "--transcriber", "mlx", "--json"]);
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout);
  assert.equal(report.transcriber, "mlx");
  assert.ok(report.checks.some((c) => c.id === "python" && c.status === "error"));
  assert.ok(report.checks.some((c) => c.id === "ffmpeg" && c.status === "error"));
});

test("mix requires local FFmpeg, ffprobe and Python, without checking a transcription model", (t) => {
  const result = run(t, ["--for", "mix", "--json"]);
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout);
  for (const id of ["ffmpeg", "ffprobe", "python"]) {
    assert.ok(report.checks.some((c) => c.id === id && c.status === "error"));
  }
  assert.ok(!report.checks.some((c) => c.id.startsWith("transcriber")));
});

test("invalid workflow or flag is rejected before probing dependencies", (t) => {
  for (const args of [["--for", "unknown", "--json"], ["--typo"], ["--for"], ["--transcriber", "bad"]]) {
    const result = run(t, args);
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /usage: clideo doctor/);
    assert.deepEqual(readdirSync(result.temp), []);
  }
});

test("an existing broken venv is reported instead of silently switching interpreters", (t) => {
  const venv = mkdtempSync(join(tmpdir(), "clideo-doctor-venv-"));
  t.after(() => rmSync(venv, { recursive: true }));
  mkdirSync(join(venv, "bin"));
  writeFileSync(join(venv, "bin/python"), "#!/missing/interpreter\n", { mode: 0o755 });
  const result = run(t, ["--for", "mix", "--json"], { CLIDEO_VENV: venv, PATH: process.env.PATH });
  assert.equal(result.status, 1);
  assert.ok(JSON.parse(result.stdout).checks.some((c) => c.id === "python" && c.status === "error"));
});
