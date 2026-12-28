import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function fixture(t, size) {
  const dir = mkdtempSync(join(tmpdir(), "clideo-encode-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const src = join(dir, "input.mkv");
  const out = join(dir, "output.mp4");
  const r = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=220:duration=1",
    ...(!size ? [] : ["-f", "lavfi", "-i", "color=s=" + size + ":d=1,format=yuv444p", "-c:v", "ffv1"]),
    "-c:a", "pcm_s16le", src]);
  assert.equal(r.status, 0, String(r.stderr));
  const run = spawnSync(process.execPath, ["bin/clideo.mjs", "finalize", src, out], { encoding: "utf8" });
  return { run, out };
}

test("a failed H.264 encode never silently ships audio in place of a video", t => {
  const { run, out } = fixture(t, "101x101");
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /video encode failed/i);
  assert.equal(existsSync(out), false);
});

test("audio-only input can still be mastered", t => {
  const { run } = fixture(t);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /codec_name=aac/);
});

test("only an explicit compatible picture copy preserves every encoded video packet", t => {
  const { run, out } = fixture(t, "160x90");
  assert.equal(run.status, 0, run.stderr);
  const copy = out + ".mp4";
  const r = spawnSync(process.execPath, ["bin/clideo.mjs", "finalize", out, copy, "--copy-video"], {encoding:"utf8"});
  assert.equal(r.status, 0, r.stderr);
  const digest = path => {
    const hash = spawnSync("ffmpeg", ["-v", "error", "-i", path, "-map", "0:v:0", "-c", "copy", "-f", "hash", "-"], {encoding:"utf8"});
    assert.equal(hash.status, 0, hash.stderr);
    return hash.stdout;
  };
  assert.equal(digest(copy), digest(out));
  assert.match(r.stdout, /picture copied/);
});

test("copy mode refuses incompatible source and invalid targets", t => {
  const {out} = fixture(t);
  for (const flag of ["--copy-video", "--bogus"]) {
    const dest = out + ".mp4";
    const r = spawnSync(process.execPath, ["bin/clideo.mjs", "finalize", out, dest, flag]);
    assert.notEqual(r.status, 0);
    assert.equal(existsSync(dest), false);
  }
});
