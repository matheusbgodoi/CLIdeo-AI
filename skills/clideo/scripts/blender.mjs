#!/usr/bin/env node
/**
 * clideo blender — 3D b-roll rendered in Blender (Cycles) on this machine, with a transparent background.
 *
 *   clideo blender probe
 *   clideo blender render SCENE.py OUT_DIR [--hdri FILE|polyhaven:NAME[@1k|2k|4k|8k]] [--preview]
 *                         [--frames 1-540|20,60,175] [--resume]
 *   clideo blender encode FRAMES_DIR OUT.mov [--fps 30] [--audio FILE] [--premultiplied]
 *   clideo blender comp   BACKGROUND OVERLAY OUT [--at S] [--fps 30] [--audio FILE] [--keep-audio] [--crf 16]
 *                         [--premultiplied]
 *
 * Scene contract (references/blender-broll.md §2): the scene script builds and animates everything from code and
 * saves a .blend:  blender -b --factory-startup --python SCENE.py -- HDRI.exr OUT.blend [--preview]
 * This tool then renders that .blend with the best GPU backend Cycles finds here (OptiX > CUDA > HIP > Metal >
 * oneAPI > CPU) — an NVIDIA/AMD/Intel PC or a Mac — as RGBA PNG frames (f_0001.png …), resumable.
 * Blender: $CLIDEO_BLENDER, else the usual install paths, else `blender` on PATH.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const cache = process.env.XDG_CACHE_HOME || join(homedir(), ".cache");
export const HDRI_CACHE = join(cache, "clideo", "hdri");
export const DEFAULT_HDRI = "polyhaven:studio_small_09";

// ---------------------------------------------------------------- pure helpers (tested)

/** "1-540" → a range, "20,60,175" or "30" → listed frames; Blender's own flags. Throws on anything else. */
export function frameArgs(spec) {
  if (!spec) return ["-a"];
  const range = /^(\d+)-(\d+)$/.exec(spec);
  if (range) {
    const [a, b] = [Number(range[1]), Number(range[2])];
    if (a > b) throw new Error(`--frames ${spec}: start after end`);
    return ["-s", String(a), "-e", String(b), "-a"];
  }
  if (/^\d+(,\d+)*$/.test(spec)) return ["-f", spec];
  throw new Error(`--frames ${spec}: use A-B or N,N,N`);
}

/** "polyhaven:studio_small_09@2k" → its CC0 download URL and cache file; a path → itself. */
export function hdriSource(spec) {
  const m = /^polyhaven:([a-z0-9_]+)(?:@(1k|2k|4k|8k))?$/.exec(spec);
  if (!m) return { file: resolve(spec) };
  const res = m[2] || "4k";
  const name = `${m[1]}_${res}.exr`;
  return { url: `https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/${res}/${name}`, file: join(HDRI_CACHE, name) };
}

/** Blender's Python that enables the best GPU backend and makes frame renders resumable. */
export const GPU_SCRIPT = `import bpy
p = bpy.context.preferences.addons['cycles'].preferences
chosen = 'CPU'
for backend in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
    try:
        p.compute_device_type = backend
    except TypeError:
        continue
    p.refresh_devices()
    devices = [d for d in p.devices if d.type == backend]
    if devices:
        for d in p.devices:
            d.use = d.type == backend
        chosen = backend + ' ' + ', '.join(d.name for d in devices)
        break
for scene in bpy.data.scenes:
    scene.cycles.device = 'CPU' if chosen == 'CPU' else 'GPU'
    scene.render.use_overwrite = False   # resume: frames already on disk are kept
    scene.render.use_placeholder = True  # and a frame in progress is claimed
print('CLIDEO_GPU', chosen, flush=True)
`;

/** Where Blender usually lives on macOS, Windows and Linux (newest Windows version first). */
export function blenderCandidates(platform = process.platform, env = process.env) {
  if (platform === "darwin") return ["/Applications/Blender.app/Contents/MacOS/Blender"];
  if (platform === "win32") {
    const base = join(env.ProgramFiles || "C:\\Program Files", "Blender Foundation");
    const dirs = existsSync(base) ? readdirSync(base).filter((d) => /^Blender/.test(d)).sort().reverse() : [];
    return dirs.map((d) => join(base, d, "blender.exe"));
  }
  return ["/usr/bin/blender", "/usr/local/bin/blender", "/snap/bin/blender"];
}

