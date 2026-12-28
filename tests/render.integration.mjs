// node --test tests/render.integration.mjs — real renders through HyperFrames. Needs `clideo setup` in $CLIDEO_ENGINE.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { ENGINE } from "../skills/clideo/scripts/paths.mjs";

const temp = mkdtempSync(join(tmpdir(), "clideo-render-test-"));
after(() => rmSync(temp, { recursive: true, force: true }));
const at = (name) => join(temp, name);
writeFileSync(at("empty.json"), '{"blocks":[]}');
const run = (bin, args, raw) => {
  const r = spawnSync(bin, args, { encoding: raw ? "buffer" : "utf8", maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, String(r.error || r.stderr).slice(-2000));
  return r.stdout;
};
const clideo = (...args) => run(process.execPath, ["bin/clideo.mjs", ...args]);
/** RGBA of one pixel of one decoded picture. */
const pixel = (file, x, y, before = [], n = 0) =>
  [...run("ffmpeg", ["-v", "error", ...before, "-i", file, "-vf", `select=eq(n\\,${n}),scale=flags=accurate_rnd+full_chroma_int,format=rgba,crop=1:1:${x}:${y}`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"], true)];

test("a clip keeps its frame clock, trim, sound and colour inside a composition", () => {
  // luma steps every source frame at 24 fps, shown on a 30 fps timeline
  run("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=black:s=320x568:r=24:d=2,format=yuv420p,geq=lum='40+4*N':cb=128:cr=128", "-f", "lavfi", "-i", "sine=440:d=2", "-c:v", "libx264", "-qp", "0", "-colorspace", "bt709", "-color_range", "tv", at("steps.mp4")]);
  writeFileSync(at("plan.json"), JSON.stringify({ blocks: [], videoSrc: at("steps.mp4"), durationInSeconds: 1, fps: 30 }));
  const line = JSON.parse(clideo("render", "CaptionTrackVideo", at("plan.json"), at("out.mp4")));
  assert.deepEqual([line.frames, line.fps, line.audio], [30, 30, true]);
  const info = JSON.parse(run("ffprobe", ["-v", "error", "-count_frames", "-show_streams", "-of", "json", at("out.mp4")])).streams;
  assert.deepEqual([info[0].nb_read_frames, info[0].r_frame_rate, info[0].color_space], ["30", "30/1", "bt709"]);
  assert.equal(info[1].codec_type, "audio");
  for (const n of [0, 1, 2, 11, 29]) {
    const expected = ((40 + 4 * Math.round((n * 24) / 30) - 16) * 255) / 219;
    const got = pixel(at("out.mp4"), 100, 100, [], n)[1];
    assert.ok(Math.abs(got - expected) <= 2.5, `frame ${n}: ${got} is not the nearest source picture (${expected})`);
  }
  clideo("render", "CaptionTrackVideo", at("plan.json"), at("part"), "--frames", "4-6", "--scale", "0.5");
  assert.deepEqual(readdirSync(at("part")), ["f_000004.png", "f_000005.png", "f_000006.png"]);
});

test("a file from the workspace's public folder reaches the final picture", (t) => {
  const name = `render-test-${process.pid}`;
  const folder = join(ENGINE, "public", name);
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  mkdirSync(folder, { recursive: true });
  run("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=0x20c040:s=64x64,format=rgb24", "-frames:v", "1", join(folder, "green one.png")]);
  writeFileSync(at("entry.tsx"), `import React from "react";
import { Composition, Img, registerRoot, staticFile } from "remotion";
const Picture = () => <Img src={staticFile("${name}/green one.png")} style={{ width: 64, height: 64 }} />;
registerRoot(() => <Composition id="Picture" component={Picture as never} width={64} height={64} fps={24} durationInFrames={2} />);
`);
  clideo("render", "Picture", at("empty.json"), at("green.png"), "--entry", at("entry.tsx"));
  assert.deepEqual(pixel(at("green.png"), 32, 32), [0x20, 0xc0, 0x40, 255]);
});

test("the motion template keeps a clean alpha in every delivery format", () => {
  cpSync("skills/clideo/templates/motion", at("title"), { recursive: true });
  const check = spawnSync(process.execPath, ["bin/clideo.mjs", "hyperframes", "lint", at("title")], { encoding: "utf8" });
  assert.equal(check.status, 0, check.stdout + check.stderr);
  for (const [format, file, decoder] of [["mov", "t.mov", []], ["webm", "t.webm", ["-c:v", "libvpx-vp9"]]]) {
    clideo("hyperframes", "render", at("title"), "--fps", "24", "--format", format, "-o", at(file));
    assert.equal(pixel(at(file), 30, 30, decoder, 30)[3], 0, `${format}: empty corner`);
    assert.ok(pixel(at(file), 960, 698, decoder, 36)[3] >= 253, `${format}: solid rule`);
  }
});

test("an unknown composition names the registered ones", () => {
  const r = spawnSync(process.execPath, ["bin/clideo.mjs", "render", "Nope", at("empty.json"), at("no.png")], { encoding: "utf8" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /CaptionTrackVideo/);
});
