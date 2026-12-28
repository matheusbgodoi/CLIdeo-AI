#!/usr/bin/env node
/**
 * Rebuild the README gallery from original synthetic scenes: node scripts/build_readme_showcase.mjs [all|NAME,...] [--work DIR]
 *
 * Needs Blender 5.2, FFmpeg, `clideo setup` and `clideo style setup-three`. Writes docs/assets/ and one line per
 * asset in docs/assets/showcase.json (bytes, size, render seconds, commands). With --work, finished renders are reused.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanProfile, findBlender } from "../skills/clideo/scripts/blender.mjs";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs/assets");
const SKILL = join(ROOT, "skills/clideo");
const HERE = join(ROOT, "scripts/showcase");
const LIMIT = 4 << 20; // one GIF
const argv = process.argv.slice(2);
const at = argv.indexOf("--work");
const kept = at >= 0 && resolve(argv.splice(at, 2)[1]);
const work = kept || mkdtempSync(join(tmpdir(), "clideo-showcase-"));
mkdirSync(work, { recursive: true });
mkdirSync(OUT, { recursive: true });
const inWork = (...p) => join(work, ...p);

function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, ...options });
  if (r.error) throw r.error;
  if (r.status && !options.allow) throw new Error(`${cmd} ${args.slice(0, 4).join(" ")}\n${(r.stderr + r.stdout).slice(-2000)}`);
  return r.stdout;
}
const ffmpeg = (...args) => run("ffmpeg", ["-v", "error", "-y", ...args]);
const clideo = (...args) => run(process.execPath, ["bin/clideo.mjs", ...args]);
const board = (...args) => {
  const [bin, ...flags] = python();
  return run(bin, [...flags, join(HERE, "boards.py"), ...args]);
};
const blender = (scene, script, ...args) =>
  run(findBlender(), ["-b", "--factory-startup", ...(scene ? [scene] : []), "-t", "4", "--python-exit-code", "1", "-P", script, "--", ...args], { env: cleanProfile() });

let commands, seconds;
/** Run `clideo style ...` once per folder. A folder counts as done only with its report. */
function style(name, mode, ...rest) {
  const dir = inWork(name);
  commands.push(["clideo style", ...mode, name, ...rest].join(" "));
  if (!existsSync(join(dir, "report.json"))) {
    rmSync(dir, { recursive: true, force: true });
    clideo("style", ...mode, dir, ...rest);
  }
  seconds += JSON.parse(readFileSync(join(dir, "report.json"))).seconds;
  return dir;
}
const every = (first, last, step) => Array.from({ length: Math.floor((last - first) / step) + 1 }, (_, i) => first + i * step).join(",");
const still = (dir, n) => join(dir, `f_${String(n).padStart(4, "0")}.png`);