/** Frame files f_0001.png … in a folder: first number and count (for ffmpeg's image2 input). */
export function framePattern(dir) {
  const nums = readdirSync(dir)
    .map((f) => /^f_(\d{4,})\.png$/.exec(f))
    .filter(Boolean)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
  if (!nums.length) throw new Error(`no f_####.png frames in ${dir}`);
  return { pattern: join(dir, "f_%04d.png"), start: nums[0], count: nums.length, contiguous: nums.at(-1) - nums[0] + 1 === nums.length };
}

/** ffmpeg arguments: RGBA frames → ProRes 4444 with alpha (10-bit), optional audio. */
export function encodeArgs({ frames, out, fps = 30, audio, premultiplied, platform = process.platform }) {
  const { pattern, start } = framePattern(frames);
  const apple = premultiplied && platform === "darwin";
  return [
    "-v", "error", "-y",
    "-framerate", String(fps), "-start_number", String(start), "-i", pattern,
    ...(audio ? ["-i", audio] : []),
    "-map", "0:v", ...(audio ? ["-map", "1:a", "-c:a", "pcm_s16le", "-shortest"] : []),
    // ffmpeg turns RGB into BT.601 unless told otherwise; HD players and editors read BT.709 and every colour shifts
    ...(premultiplied
      ? ["-vf", `format=gbrap16le,premultiply=inplace=1,scale=out_color_matrix=bt709:out_range=tv,format=${apple ? "ayuv64le" : "yuva444p10le"}`]
      : ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuva444p10le"]),
    // macOS only reports an alpha channel in ProRes files written by Apple's own encoder
    ...(apple ? ["-c:v", "prores_videotoolbox", "-profile:v", "4444", "-allow_sw", "1"] : ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0"]),
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    out,
  ];
}

/** ffmpeg arguments: the overlay (frames folder or alpha video) over a background from --at, sized to it. */
export function compArgs({ background, overlay, out, at = 0, fps = 30, width, height, audio, keepAudio, crf = 16, overlayIsFrames, premultiplied }) {
  const inputs = ["-ss", String(at), "-i", background];
  if (overlayIsFrames) {
    const { pattern, start } = framePattern(overlay);
    inputs.push("-framerate", String(fps), "-start_number", String(start), "-i", pattern);
  } else inputs.push("-i", overlay);
  if (audio) inputs.push("-i", audio);
  // back to straight colour in RGB: ffmpeg's own premultiplied overlay darkens limited-range YUV
  const straighten = premultiplied ? ",format=gbrap16le,unpremultiply=inplace=1,scale=out_color_matrix=bt709:out_range=tv,format=yuva444p10le" : "";
  const graph = [`[1:v]scale=${width}:${height}${overlayIsFrames ? ":out_color_matrix=bt709:out_range=tv" : ""}${straighten}[o]`, `[0:v][o]overlay=0:0:shortest=1,format=yuv420p[v]`];
  const map = ["-map", "[v]"];
  if (keepAudio && audio) {
    graph.push(`[0:a][2:a]amix=inputs=2:normalize=0:duration=first[a]`);
    map.push("-map", "[a]");
  } else if (keepAudio) map.push("-map", "0:a?");
  else if (audio) map.push("-map", "2:a");
  const mov = out.toLowerCase().endsWith(".mov");
  const hasAudio = keepAudio || audio;
  return [
    "-v", "error", "-y", ...inputs,
    "-filter_complex", graph.join(";"), ...map,
    "-c:v", "libx264", "-crf", String(crf), "-preset", "slow",
    ...(hasAudio ? (mov ? ["-c:a", "pcm_s16le"] : ["-c:a", "aac", "-b:a", "320k"]) : ["-an"]),
    "-shortest", out,
  ];
}

// ---------------------------------------------------------------- side effects

const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20, ...opts });
const must = (r, what) => {
  if (r.status !== 0) throw new Error(`${what} failed (exit ${r.status}): ${(r.stderr || r.stdout || "").trim().slice(-800)}`);
  return r;
};
const clean = (s) => String(s || "").replace(/\r/g, "").trim();

export function findBlender() {
  const found = [process.env.CLIDEO_BLENDER, ...blenderCandidates()].filter(Boolean).find((p) => existsSync(p));
  if (found) return found;
  const which = sh(process.platform === "win32" ? "where" : "which", ["blender"]);
  if (which.status === 0 && clean(which.stdout)) return clean(which.stdout).split("\n")[0];
  throw new Error("Blender not found: install it (blender.org) or set $CLIDEO_BLENDER");
}

