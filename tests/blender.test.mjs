// node --test tests/*.test.mjs — scripts/blender.mjs: the pure job builders, and encode/comp through real ffmpeg
// on RGBA frames generated here (Blender itself is exercised by `clideo blender render`, not by this suite).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";
import { blenderCandidates, cleanProfile, compArgs, encodeArgs, frameArgs, framePattern, hdriSource, parseArgs } from "../skills/clideo/scripts/blender.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "skills/clideo/scripts/clideo.mjs");
const TMP = mkdtempSync(join(tmpdir(), "clideo-blender-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));

test("frame specs become Blender's flags; anything else is refused", () => {
  assert.deepEqual(frameArgs(undefined), ["-a"]);
  assert.deepEqual(frameArgs("1-540"), ["-s", "1", "-e", "540", "-a"]);
  assert.deepEqual(frameArgs("20,60,175"), ["-f", "20,60,175"]);
  assert.deepEqual(frameArgs("30"), ["-f", "30"]);
  assert.throws(() => frameArgs("540-1"), /start after end/);
  assert.throws(() => frameArgs("1..10"), /A-B or N,N,N/);
});

test("Poly Haven HDRIs resolve to their CC0 download and a cache file; paths stay paths", () => {
  const ph = hdriSource("polyhaven:studio_small_09");
  assert.equal(ph.url, "https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/4k/studio_small_09_4k.exr");
  assert.ok(ph.file.endsWith(join("hdri", "studio_small_09_4k.exr")));
  assert.match(hdriSource("polyhaven:studio_small_09@2k").url, /\/2k\/studio_small_09_2k\.exr$/);
  assert.deepEqual(hdriSource("my.exr"), { file: resolve("my.exr") });
});

test("Blender's usual install paths per platform", () => {
  assert.deepEqual(blenderCandidates("darwin"), ["/Applications/Blender.app/Contents/MacOS/Blender"]);
  assert.ok(blenderCandidates("linux").includes("/usr/bin/blender"));
  assert.deepEqual(blenderCandidates("win32", { ProgramFiles: join(TMP, "no-such-dir") }), []);
});

test("flags and positionals", () => {
  assert.deepEqual(parseArgs(["a.py", "out", "--preview", "--frames", "1-9", "--hdri", "x.exr"]), {
    pos: ["a.py", "out"],
    opts: { preview: true, frames: "1-9", hdri: "x.exr" },
  });
});

const ff = (args) => {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
};

test("encode → ProRes 4444 with alpha, comp → the overlay over a background, sized to it", () => {
  const frames = join(TMP, "frames");
  mkdirSync(frames);
  // 9 RGBA frames numbered from 5: a transparent field with an opaque white square
  ff(["-f", "lavfi", "-i", "color=c=white:s=64x96:r=30:d=0.3,format=rgba,geq=r=255:g=255:b=255:a='255*between(X,16,47)*between(Y,24,55)'", "-start_number", "5", join(frames, "f_%04d.png")]);
  assert.deepEqual(framePattern(frames), { pattern: join(frames, "f_%04d.png"), start: 5, count: 9, contiguous: true });
  assert.deepEqual(encodeArgs({ frames, out: "o.mov" }).slice(0, 11), ["-v", "error", "-y", "-framerate", "30", "-start_number", "5", "-i", join(frames, "f_%04d.png"), "-map", "0:v"]);

  const mov = join(TMP, "overlay.mov");
  const enc = spawnSync(process.execPath, [CLI, "blender", "encode", frames, mov], { encoding: "utf8" });
  assert.equal(enc.status, 0, enc.stderr);
  assert.match(enc.stdout, /9 frames, ProRes 4444 \+ alpha/);
  assert.match(enc.stdout, /alpha \(frame 4\): min 0, max \d+ — ok/);
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,pix_fmt", "-of", "csv=p=0", mov], { encoding: "utf8" });
  assert.match(probe.stdout.trim(), /^prores,yuva444p1[02]le$/); // ffprobe reports the decoder's 12-bit view

  const bg = join(TMP, "bg.mp4");
  ff(["-f", "lavfi", "-i", "color=c=0x204060:s=128x192:r=30:d=1", "-f", "lavfi", "-i", "sine=d=1", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", bg]);
  const out = join(TMP, "comp.mp4");
  const comp = spawnSync(process.execPath, [CLI, "blender", "comp", bg, mov, out, "--keep-audio"], { encoding: "utf8" });
  assert.equal(comp.status, 0, comp.stderr);
  const info = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "csv=p=0", out], { encoding: "utf8" }).stdout;
  assert.match(info, /video,128,192/);
  assert.match(info, /audio/);
  // the square is white over the blue background, its surroundings stay blue
  const px = spawnSync("ffmpeg", ["-v", "error", "-i", out, "-vf", "select=eq(n\\,4),crop=2:2:64:96", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  assert.ok(px.stdout[0] > 220 && px.stdout[2] > 220, `centre ${[...px.stdout]}`);
  const edge = spawnSync("ffmpeg", ["-v", "error", "-i", out, "-vf", "select=eq(n\\,4),crop=2:2:4:4", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  assert.ok(edge.stdout[2] > edge.stdout[0] + 40, `edge ${[...edge.stdout]}`);
});

test("comp arguments: frames folder input, mixed audio, no audio", () => {
  const frames = join(TMP, "frames");
  const a = compArgs({ background: "bg.mp4", overlay: frames, overlayIsFrames: true, out: "o.mp4", at: 3, width: 1080, height: 1920, audio: "sfx.wav", keepAudio: true });
  assert.deepEqual(a.slice(3, 7), ["-ss", "3", "-i", "bg.mp4"]);
  assert.ok(a.join(" ").includes("[0:a][2:a]amix=inputs=2:normalize=0"));
  assert.ok(a.includes("aac"));
  const b = compArgs({ background: "bg.mp4", overlay: "o.mov", out: "o.mov", width: 10, height: 20 });
  assert.ok(b.includes("-an"));
  assert.ok(b.join(" ").includes("[1:v]scale=10:20[o]"));
});

test("the transparent master keeps its colours in an HD player", () => {
  const dir = mkdtempSync(join(TMP, "colour-"));
  const ff = (args, opts = {}) => spawnSync("ffmpeg", ["-v", "error", "-y", ...args], opts);
  assert.equal(ff(["-f", "lavfi", "-i", "color=c=0xE01020:s=64x64,format=rgba", "-frames:v", "1", join(dir, "f_0001.png")]).status, 0);
  const mov = join(dir, "red.mov");
  assert.equal(spawnSync("ffmpeg", encodeArgs({ frames: dir, out: mov })).status, 0);
  const tags = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=color_space,color_transfer,color_primaries", "-of", "csv=p=0", mov], { encoding: "utf8" });
  assert.equal(tags.stdout.trim(), "bt709,bt709,bt709");
  const px = ff(["-i", mov, "-vf", "scale=in_color_matrix=bt709,format=rgb24", "-frames:v", "1", "-f", "rawvideo", "-"]).stdout;
  [0xe0, 0x10, 0x20].forEach((want, i) => assert.ok(Math.abs(px[i] - want) <= 2, `channel ${i}: ${px[i]} instead of ${want}`));
});

test("a premultiplied master is darkened by its alpha once and composites like the straight one", () => {
  const dir = mkdtempSync(join(TMP, "premul-"));
  const ff = (args) => spawnSync("ffmpeg", ["-v", "error", "-y", ...args]);
  assert.equal(ff(["-f", "lavfi", "-i", "color=c=0xC08040:s=64x64,format=rgba,colorchannelmixer=aa=0.5", "-frames:v", "1", join(dir, "f_0001.png")]).status, 0);
  const bg = join(dir, "bg.mp4");
  assert.equal(ff(["-f", "lavfi", "-i", "color=c=black:s=64x64:r=30:d=0.2", "-c:v", "libx264", "-pix_fmt", "yuv420p", bg]).status, 0);
  const pixel = (file) => [...ff(["-i", file, "-vf", "scale=in_color_matrix=bt709,format=rgb24", "-frames:v", "1", "-f", "rawvideo", "-"]).stdout.subarray(0, 3)];
  const seen = [false, true].map((premultiplied) => {
    const mov = join(dir, `${premultiplied}.mov`), comp = join(dir, `${premultiplied}.mp4`);
    const enc = spawnSync("ffmpeg", encodeArgs({ frames: dir, out: mov, premultiplied }), { encoding: "utf8" });
    assert.equal(enc.status, 0, enc.stderr);
    const over = spawnSync("ffmpeg", compArgs({ background: bg, overlay: mov, out: comp, width: 64, height: 64, premultiplied }), { encoding: "utf8" });
    assert.equal(over.status, 0, over.stderr);
    return { mov: pixel(mov), comp: pixel(comp) };
  });
  [0xc0, 0x80, 0x40].forEach((c, i) => {
    assert.ok(Math.abs(seen[0].mov[i] - c) <= 3, `straight ${seen[0].mov}`);
    assert.ok(Math.abs(seen[1].mov[i] - c / 2) <= 3, `premultiplied ${seen[1].mov}`);
    assert.ok(Math.abs(seen[0].comp[i] - seen[1].comp[i]) <= 3, `composites differ: ${seen[0].comp} / ${seen[1].comp}`);
  });
});

test("flicker.py names the one frame that lost its texture, not the ones that move", (t) => {
  const [cmd, ...pre] = python();
  if (spawnSync(cmd, [...pre, "-c", "import cv2, numpy"]).status !== 0) return t.skip("no OpenCV in the CLIdeo venv");
  const dir = mkdtempSync(join(TMP, "flicker-"));
  const film = (name, broken) => {
    // a patterned part slides across a transparent frame; in the broken film frame 13 shows it plain
    const pattern = `if(${broken ? "eq(N,12)" : "0"},90,if(mod(floor((X-N*6)/9)+floor(Y/9),2),200,40))`;
    const file = join(dir, name);
    const made = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=270x480:r=30:d=0.8,format=rgba", "-vf", `geq=r='${pattern}':g='${pattern}':b='${pattern}':a='255*between(X-N*6,20,110)*between(Y,150,330)'`, "-c:v", "qtrle", file], { encoding: "utf8" });
    assert.equal(made.status, 0, made.stderr);
    return spawnSync(cmd, [...pre, join(ROOT, "skills/clideo/examples/blender-broll/flicker.py"), file], { encoding: "utf8" });
  };
  const good = film("good.mov", false), bad = film("bad.mov", true);
  assert.equal(good.status, 0, good.stdout + good.stderr);
  assert.match(good.stdout, /SUSPECT none/);
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /SUSPECT \[13\]/);
});

test("studies leave the user's Blender profile alone", () => {
  // In 5.2 read_factory_settings turns extensions off and deletes their Python packages
  const own = ["stylized", "scripts", "examples", "templates"].map((d) => join(ROOT, "skills/clideo", d));
  const files = own.flatMap((d) => readdirSync(d, { recursive: true }).filter((f) => f.endsWith(".py")).map((f) => join(d, f)));
  assert.ok(files.length > 10);
  for (const file of files) assert.doesNotMatch(readFileSync(file, "utf8"), /wm\.read_factory_settings\(/, file);
  assert.match(cleanProfile().BLENDER_USER_RESOURCES, /clideo.blender-profile$/);
});
