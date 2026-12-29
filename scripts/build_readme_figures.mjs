#!/usr/bin/env node
/**
 * Rebuild the README's small gallery pictures and its explained figures from material already in this repository:
 *   node scripts/build_readme_figures.mjs [tiles|follow-face|safe-zones|sound|music|log ...] [--out DIR] [--chrome PATH]
 *
 * tiles        crops of the guides' pictures and videos, all 16:9 (the PC is square)
 * follow-face  an original drawn take, reframed by `clideo reframe`
 * safe-zones   the areas of lib/safeZones.ts around the same drawn presenter
 * sound        measurements of the PC film, before and after `clideo finalize`
 * music        the example score played, drawn from its own notes: a picture and a video with sound
 * log          renders encoded as S-Log3, converted by `clideo lut apply` (needs your own LUT catalogue with
 *              the looks Neutro, Venice and ArriBlue for sony-slog3)
 * Needs FFmpeg, `clideo setup` and the font Inter. Blender is not used.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ENGINE, python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const IMAGES = join(ROOT, "docs/images");
const VIDEOS = join(ROOT, "docs/videos");
const PAGES = join(ROOT, "scripts/showcase/figures");
const argv = process.argv.slice(2);
const option = (name) => { const at = argv.indexOf(name); return at < 0 ? undefined : argv.splice(at, 2)[1]; };
const OUT = resolve(option("--out") ?? IMAGES);
const CHROME = option("--chrome") ?? process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const work = mkdtempSync(join(tmpdir(), "clideo-figures-"));
mkdirSync(join(OUT, "tiles"), { recursive: true });

const run = (cmd, args, options = {}) => execFileSync(cmd, args, { cwd: ROOT, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "inherit"], ...options });
const ffmpeg = (...args) => run("ffmpeg", ["-v", "error", "-y", "-threads", "4", ...args]);
const clideo = (...args) => run(process.execPath, ["bin/clideo.mjs", ...args]);
const image = (name) => ["-i", join(IMAGES, name)];
const video = (name, from, seconds) => [...(from == null ? [] : ["-ss", String(from), "-t", String(seconds)]), "-i", join(VIDEOS, name)];

function gif(name, inputs, filter, { fps, colors, dither = "none" }) {
  const file = join(OUT, "tiles", `${name}.gif`);
  const palette = `fps=${fps},split[a_][b_];[a_]palettegen=max_colors=${colors}:stats_mode=diff[p_];[b_][p_]paletteuse=dither=${dither}:diff_mode=rectangle`;
  ffmpeg(...inputs, "-filter_complex", [filter, palette].filter(Boolean).join(","), "-loop", "0", file);
  console.log(`${file} ${statSync(file).size}`);
}

/** Draw a page. With frames, window.draw(i) makes each one. */
async function shoot(page, out, width, height, frames) {
  const { default: puppeteer } = await import(pathToFileURL(createRequire(join(ENGINE, "package.json")).resolve("puppeteer-core")));
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "shell", args: ["--allow-file-access-from-files"] });
  try {
    const tab = await browser.newPage();
    await tab.setViewport({ width, height });
    await tab.goto(pathToFileURL(join(work, page)).href);
    await tab.evaluate(() => Promise.all([document.fonts.ready, window.ready]));
    if (frames) mkdirSync(out, { recursive: true });
    for (let i = 0; i < (frames ?? 1); i++) {
      if (frames) await tab.evaluate((n) => window.draw(n), i);
      await tab.screenshot({ omitBackground: true, path: frames ? join(out, `${String(i).padStart(4, "0")}.png`) : out });
    }
  } finally {
    await browser.close();
  }
}
const page = (...names) => names.forEach((n) => copyFileSync(join(PAGES, n), join(work, n)));
const jpg = (from, name) => { ffmpeg("-i", from, "-q:v", "2", join(OUT, name)); console.log(join(OUT, name)); };