/** Environment for studies and audits: a profile of their own, so they never read or change the user's Blender setup. */
export function cleanProfile() {
  const dir = join(cache, "clideo", "blender-profile");
  mkdirSync(dir, { recursive: true });
  return { ...process.env, BLENDER_USER_RESOURCES: dir };
}

export function fetchHdri(spec) {
  const src = hdriSource(spec);
  if (existsSync(src.file)) return src.file;
  if (!src.url) throw new Error(`HDRI not found: ${src.file}`);
  mkdirSync(dirname(src.file), { recursive: true });
  console.log(`downloading ${src.url} (Poly Haven, CC0)`);
  must(sh("curl", ["-fsSL", "-o", `${src.file}.part`, src.url], { timeout: 600000 }), "HDRI download");
  must(sh(process.execPath, ["-e", `require("fs").renameSync(${JSON.stringify(`${src.file}.part`)}, ${JSON.stringify(src.file)})`]), "HDRI move");
  return src.file;
}

/** NVIDIA GPU utilisation and memory, or null without nvidia-smi: a busy GPU (a game, a local model) slows the render. */
function gpuLoad() {
  const r = sh("nvidia-smi", ["--query-gpu=utilization.gpu,memory.used,memory.total", "--format=csv,noheader,nounits"]);
  if (r.status !== 0) return null;
  const [util, mem, total] = clean(r.stdout).split("\n")[0].split(",").map((x) => Number(x.trim()));
  return Number.isFinite(util) ? { util, mem, total } : null;
}

function probe() {
  const blender = findBlender();
  const tmp = join(cache, "clideo", "blender-probe.py");
  mkdirSync(dirname(tmp), { recursive: true });
  writeFileSync(tmp, GPU_SCRIPT);
  const g = sh(blender, ["-b", "--factory-startup", "--python", tmp], { timeout: 300000, env: cleanProfile() });
  const lines = clean(g.stdout).split("\n");
  console.log(`blender: ${blender}\nversion: ${lines.find((l) => /^Blender \d/.test(l)) || "?"}`);
  console.log(lines.find((l) => l.startsWith("CLIDEO_GPU")) || `CLIDEO_GPU ? (exit ${g.status}: ${clean(g.stderr).slice(-300)})`);
  const load = gpuLoad();
  if (load) console.log(`GPU load: ${load.util}% busy, ${load.mem} of ${load.total} MiB used`);
}

function report(out, ms, gpu) {
  const frames = readdirSync(out).filter((f) => /^f_\d+\.png$/.test(f));
  const empty = frames.filter((f) => readFileSync(join(out, f)).length < 1000);
  const s = ms / 1000;
  console.log(`${gpu || "CLIDEO_GPU ?"}\nframes: ${frames.length} in ${out}${empty.length ? ` (${empty.length} empty placeholders: re-run with --resume)` : ""}`);
  console.log(`time: ${(s / 60).toFixed(1)} min (${frames.length ? (s / frames.length).toFixed(1) : "?"} s/frame)`);
}

function render(scene, out, opts) {
  if (!scene || !out) throw new Error("usage: clideo blender render SCENE.py OUT_DIR [--hdri …] [--preview] [--frames …] [--resume]");
  scene = resolve(scene);
  out = resolve(out);
  if (!existsSync(scene)) throw new Error(`scene script not found: ${scene}`);
  frameArgs(opts.frames); // validate before anything runs
  const blender = findBlender();
  const hdri = fetchHdri(opts.hdri || DEFAULT_HDRI);
  const load = gpuLoad();
  if (load && load.util > 5) console.log(`note: the GPU is already ${load.util}% busy (${load.mem} MiB used) — the render will be slower`);
  const work = join(out, ".job");
  mkdirSync(work, { recursive: true });
  if (!opts.resume) for (const f of readdirSync(out)) if (/^f_\d+\.png$/.test(f)) rmSync(join(out, f));
  writeFileSync(join(work, "gpu.py"), GPU_SCRIPT);
  const blend = join(work, `${basename(scene, ".py")}${opts.preview ? "-preview" : ""}.blend`);
  console.log(`build: ${basename(scene)} → ${blend}`);
  const b = sh(blender, ["-b", "--factory-startup", "--python-exit-code", "1", "--python", scene, "--", hdri, blend, ...(opts.preview ? ["--preview"] : [])], { timeout: 3600000 });
  writeFileSync(join(work, "build.log"), (b.stdout || "") + (b.stderr || ""));
  if (b.status !== 0) throw new Error(`scene build failed: see ${join(work, "build.log")}`);
  console.log(`render: ${blender} (log: ${join(work, "render.log")})`);
  const t0 = Date.now();
  const r = sh(blender, ["-b", blend, "--python-exit-code", "1", "--python", join(work, "gpu.py"), "-o", join(out, "f_####"), "-x", "1", "-F", "PNG", ...frameArgs(opts.frames)], { maxBuffer: 1 << 30 });
  writeFileSync(join(work, "render.log"), (r.stdout || "") + (r.stderr || ""));
  if (r.status !== 0) throw new Error(`render failed: see ${join(work, "render.log")}`);
  report(out, Date.now() - t0, (r.stdout || "").split("\n").find((l) => l.startsWith("CLIDEO_GPU")));
}

