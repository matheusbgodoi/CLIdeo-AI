import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { runtime } from "./runtime.mjs";
import { spawnSync } from "node:child_process";
import { hyperframes } from "../../scripts/hyperframes.mjs";

const started = performance.now();
const cwd = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(runtime, "node_modules", "three")))
  throw new Error("Run clideo style setup-three first");
const load = createRequire(join(runtime, "package.json"));
const { build } = load("esbuild");
const [source, destination] = process.argv.slice(2);
const root = dirname(realpathSync(source));
const out = resolve(destination);
const spec = JSON.parse(readFileSync(source, "utf8"));
const { width, height, fps, frames, fov, truck, dolly, layers, overscan } = spec;
if (
  ![width, height].every((n) => Number.isInteger(n) && n >= 64 && n <= 4096 && n % 2 === 0) ||
  !Number.isInteger(frames) ||
  frames < 2 ||
  frames > 240 ||
  fps !== 24 ||
  ![fov, truck, dolly, overscan].every(Number.isFinite) ||
  fov <= 0 ||
  fov >= 150 ||
  overscan < 1 ||
  overscan > 4 ||
  !Array.isArray(layers) ||
  !layers.length ||
  layers.length > 32
) {
  throw new Error("Invalid 24 fps camera manifest");
}
for (const layer of layers) {
  const path = realpathSync(resolve(root, layer.file));
  if (
    !path.startsWith(root + sep) ||
    !path.endsWith(".png") ||
    !Number.isFinite(layer.distance) ||
    layer.distance <= Math.max(0, dolly) + 0.1 ||
    layer.distance >= 50 + Math.min(0, dolly)
  ) {
    throw new Error("Expected a local PNG inside the camera range");
  }
  layer.image = "data:image/png;base64," + readFileSync(path).toString("base64");
}
mkdirSync(out);
const job = mkdtempSync(join(tmpdir(), "clideo-parallax-"));
try {
  await build({
    entryPoints: [join(cwd, "scene.mjs")],
    bundle: true,
    outfile: join(job, "scene.js"),
    nodePaths: [join(runtime, "node_modules")],
    platform: "browser",
    logLevel: "error",
  });
  writeFileSync(join(job, "spec.js"), "window.SPEC=" + JSON.stringify(spec));
  const seconds = frames / fps;
  const box = `width:${width}px;height:${height}px`;
  writeFileSync(
    join(job, "index.html"),
    `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>Parallax</title>
<style>html,body{margin:0}#root{position:relative;overflow:hidden;${box}}#stage{position:absolute;left:0;top:0;${box}}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-width="${width}" data-height="${height}" data-duration="${seconds}">
<canvas id="stage" class="clip" data-start="0" data-duration="${seconds}" data-track-index="0" data-layout-allow-overflow></canvas></div>
<script>window.__timelines={main:{duration:()=>${seconds},time:()=>0,seek(){},pause(){},play(){}}}</script>
<script src="spec.js"></script><script src="scene.js"></script></body></html>`,
  );
  const strip = join(job, "frames");
  const then = performance.now();
  const r = hyperframes(["render", job, "--fps", String(fps), "--format", "png-sequence", "-o", strip], {
    prefix: runtime,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  if (r.status !== 0) throw new Error((r.stdout + r.stderr).slice(-2400));
  const encode = performance.now();
  const files = readdirSync(strip).filter((f) => f.endsWith(".png")).sort();
  if (files.length !== frames) throw new Error(`Expected ${frames} frames, captured ${files.length}`);
  files.forEach((f, i) => copyFileSync(join(strip, f), join(out, "f_" + String(i + 1).padStart(4, "0") + ".png")));
  const color = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1"];
  const ff = spawnSync(
    "ffmpeg",
    ["-v", "error", "-framerate", String(fps), "-i", "f_%04d.png", "-vf", "scale=out_color_matrix=bt709,format=yuv420p"]
      .concat(color, ["-c:v", "libx264", "-crf", "15", "-movflags", "+faststart", "preview.mp4"]),
    { cwd: out, stdio: "inherit" },
  );
  if (ff.status !== 0) throw ff.error || new Error("FFmpeg failed");
  const report = {
    engine: "HyperFrames",
    gpu: /(hardware|software) gpu/i.exec(r.stdout)?.[1],
    width,
    height,
    fps,
    frames,
    seconds: (performance.now() - started) / 1000,
    captureSeconds: (encode - then) / 1000,
    encodeSeconds: (performance.now() - encode) / 1000,
  };
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  rmSync(job, { recursive: true, force: true });
}