const jobs = {
  async tiles() {
    const film = "blender-broll-with-sound.mp4";
    const strip = (i) => `[${i}]crop=720:1200:0:40,scale=131:220[s${i}]`;
    const part = (i, a, b) => `[c${i}]trim=${a}:${b},setpts=PTS-STARTPTS[t${i}]`;
    const cell = (i) => `[e${i}]crop=320:180:${(i % 4) * 320}:${Math.floor(i / 4) * 180}[f${i}]`;
    const eight = [...Array(8).keys()];
    gif("captions", ["-ss", "1.5", ...image("caption-hooks.gif"), "-t", "1.5", ...image("caption-hooks.gif")], "[0]pad=480:270:0:10:black[a];[1]pad=480:270:0:10:black[b];[a][b]concat=n=2", { fps: 12, colors: 128 });
    gif("page-3d", video("screen3d-with-sound.mp4"), "crop=720:405:0:90,scale=400:-2:flags=lanczos", { fps: 10, colors: 48 });
    gif("drawn-panels", image("animation-styles-reel.gif"), "crop=540:304:0:14,scale=400:225:flags=lanczos", { fps: 8, colors: 96, dither: "bayer:bayer_scale=5" });
    gif("golden-hour", [...video("golden-hour-anime.mp4", 5.2, 5.5), ...video("golden-hour-anime.mp4", 9, 5.5), ...video("golden-hour-anime-agendados.mp4", 22, 5.5)], `${[0, 1, 2].map(strip).join(";")};[s0][s1][s2]hstack=3,pad=400:225:3:2:0xf6e3bf,hqdn3d=3:3:5:5`, { fps: 8, colors: 96 });
    gif("morph-ui", image("morph-ui.gif"), "scale=400:200:flags=lanczos,pad=400:225:0:12,fillborders=0:0:12:13:smear", { fps: 12, colors: 96 });
    gif("noir-cut", ["-ss", "5.2", ...image("noir-cut.gif"), "-t", "5.2", ...image("noir-cut.gif")], "[0][1]concat=n=2,hqdn3d=8:6:10:10,scale=400:-2:flags=lanczos", { fps: 10, colors: 16 });
    gif("eight-looks", image("animation-styles.gif"), "[0]split=2[p][q];[p]crop=720:202:0:52[r1];[q]crop=720:202:0:372[r2];[r1][r2]vstack,scale=400:225:flags=lanczos", { fps: 8, colors: 96 });
    gif("pc-broll", video(film), `[0]crop=720:720:0:350,split=3[c0][c1][c2];${part(0, 1.5, 4.4)};${part(1, 12.2, 14.6)};${part(2, 17, 21)};[t0][t1][t2]concat=n=3,scale=360:360:flags=lanczos,hqdn3d=4:3:6:6`, { fps: 8, colors: 128 });
    gif("product-ad", image("create-walkthrough.gif"), "crop=420:236:0:60,scale=400:225:flags=lanczos,hqdn3d=3:3:5:5", { fps: 6, colors: 48 });
    writeFileSync(join(work, "label.html"), "<style>body{margin:0;height:180px;display:grid;place-items:center;text-align:center;font:700 30px/38px Inter;color:#c9d1ff}</style><body>transparent<br>passes");
    await shoot("label.html", join(work, "label.png"), 320, 180);
    gif("effects", [...video("studio-vfx.mp4"), "-i", join(work, "label.png")], `[0]setpts=PTS*2,format=rgb24,split=9${eight.map((i) => `[e${i}]`).join("")}[m];${eight.map(cell).join(";")};[m]crop=320:180:0:0,crop=8:8:4:4,scale=320:180[flat];[flat][1]overlay=format=auto[mid];[f0][f1][f2]hstack=3[r1];[f3][mid][f4]hstack=3[r2];[f5][f6][f7]hstack=3[r3];[r1][r2][r3]vstack=3,scale=480:270:flags=lanczos`, { fps: 12, colors: 96 });
    const ink = [["iso", 150], ["energy", 95], ["dark", 150]];
    gif("spot-ink", ink.flatMap(([n]) => ["-loop", "1", "-framerate", "8", "-t", "2.25", ...image(`spot-ink-${n}.jpg`)]), `${ink.map(([, y], i) => `[${i}]crop=900:506:0:${y},scale=480:270:flags=lanczos,setsar=1[i${i}]`).join(";")};[i0][i1]xfade=duration=0.5:offset=1.75[x];[x][i2]xfade=duration=0.5:offset=3.5`, { fps: 8, colors: 128 });
    ffmpeg(...image("broll-layouts.png"), "-vf", "crop=1112:625:16:16,scale=800:450:flags=lanczos", "-q:v", "3", join(OUT, "tiles/split-screen.jpg"));
    ffmpeg(...image("create-formats.png"), "-vf", "pad=1716:966:0:108,fillborders=0:1:108:108:smear,scale=800:450:flags=lanczos", "-q:v", "3", join(OUT, "tiles/every-format.jpg"));
  },
  async "follow-face"() {
    page("presenter.js", "face-take.html", "follow-face.html");
    await shoot("face-take.html", join(work, "take"), 1280, 720, 192);
    ffmpeg("-framerate", "24", "-i", join(work, "take/%04d.png"), "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", join(work, "take.mp4"));
    console.log(String(clideo("reframe", join(work, "take.mp4"), "--path-only", "--path", join(work, "path.json"))).trim());
    await shoot("follow-face.html", join(work, "tile"), 640, 360, 96);
    gif("follow-face", ["-framerate", "12", "-i", join(work, "tile/%04d.png")], "scale=480:270:flags=lanczos", { fps: 12, colors: 48 });
  },
  async "safe-zones"() {
    page("presenter.js", "safe-zones.html");
    await shoot("safe-zones.html", join(OUT, "safe-zones.png"), 1600, 776);
  },
  async sound() {
    const film = join(VIDEOS, "blender-broll-with-sound.mp4");
    const mix = join(work, "mix.mp4"); // the film before it was mastered, from this repository's history
    writeFileSync(mix, run("git", ["show", "7f0e438:docs/videos/blender-broll-with-sound.mp4"]));
    page("sound.html");
    const [bin, ...flags] = python();
    run(bin, [...flags, join(PAGES, "sound.py"), mix, film, work]);
    for (const t of ["0.74", "4.50", "7.70", "14.14", "15.70", "16.01", "17.40"]) ffmpeg("-ss", t, "-i", film, "-frames:v", "1", join(work, `f_${t}.png`));
    await shoot("sound.html", join(work, "sound.png"), 1600, 1000);
    jpg(join(work, "sound.png"), "sound-on-frames.jpg");
  },
  async music() {
    const piece = join(work, "piece");
    clideo("score", "render", "skills/clideo/examples/score/score.json", piece);
    for (const name of ["notes.json", "report.json"]) copyFileSync(join(piece, name), join(work, name));
    page("music.html");
    const { seconds, hits } = JSON.parse(readFileSync(join(piece, "report.json")));
    const frames = join(work, "music");
    await shoot("music.html", frames, 1280, 720, Math.round(seconds * 30));
    ffmpeg("-framerate", "30", "-i", join(frames, "%04d.png"), "-i", join(piece, "master.wav"), "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "22", "-preset", "slow", "-tune", "animation", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-t", String(seconds), "-movflags", "+faststart", join(VIDEOS, "original-score.mp4"));
    jpg(join(frames, `${String(Math.round((hits[0].second + 1.6) * 30)).padStart(4, "0")}.png`), "original-score.jpg");
  },
  async log() {
    page("log.html");
    const [bin, ...flags] = python();
    const pairs = join(ROOT, "docs/assets");
    ffmpeg("-i", join(pairs, "painterly-before-after.png"), "-vf", "crop=640:640:646:0", join(work, "owl.png"));
    ffmpeg("-i", join(pairs, "painterly-normal-before-after.png"), "-vf", "crop=640:640:646:0", join(work, "jug.png"));
    ffmpeg("-ss", "21", "-i", join(VIDEOS, "blender-broll-with-sound.mp4"), "-frames:v", "1", "-vf", "crop=720:720:0:400", join(work, "pc.png"));
    ffmpeg("-ss", "1.2", "-i", join(VIDEOS, "orrery.mp4"), "-frames:v", "1", join(work, "orrery.png"));
    for (const [scene, looks] of [["owl", ["Neutro"]], ["jug", ["Neutro"]], ["pc", ["Neutro"]], ["orrery", ["Neutro", "Venice", "ArriBlue"]]]) {
      const at = (suffix) => join(work, `${scene}-${suffix}`);
      run(bin, [...flags, join(PAGES, "slog3.py"), join(work, `${scene}.png`), at("log.png")]);
      ffmpeg("-loop", "1", "-framerate", "24", "-i", at("log.png"), "-frames:v", "6", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv422p10le", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "prores_ks", "-profile:v", "3", at("log.mov"));
      for (const look of looks) {
        clideo("lut", "apply", at("log.mov"), at(`${look}.mov`), "--look", look, "--log", "sony-slog3", "--prores");
        ffmpeg("-i", at(`${look}.mov`), "-frames:v", "1", at(`${look}.png`));
      }
    }
    await shoot("log.html", join(work, "log-figure.png"), 1600, 884);
    jpg(join(work, "log-figure.png"), "log-to-colour.jpg");
  },
};

const names = argv.length ? argv : Object.keys(jobs);
for (const name of names) if (!jobs[name]) throw new Error(`unknown figure ${name}; known: ${Object.keys(jobs).join(", ")}`);
if (!existsSync(CHROME) && names.length) throw new Error(`no browser at ${CHROME}: pass --chrome PATH`);
try {
  for (const name of names) await jobs[name]();
} finally {
  rmSync(work, { recursive: true, force: true });
}
