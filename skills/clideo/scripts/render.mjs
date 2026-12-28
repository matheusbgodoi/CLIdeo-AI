/**
 * clideo render COMPOSITION PLAN.json OUT [flags]
 *
 * Renders a React composition of the engine workspace with HyperFrames (Chrome Headless Shell + FFmpeg, local).
 * OUT decides the format: .mp4, .webm (alpha), .mov (ProRes 4444, alpha), .png (one frame), or a folder (PNG sequence).
 *
 *   --entry FILE        entry that calls registerRoot (default src/clideo/index.ts in the workspace)
 *   --frame N           still frame for a .png
 *   --frames A-B        inclusive composition frames
 *   --scale K           smaller or larger picture, e.g. 0.4 for a draft
 *   --muted             leave the soundtrack out
 *   --crf N · --workers N (alias --concurrency)
 *
 * 1. esbuild bundles the entry; "remotion" resolves to CLIdeo's own frame API (engine compat/remotion.tsx).
 * 2. A discovery pass seeks every frame without capturing, and records which media each frame shows and plays.
 * 3. FFmpeg extracts exactly the source pictures needed. HyperFrames captures. The audible media is mixed at the end.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { ENGINE } from "./paths.mjs";
import { hyperframes } from "./hyperframes.mjs";

const usage = "usage: clideo render COMPOSITION PLAN OUT [--entry FILE] [--frame N | --frames A-B] [--scale K] [--muted] [--crf N] [--workers N]";

export function parse(argv) {
  const [composition, plan, out, ...flags] = argv;
  if (!composition || !plan || !out) throw new Error(usage);
  const o = { composition, plan: resolve(plan), out: resolve(out), scale: 1, muted: false };
  const words = flags.flatMap((f) => (/^--[a-z-]+=/.test(f) ? [f.slice(0, f.indexOf("=")), f.slice(f.indexOf("=") + 1)] : [f]));
  const number = (name, v, ok) => {
    if (v === undefined || v === "" || !Number.isFinite(+v) || !ok(+v)) throw new Error(`Bad value for ${name}: ${v}`);
    return +v;
  };
  const whole = (n) => Number.isInteger(n) && n >= 0;
  while (words.length) {
    const f = words.shift();
    if (f === "--muted") o.muted = true;
    else if (f === "--entry") o.entry = words.shift();
    else if (f === "--frame") o.first = o.last = number(f, words.shift(), whole);
    else if (f === "--frames") {
      const [a, b] = (words.shift() ?? "").split("-");
      o.first = number(f, a, whole);
      o.last = number(f, b, (n) => whole(n) && n >= o.first);
    } else if (f === "--scale") o.scale = number(f, words.shift(), (n) => n > 0 && n <= 4);
    else if (f === "--crf") o.crf = number(f, words.shift(), (n) => whole(n) && n <= 51);
    else if (f === "--workers" || f === "--concurrency") o.workers = number(f, words.shift(), (n) => whole(n) && n > 0);
    else throw new Error(`Unknown flag ${f}\n${usage}`);
  }
  const ext = extname(o.out).toLowerCase();
  o.format = { ".mp4": "mp4", ".webm": "webm", ".mov": "mov", ".png": "still", "": "png-sequence" }[ext];
  if (!o.format) throw new Error(`Cannot write ${ext}: use .mp4, .webm, .mov, .png or a folder`);
  if (o.format === "still" && o.first === undefined) o.first = o.last = 0;
  if (o.format === "still" && o.first !== o.last) throw new Error("A .png holds one frame: use --frame N");
  return o;
}

const media = (bin, args) => {
  const r = spawnSync(bin, args, { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.error || r.status !== 0) throw r.error || new Error(`${bin}: ${r.stderr.slice(-1200)}`);
  return r.stdout;
};

/** A media path as the page or props name it, on disk. */
const onDisk = (src) => {
  if (src.startsWith("file://")) return decodeURI(src.slice(7));
  if (src.startsWith("public/")) return join(ENGINE, decodeURIComponent(src));
  throw new Error(`Media must be a local file: ${src}`);
};