function alphaRange(file, frame) {
  const r = sh("ffmpeg", ["-v", "info", "-i", file, "-vf", `select=eq(n\\,${frame}),alphaextract,signalstats,metadata=print`, "-frames:v", "1", "-f", "null", "-"]);
  const min = /YMIN=(\d+)/.exec(r.stderr)?.[1];
  const max = /YMAX=(\d+)/.exec(r.stderr)?.[1];
  return min === undefined ? null : { min: Number(min), max: Number(max) };
}

function encode(frames, out, opts) {
  if (!frames || !out) throw new Error("usage: clideo blender encode FRAMES_DIR OUT.mov [--fps 30] [--audio FILE] [--premultiplied]");
  const info = framePattern(resolve(frames));
  if (!info.contiguous) throw new Error(`frames in ${frames} have gaps (a preview?): render the full range first`);
  must(sh("ffmpeg", encodeArgs({ frames: resolve(frames), out: resolve(out), fps: opts.fps || 30, audio: opts.audio && resolve(opts.audio), premultiplied: opts.premultiplied })), "encode");
  const mid = Math.floor(info.count / 2);
  const a = alphaRange(resolve(out), mid);
  console.log(`${out}: ${info.count} frames, ProRes 4444 + ${opts.premultiplied ? "premultiplied " : ""}alpha${opts.audio ? " + audio" : ""}`);
  const verdict = !a ? "" : a.min < a.max ? "ok" : a.max === 0 ? "fully transparent (nothing in this frame?)" : "fully opaque: is film_transparent on?";
  console.log(a ? `alpha (frame ${mid}): min ${a.min}, max ${a.max} — ${verdict}` : "alpha: not measured");
}

function comp(background, overlay, out, opts) {
  if (!background || !overlay || !out) throw new Error("usage: clideo blender comp BACKGROUND OVERLAY OUT [--at S] [--audio FILE] [--keep-audio] [--premultiplied]");
  const p = sh("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", resolve(background)]);
  const [width, height] = clean(must(p, "ffprobe").stdout).split(",").map(Number);
  if (!existsSync(overlay)) throw new Error(`overlay not found: ${overlay}`);
  const overlayIsFrames = statSync(overlay).isDirectory();
  must(sh("ffmpeg", compArgs({
    background: resolve(background), overlay: resolve(overlay), out: resolve(out), at: opts.at || 0, fps: opts.fps || 30,
    width, height, audio: opts.audio && resolve(opts.audio), keepAudio: opts["keep-audio"], crf: opts.crf || 16, overlayIsFrames, premultiplied: opts.premultiplied,
  })), "comp");
  console.log(`${out}: overlay over ${basename(background)} from ${opts.at || 0} s, ${width}×${height}; next: clideo finalize`);
}

export function parseArgs(argv) {
  const pos = [];
  const opts = {};
  const flags = new Set(["preview", "resume", "keep-audio", "premultiplied"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) pos.push(a);
    else if (flags.has(a.slice(2))) opts[a.slice(2)] = true;
    else opts[a.slice(2)] = argv[++i];
  }
  return { pos, opts };
}

function main(argv) {
  const [sub, ...rest] = argv;
  const { pos, opts } = parseArgs(rest);
  if (sub === "probe") return probe();
  if (sub === "render") return render(pos[0], pos[1], opts);
  if (sub === "encode") return encode(pos[0], pos[1], opts);
  if (sub === "comp") return comp(pos[0], pos[1], pos[2], opts);
  console.log("usage: clideo blender probe|render|encode|comp … (references/blender-broll.md)");
  process.exit(sub ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(`clideo blender: ${e.message}`);
    process.exit(1);
  }
}
