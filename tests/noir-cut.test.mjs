import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "skills/clideo/scripts/clideo.mjs");
const TMP = mkdtempSync(join(tmpdir(), "clideo-noir-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));
const run = (args, env = {}) => spawnSync(process.execPath, [CLI, "noir-cut", ...args], {
  encoding: "utf8", env: { ...process.env, CLIDEO_NO_UPDATE_CHECK: "1", ...env },
});

test("Noir Cut is discoverable without a configured Python runtime", () => {
  const result = run(["--help"], { CLIDEO_NOIR_PYTHON: join(TMP, "missing-python") });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /noir-cut render/);
  assert.match(result.stdout, /noir-cut sound/);
});

test("invalid sound scenes fail before creating output", () => {
  const output = join(TMP, "invalid-sound");
  const result = run(["sound", "--scene", "unknown", "--out", output]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /scene/);
  assert.equal(existsSync(output), false);
});

test("missing Python and missing packages have actionable errors before writing output", () => {
  const output = join(TMP, "missing-runtime.mp4");
  const missing = run(["render", "--out", output], { CLIDEO_NOIR_PYTHON: join(TMP, "missing-python") });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /CLIDEO_NOIR_PYTHON/);
  assert.equal(existsSync(output), false);

  const environment = join(TMP, "empty-venv");
  const created = spawnSync(process.env.CLIDEO_NOIR_PYTHON || "python3", ["-m", "venv", "--without-pip", environment], { encoding: "utf8" });
  assert.equal(created.status, 0, created.stderr);
  const check = run(["check"], { CLIDEO_NOIR_PYTHON: join(environment, "bin", "python") });
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /numpy/);
  assert.match(check.stderr, /requirements-local\.txt/);
});

test("an unreadable font is rejected before creating a still", () => {
  const output = join(TMP, "missing-font.png");
  const result = run(["render", "--still", "8", "--out", output], {
    CLIDEO_NOIR_FONT: join(TMP, "missing-font.ttf"),
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /CLIDEO_NOIR_FONT/);
  assert.equal(existsSync(output), false);
});

test("the public CLI renders a native still and a real H264 clip", () => {
  const still = join(TMP, "title.png");
  const image = run(["render", "--scene", "title", "--word", "ideia", "--width", "320", "--still", "12.5", "--out", still]);
  assert.equal(image.status, 0, image.stderr);
  const video = join(TMP, "title.mp4");
  const encoded = run(["render", "--width", "320", "--frames", "2", "--out", video]);
  assert.equal(encoded.status, 0, encoded.stderr);
  for (const file of [still, video]) {
    const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height,nb_frames,r_frame_rate,pix_fmt", "-of", "json", file], { encoding: "utf8" });
    assert.equal(probe.status, 0, probe.stderr);
    const stream = JSON.parse(probe.stdout).streams[0];
    assert.deepEqual([stream.width, stream.height], [320, 180]);
    assert.equal(stream.codec_name, file === still ? "png" : "h264");
    if (file === video) {
      assert.equal(stream.nb_frames, "2");
      assert.equal(stream.r_frame_rate, "24/1");
      assert.equal(stream.pix_fmt, "yuv420p");
    }
  }
});

test("the public sound CLI writes stereo 48 kHz stems", () => {
  const output = join(TMP, "sound");
  const result = run(["sound", "--scene", "title", "--duration", "0.5", "--seed", "7", "--out", output]);
  assert.equal(result.status, 0, result.stderr);
  for (const name of ["noir-full.wav", "noir-sfx-only.wav", "noir-suspense-bed.wav"]) {
    const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate,channels,duration", "-of", "json", join(output, name)], { encoding: "utf8" });
    assert.equal(probe.status, 0, probe.stderr);
    const stream = JSON.parse(probe.stdout).streams[0];
    assert.equal(stream.sample_rate, "48000");
    assert.equal(stream.channels, 2);
    assert.equal(Number(stream.duration), 0.5);
  }
});