// HyperFrames waits 45 s for a registered timeline before it falls back to the declared duration, hence the stub: the
// picture itself comes from "hf-seek" (engine compat/remotion.tsx).
// The style attribute stops HyperFrames from adding text-rendering:geometricPrecision, which thins the approved captions.
const page = (config, seconds, scale) => `<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><title>${basename(config.id)}</title>
<style data-hyperframes-text-rendering>html,body{margin:0;background:transparent}#root{position:relative;overflow:hidden;width:${config.w}px;height:${config.h}px}
#app{position:absolute;left:0;top:0;width:${config.width}px;height:${config.height}px;${scale === 1 ? "" : `transform:scale(${scale});transform-origin:0 0`}}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-width="${config.w}" data-height="${config.h}" data-duration="${seconds}"><div id="app" class="clip" data-start="0" data-duration="${seconds}" data-track-index="0" data-layout-allow-overflow></div></div>
<script>window.__hf=window.__hf||{};{let t=0;window.__timelines={main:{duration:()=>${seconds},time:()=>t,seek(v){t=v},pause(){},play(){}}}}</script>
<script src="job.js"></script><script src="bundle.js"></script></body></html>`;

function serve(root) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
  const files = new Map(); // path in the page -> file on disk, for every asset the frames asked for
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = path.startsWith("/files/") ? path.slice(6) : path.startsWith("/public/") ? join(ENGINE, path) : join(root, path);
    try {
      const body = readFileSync(file);
      if (/^\/(files|public)\//.test(path)) files.set(path, file);
      res.writeHead(200, { "content-type": types[extname(file).toLowerCase()] ?? "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}`, files, close: () => server.close() })));
}

async function discover(root, load, range) {
  const ask = (what) => hyperframes(["browser", what], { stdio: "pipe", encoding: "utf8" });
  const where = ask("ensure").status === 0 ? ask("path") : { stdout: "", stderr: "hyperframes browser ensure failed" };
  const executablePath = where.stdout.trim().split("\n").pop();
  if (!executablePath || !existsSync(executablePath)) throw new Error(`No render browser: ${where.stderr.slice(-600)}`);
  const host = await serve(root);
  const browser = await load("puppeteer-core").launch({ executablePath, headless: "shell" });
  try {
    const tab = await browser.newPage();
    const errors = [];
    tab.on("pageerror", (e) => errors.push(e.message ?? String(e)));
    tab.on("requestfailed", (r) => errors.push(`${r.url()} ${r.failure()?.errorText}`));
    await tab.goto(`${host.url}/index.html`, { waitUntil: "load" });
    const result = await tab.evaluate(async ({ first, last }) => {
      try {
        const { show, ...config } = await window.CLIDEO_READY;
        const a = first ?? 0;
        const b = Math.min(last ?? config.durationInFrames - 1, config.durationInFrames - 1);
        const frames = [];
        for (let f = a; f <= b; f++) for (const m of await show(f)) frames.push(m);
        return { config, first: a, last: b, frames };
      } catch (e) {
        return { error: e.message };
      }
    }, range);
    if (result.error || errors.length) throw new Error([result.error, ...new Set(errors)].filter(Boolean).slice(0, 5).join("\n"));
    if (result.last < result.first) throw new Error(`Frame ${result.first} is outside 0..${result.config.durationInFrames - 1}`);
    return { ...result, files: [...host.files] };
  } finally {
    await browser.close();
    host.close();
  }
}

function pictures(root, frames, fps) {
  const strips = {};
  for (const m of frames) {
    if (m.kind !== "video") continue;
    const s = (strips[m.src] ??= { first: m.source, last: m.source });
    s.first = Math.min(s.first, m.source);
    s.last = Math.max(s.last, m.source);
  }
  for (const [src, s] of Object.entries(strips)) {
    const file = onDisk(src);
    const info = JSON.parse(media("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,pix_fmt,color_space,height,avg_frame_rate:stream_tags=alpha_mode", "-of", "json", file])).streams[0];
    if (!info) throw new Error(`No picture in ${file}`);
    const alpha = info.tags?.alpha_mode === "1" || /^(yuva|rgba|argb|bgra|abgr|gbrap|ya)/.test(info.pix_fmt ?? "");
    s.dir = `video/${createHash("sha256").update(src).digest("hex").slice(0, 12)}`;
    s.ext = alpha ? "png" : "jpg";
    mkdirSync(join(root, s.dir), { recursive: true });
    // whole frames before the first one needed, so a slot always holds the picture on screen at its time
    const lead = Math.max(0, s.first - Math.ceil(fps));
    const decoder = alpha && ["vp8", "vp9"].includes(info.codec_name) ? ["-c:v", info.codec_name === "vp9" ? "libvpx-vp9" : "libvpx"] : [];
    const matrix = info.color_space && !["unknown", "reserved", "gbr"].includes(info.color_space) ? "" : `in_color_matrix=${info.height >= 720 ? "bt709" : "bt601"}:`;
    const still = alpha ? ["-pix_fmt", "rgba"] : ["-q:v", "1", "-qmin", "1", "-pix_fmt", "yuvj444p"];
    const [num, den] = info.avg_frame_rate.split("/").map(Number);
    const half = num && den ? den / num / 2 : 0; // a slot shows the source picture nearest to its time
    const filter = `setpts=PTS-${half}/TB,fps=${fps}:round=up:start_time=0${alpha ? "" : `,scale=${matrix}out_color_matrix=bt601:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp`}`;
    media("ffmpeg", ["-v", "error", ...decoder, "-ss", String(lead / fps), "-i", file, "-map", "0:v:0", "-frames:v", String(s.last - lead + 1), "-vf", filter, ...still, "-start_number", String(lead), join(root, s.dir, `%06d.${s.ext}`)]);
    const made = readdirSync(join(root, s.dir)).map((f) => parseInt(f, 10));
    if (!made.length) throw new Error(`${file} has no picture at ${(s.first / fps).toFixed(2)} s`);
    s.last = Math.max(...made); // the last picture holds past the end of the source
    s.first = Math.min(...made);
  }
  return strips;
}

/** Runs of frames where one source plays on without a jump at one volume. */
export function runs(frames, first, fps) {
  const open = new Map();
  const done = [];
  for (const m of frames.filter((x) => !x.muted && x.volume > 0)) {
    const key = `${m.src} ${m.source - m.at} ${m.volume}`;
    const r = open.get(key);
    if (r && r.end === m.at) r.end++;
    else {
      const next = { src: m.src, start: m.at, end: m.at + 1, from: m.source, volume: m.volume };
      open.set(key, next);
      done.push(next);
    }
  }
  return done.map((r) => ({ src: r.src, at: (r.start - first) / fps, from: r.from / fps, seconds: (r.end - r.start) / fps, volume: r.volume }));
}

function sound(root, list, seconds, picture, out) {
  const audible = list.filter((r) => media("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", onDisk(r.src)]).trim());
  if (!audible.length) return false;
  if (audible.length > 400) throw new Error("The volume changes on too many frames to mix here: use clideo mix and --muted");
  const inputs = audible.flatMap((r) => ["-i", onDisk(r.src)]);
  const parts = audible.map((r, i) => `[${i + 1}:a:0]atrim=start=${r.from}:duration=${r.seconds},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${r.volume},adelay=${Math.round(r.at * 48000)}S:all=1[a${i}]`);
  const mix = `${audible.map((_, i) => `[a${i}]`).join("")}amix=inputs=${audible.length}:normalize=0,apad,atrim=duration=${seconds}[a]`;
  const codec = { ".mp4": ["-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart"], ".webm": ["-c:a", "libopus", "-b:a", "192k"], ".mov": ["-c:a", "pcm_s16le"] }[extname(out)];
  media("ffmpeg", ["-v", "error", "-y", "-i", picture, ...inputs, "-filter_complex", [...parts, mix].join(";"), "-map", "0:v", "-map", "[a]", "-c:v", "copy", ...codec, out]);
  return true;
}

export async function render(argv) {
  const o = parse(argv);
  const props = JSON.parse(readFileSync(o.plan, "utf8"));
  const compat = join(ENGINE, "src", "compat", "remotion.tsx");
  if (!existsSync(compat)) throw new Error("This workspace predates the HyperFrames renderer: run clideo setup");
  const load = createRequire(join(ENGINE, "package.json"));
  const entry = resolve(ENGINE, o.entry ?? "src/clideo/index.ts");
  if (!existsSync(entry)) throw new Error(`No entry ${entry}`);
  const root = mkdtempSync(join(tmpdir(), "clideo-render-"));
  const started = Date.now();
  try {
    await load("esbuild").build({
      stdin: { contents: `import ${JSON.stringify(entry)};\nimport { mount } from "remotion";\nconst ready = mount(document.getElementById("app"));\nready.catch(() => {});\nwindow.CLIDEO_READY = ready;\n(window.__hf.buildReady = window.__hf.buildReady || {}).clideo = ready;`, resolveDir: ENGINE, loader: "ts" },
      outfile: join(root, "bundle.js"), bundle: true, format: "iife", platform: "browser", target: "chrome120", jsx: "automatic", logLevel: "error",
      define: { "process.env.NODE_ENV": '"production"' }, alias: { remotion: compat }, nodePaths: [join(ENGINE, "node_modules")],
      loader: { ".woff2": "dataurl", ".woff": "dataurl", ".ttf": "dataurl", ".otf": "dataurl", ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
    });
    const job = (extra) => writeFileSync(join(root, "job.js"), `window.CLIDEO_JOB=${JSON.stringify({ composition: o.composition, props, start: o.first ?? 0, ...extra }).replace(/</g, "\\u003c")};`);
    job();
    writeFileSync(join(root, "index.html"), page({ id: o.composition, width: 1080, height: 1920, w: 1080, h: 1920 }, 1, 1));
    const found = await discover(root, load, { first: o.first, last: o.last });
    const { config } = found;
    const count = found.last - found.first + 1;
    const seconds = count / config.fps;
    const even = (n) => Math.max(2, 2 * Math.round((n * o.scale) / 2));
    job({ start: found.first, videos: pictures(root, found.frames, config.fps) });
    writeFileSync(join(root, "index.html"), page({ ...config, w: even(config.width), h: even(config.height) }, seconds, o.scale));
    // Copies, not links: the HyperFrames server answers 404 for a link that leaves the project
    for (const [path, file] of found.files) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      cpSync(file, join(root, path));
    }
    const sequence = o.format === "still" || o.format === "png-sequence";
    const picture = join(root, sequence ? "frames" : `picture${extname(o.out)}`);
    const flags = ["render", root, "--fps", String(config.fps), "--format", sequence ? "png-sequence" : o.format, "-o", picture];
    if (o.crf !== undefined && o.format !== "mov" && !sequence) flags.push("--crf", String(o.crf));
    if (o.workers) flags.push("--workers", String(o.workers));
    const r = hyperframes(flags, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", maxBuffer: 1 << 26 });
    if (r.status !== 0 || !existsSync(picture)) throw new Error(`HyperFrames render failed\n${(r.stdout + r.stderr).slice(-2400)}`);
    mkdirSync(dirname(o.out), { recursive: true });
    let audio = false;
    if (sequence) {
      const files = readdirSync(picture).filter((f) => f.endsWith(".png")).sort();
      if (files.length !== count) throw new Error(`Expected ${count} frames, captured ${files.length}`);
      if (o.format === "still") cpSync(join(picture, files[0]), o.out);
      else {
        if (existsSync(o.out) && (!statSync(o.out).isDirectory() || readdirSync(o.out).length)) throw new Error("Use a fresh output folder");
        mkdirSync(o.out, { recursive: true });
        files.forEach((f, i) => cpSync(join(picture, f), join(o.out, `f_${String(found.first + i).padStart(6, "0")}.png`)));
      }
    } else {
      if (!o.muted) audio = sound(root, runs(found.frames, found.first, config.fps), seconds, picture, o.out);
      if (!audio) { rmSync(o.out, { force: true }); try { renameSync(picture, o.out); } catch { cpSync(picture, o.out); } }
    }
    console.log(JSON.stringify({ out: o.out, frames: count, fps: config.fps, size: sequence || o.scale !== 1 ? [even(config.width), even(config.height)] : [config.width, config.height], audio, seconds: (Date.now() - started) / 1000 }));
  } finally {
    if (process.env.CLIDEO_KEEP_RENDER) console.error(`kept ${root}`);
    else rmSync(root, { recursive: true, force: true });
  }
}
