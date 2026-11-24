// node --test tests/*.test.mjs — reference-video analysis (scripts/analyze.py, references/analyze.md).
// Synthetic clips made with ffmpeg, analysed without transcript or OCR, so the test runs offline in a few seconds.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ANALYZE = join(ROOT, "skills", "clideo", "scripts", "analyze.py");
const [py, ...pyArgs] = python();
const hasDeps = spawnSync(py, [...pyArgs, "-c", "import cv2, numpy"]).status === 0;
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const skip = !hasDeps || !hasFfmpeg ? "needs ffmpeg and the CLIdeo venv (numpy, opencv)" : false;

const ffmpeg = (...args) => {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
};

const analyze = (video, out) => {
  const r = spawnSync(py, [...pyArgs, ANALYZE, video, out, "--no-transcript", "--no-ocr"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(readFileSync(join(out, "analysis.json"), "utf8"));
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const near = (hex, target, tolerance = 24) => rgb(hex).every((c, i) => Math.abs(c - target[i]) <= tolerance);

test("three coloured segments are exactly three shots with the right palette", { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-analyze-"));
  const video = join(dir, "rgb.mp4");
  ffmpeg(
    "-f", "lavfi", "-i", "color=c=0xE02020:s=320x180:r=30:d=1",
    "-f", "lavfi", "-i", "color=c=0x20B040:s=320x180:r=30:d=1",
    "-f", "lavfi", "-i", "color=c=0x2040E0:s=320x180:r=30:d=1",
    "-f", "lavfi", "-i", "sine=frequency=440:duration=3",
    "-filter_complex", "[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]", "-map", "[v]", "-map", "3:a",
    "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", video,
  );
  const out = join(dir, "analysis");
  const data = analyze(video, out);

  assert.equal(data.shots.length, 3);
  assert.deepEqual(data.cuts.map((c) => Math.round(c.time * 10) / 10), [1, 2]);
  const expected = [[0xe0, 0x20, 0x20], [0x20, 0xb0, 0x40], [0x20, 0x40, 0xe0]];
  data.shots.forEach((shot, i) => {
    assert.ok(Math.abs(shot.duration - 1) < 0.05, `shot ${i + 1} lasts ${shot.duration} s`);
    assert.ok(near(shot.palette[0].hex, expected[i]), `shot ${i + 1} is ${shot.palette[0].hex}`);
    assert.ok(shot.palette[0].share > 0.95);
    assert.equal(shot.motion.camera, "static hold");
  });
  const overall = data.palette.overall.slice(0, 3);
  for (const target of expected) assert.ok(overall.some((c) => near(c.hex, target) && c.share > 0.25), JSON.stringify(overall));
  assert.equal(data.pacing.cutsPerMinute, 40);
  assert.equal(data.text.skipped, "--no-ocr");
  assert.equal(Object.hasOwn(data, "visual"), false);
  assert.ok(data.audio.integratedLufs < 0);
  for (const file of ["report.md", "contact-sheet.png", "strip-1fps.png", "timeline.png"]) assert.ok(existsSync(join(out, file)), file);
  const report = readFileSync(join(out, "report.md"), "utf8");
  assert.match(report, /Shots: \*\*3\*\*/);
  assert.match(report, /## How to recreate this \(derived/);
});

test("a camera pan is one shot, labelled as a pan, not a run of cuts", { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-analyze-"));
  const video = join(dir, "pan.mp4");
  ffmpeg("-f", "lavfi", "-i", "testsrc=s=1280x180:r=30:d=3,crop=320:180:x='t*250':y=0", "-pix_fmt", "yuv420p", video);
  const data = analyze(video, join(dir, "analysis"));
  assert.equal(data.shots.length, 1);
  assert.equal(data.shots[0].motion.camera, "pan right");
  assert.equal(data.audio.present, false);
});

test("requesting visual analysis reports an unavailable local runtime", { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-vision-"));
  const video = join(dir, "frame.mp4");
  ffmpeg("-f", "lavfi", "-i", "color=c=red:s=320x180:r=30:d=1", "-pix_fmt", "yuv420p", video);
  const out = join(dir, "analysis");
  const r = spawnSync(py, [...pyArgs, ANALYZE, video, out, "--no-transcript", "--no-ocr",
    "--vision", "256m"], {
    encoding: "utf8",
    env: { ...process.env, CLIDEO_VISION_PYTHON: join(dir, "missing-python") },
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /visual analysis requires.*MLX/i);
  assert.equal(existsSync(join(out, "analysis.json")), false);
});