/** Two-pass GIF. Steps the width down until it fits the limit. */
function gif(name, input, { fps = 12, width = 640, filter = "", loop = "" } = {}) {
  const file = join(OUT, `${name}.gif`);
  const palette = inWork(`${name}-palette.png`);
  for (const w of [width, 560, 480, 420, 360].filter((x) => x <= width)) {
    const chain = [filter, `fps=${fps}`, `scale=${w}:-2:flags=lanczos`].filter(Boolean).join(",");
    const ends = loop === "boomerang" ? `${chain},split[a][b];[b]reverse,trim=start_frame=1,setpts=PTS-STARTPTS[r];[a][r]concat=n=2` : chain;
    ffmpeg(...input, "-filter_complex", `${ends},palettegen=max_colors=192:stats_mode=diff`, "-update", "1", "-frames:v", "1", palette);
    ffmpeg(...input, "-i", palette, "-filter_complex", `[0:v]${ends}[v];[v][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, "-loop", "0", file);
    if (statSync(file).size <= LIMIT) return file;
  }
  throw new Error(`${name}.gif is over ${LIMIT} bytes`);
}
const sequence = (dir, rate) => ["-framerate", String(rate), "-pattern_type", "glob", "-i", join(dir, "[fg]_*.png")];
const png = (name, make) => (make(join(OUT, `${name}.png`)), join(OUT, `${name}.png`));

/** The study's own transparent frames over a flat colour. */
const landscape = () => {
  if (!existsSync(inWork("hills/layers.json"))) {
    rmSync(inWork("hills"), { recursive: true, force: true });
    clideo("style", "layers", inWork("hills"));
  }
  commands.push("clideo style layers hills");
  return inWork("hills/layers.json");
};

const pieces = {
  cinema() {
    const dir = inWork("orrery");
    commands.push("blender -b --factory-startup -P skills/clideo/examples/studio/orrery.py -- orrery", "clideo studio audit orrery/study.blend checks.json");
    const then = performance.now();
    if (!existsSync(join(dir, "study_0048.png"))) {
      rmSync(dir, { recursive: true, force: true });
      blender(null, join(SKILL, "examples/studio/orrery.py"), dir);
      run(findBlender(), ["-b", "--factory-startup", join(dir, "study.blend"), "-a"], { env: cleanProfile() });
    }
    seconds += (performance.now() - then) / 1000;
    if (!existsSync(join(dir, "normal.png"))) blender(join(dir, "study.blend"), join(HERE, "passes.py"), "24", dir);
    blender(join(dir, "study.blend"), join(HERE, "faults.py"), join(dir, "faults.blend"));
    const checks = join(SKILL, "examples/studio/checks.json");
    for (const name of ["study", "faults"])
      writeFileSync(join(dir, `${name}.json`), run(process.execPath, ["bin/clideo.mjs", "studio", "audit", join(dir, `${name}.blend`), checks], { allow: true }));
    return [
      gif("cinema", ["-framerate", "24", "-start_number", "1", "-i", join(dir, "study_%04d.png")], { loop: "boomerang" }),
      png("cinema-qa", (f) => board("cinema", f, dir, join(dir, "study.json"), join(dir, "faults.json"))),
    ];
  },
  painterly() {
    const paint = style("owl", ["painterly"], every(1, 47, 2));
    const smooth = style("owl-smooth", ["painterly"], "1", "smooth");
    return [gif("painterly", sequence(paint, 12)), png("painterly-before-after", (f) => board("pair", f, `smooth PBR=${still(smooth, 1)}`, `Painterly_Cycles + broken outline=${still(paint, 1)}`))];
  },
  "painterly-normal"() {
    const paint = style("ewer", ["brush-normal"], every(1, 47, 2));
    const smooth = style("ewer-smooth", ["brush-normal"], "1", "smooth");
    const glaze = style("ewer-ceramic", ["brush-normal"], "1", "ceramic");
    return [gif("painterly-normal", sequence(paint, 12)), png("painterly-normal-before-after", (f) => board("pair", f, `smooth metal=${still(smooth, 1)}`, `painted normals=${still(paint, 1)}`, `on ceramic=${still(glaze, 1)}`))];
  },
  "painterly-voronoi"() {
    const paint = style("island", ["voronoi"], every(1, 47, 2));
    const plain = style("island-plain", ["voronoi"], "1", "plain");
    return [gif("painterly-voronoi", sequence(paint, 12)), png("painterly-voronoi-before-after", (f) => board("pair", f, `plain EEVEE=${still(plain, 1)}`, `Blurry_Manhattan_Voronoi + line boil=${still(paint, 1)}`))];
  },
  character() {
    const turn = style("bust", ["character"], every(3, 49, 2));
    const faces = style("bust-stills", ["character"], "1,2");
    const clay = style("bust-clay", ["character"], "1", "clay");
    return [gif("character", sequence(turn, 12)), png("character-stages", (f) => board("pair", f, `sculpt=${still(clay, 1)}`, `skin, 4-part eyes, groom=${still(faces, 1)}`, `wide, rim light off the backdrop=${still(faces, 2)}`))];
  },
  organic() {
    return [gif("organic", sequence(style("egg", ["organic"], "all"), 24), { fps: 16 })];
  },
  pastel() {
    return [gif("pastel", sequence(style("carton", ["pastel"], "all"), 24), { loop: "boomerang" })];
  },
  vfx() {
    const bake = inWork("jets");
    if (!existsSync(join(bake, "report.json"))) {
      rmSync(bake, { recursive: true, force: true });
      clideo("style", "bake", bake);
    }
    commands.push("clideo style bake jets");
    const dirs = ["comic", "fire", "explosion", "slash", "impact", "smoke", "waterfall", "liquid"].map((e) =>
      style(e, ["vfx", e], "all", ...(e === "liquid" ? [join(bake, "liquid.abc")] : [])),
    );
    commands = commands.map((c) => c.replaceAll(work + "/", ""));
    rmSync(inWork("vfx-board"), { recursive: true, force: true });
    board("grid", inWork("vfx-board"), "4", ...dirs);
    return [gif("vfx", sequence(inWork("vfx-board"), 12), { width: 720 })];
  },
  smear() {
    return [gif("smear", sequence(style("bounce", ["curves"], "all"), 24), { fps: 12, width: 480 })];
  },
  anime() {
    const dir = style("tram", ["anime", landscape()], "all", "hero");
    commands = commands.map((c) => c.replaceAll(work + "/", ""));
    return [gif("anime", sequence(dir, 24), { loop: "boomerang" })];
  },
  three() {
    const dir = style("web", ["three", landscape()]);
    commands = commands.map((c) => c.replaceAll(work + "/", ""));
    return [gif("three", sequence(dir, 24), { loop: "boomerang" })];
  },
  motion() {
    const file = inWork("title.mp4");
    commands.push("clideo hyperframes render skills/clideo/templates/motion --fps 24 --format webm -o title.webm");
    const then = performance.now();
    // HyperFrames keeps its state inside the project, so render a copy
    if (!existsSync(inWork("title.webm"))) {
      cpSync(join(SKILL, "templates/motion"), inWork("title"), { recursive: true });
      clideo("hyperframes", "render", inWork("title"), "--fps", "24", "--format", "webm", "-o", inWork("title.webm"));
    }
    seconds += (performance.now() - then) / 1000;
    ffmpeg("-f", "lavfi", "-i", "color=0x1d2547:s=1920x1080:r=24", "-c:v", "libvpx-vp9", "-i", inWork("title.webm"), "-filter_complex", "[0][1]overlay=shortest=1,format=yuv420p", file);
    return [gif("motion", ["-i", file])];
  },
  captions() {
    const plan = JSON.parse(readFileSync(join(SKILL, "examples/caption-gallery/hooks.json")));
    ffmpeg("-f", "lavfi", "-i", "gradients=s=1080x1920:c0=0x23305c:c1=0x2f8f92:x0=0:y0=0:x1=1080:y1=1920:speed=0.01:r=30:d=5", "-pix_fmt", "yuv420p", inWork("backdrop.mp4"));
    commands.push("clideo render CaptionTrackVideo plan.json out.mp4 --scale 0.5", 'the same plan with "showSafeZones": true');
    const then = performance.now();
    const files = [false, true].map((showSafeZones) => {
      const name = showSafeZones ? "zones" : "clean";
      const file = inWork(`${name}.mp4`);
      if (existsSync(file)) return file;
      const first = plan.blocks.slice(0, 2);
      writeFileSync(inWork(`${name}.json`), JSON.stringify({ ...plan, blocks: first, videoSrc: inWork("backdrop.mp4"), durationInSeconds: 4.4, fps: 30, showSafeZones }));
      clideo("render", "CaptionTrackVideo", inWork(`${name}.json`), file, "--scale", "0.5", "--muted");
      return file;
    });
    seconds += (performance.now() - then) / 1000;
    const wide = inWork("captions.mp4");
    ffmpeg("-i", files[0], "-i", files[1], "-filter_complex", "[0:v]pad=iw+12:ih:0:0:0x0f1424[a];[a][1:v]hstack", "-crf", "12", wide);
    return [gif("captions", ["-i", wide], { width: 560 })];
  },
};

const wanted = !argv[0] || argv[0] === "all" ? Object.keys(pieces) : argv[0].split(",");
for (const name of wanted) if (!pieces[name]) throw new Error(`Choose from ${Object.keys(pieces).join(", ")}`);
const manifest = join(OUT, "showcase.json");
try {
  for (const name of wanted) {
    [commands, seconds] = [[], 0];
    const files = pieces[name]();
    const entry = {
      seconds: Math.round(seconds * 10) / 10,
      commands,
      files: Object.fromEntries(
        files.map((f) => {
          const [width, height] = run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", f]).trim().split(",").map(Number);
          return [f.slice(OUT.length + 1), { width, height, bytes: statSync(f).size }];
        }),
      ),
    };
    // Read late and replace in one step, so two runs with different names can work side by side
    const all = existsSync(manifest) ? JSON.parse(readFileSync(manifest)) : {};
    all[name] = entry;
    const sorted = Object.fromEntries(Object.keys(pieces).filter((k) => all[k]).map((k) => [k, all[k]]));
    writeFileSync(`${manifest}.${process.pid}`, JSON.stringify(sorted, null, 1) + "\n");
    renameSync(`${manifest}.${process.pid}`, manifest);
    console.log(name, JSON.stringify(entry.files), `${entry.seconds}s`);
  }
} finally {
  if (!kept) rmSync(work, { recursive: true, force: true });
  else console.log("kept", work, readdirSync(work).length, "items");
}
