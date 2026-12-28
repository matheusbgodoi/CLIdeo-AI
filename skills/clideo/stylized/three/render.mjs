import { readFileSync, realpathSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { runtime } from "./runtime.mjs";
import { spawnSync } from "node:child_process";

const started = performance.now();
const cwd = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(runtime, "node_modules", "three")))
  throw new Error("Run clideo style setup-three first");
const load = createRequire(join(runtime, "package.json"));
const { chromium } = load("playwright-core");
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
const executablePath =
  process.env.CHROME_BIN ||
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
  ].find((p) => existsSync(p));
const { outputFiles } = await build({
  entryPoints: [join(cwd, "scene.mjs")],
  bundle: true,
  write: false,
  nodePaths: [join(runtime, "node_modules")],
  platform: "browser",
});
const browser = await chromium.launch({ headless: true, executablePath });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.route("**/*", (route) => route.abort());
  await page.addScriptTag({ content: outputFiles[0].text });
  const gpu = await page.evaluate(async (s) => window.start(s), spec);
  const render = performance.now();
  const timings = [];
  for (let i = 0; i < frames; i++) {
    const time = performance.now();
    const image = await page.evaluate((n) => window.frame(n), i);
    if (errors.length) throw new Error(errors.join("\n"));
    writeFileSync(join(out, "f_" + String(i + 1).padStart(4, "0") + ".png"), Buffer.from(image, "base64"));
    timings.push((performance.now() - time) / 1000);
  }
  const encode = performance.now();
  const ff = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-framerate",
      "24",
      "-start_number",
      "1",
      "-i",
      "f_%04d.png",
      "-vf",
      "scale=out_color_matrix=bt709,format=yuv420p",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "iec61966-2-1",
      "-c:v",
      "libx264",
      "-threads",
      "3",
      "-crf",
      "15",
      "-movflags",
      "+faststart",
      "preview.mp4",
    ],
    { cwd: out, stdio: "inherit" },
  );
  if (ff.status !== 0) throw ff.error || new Error("FFmpeg failed");
  const end = performance.now();
  const report = {
    gpu,
    width,
    height,
    fps,
    frames,
    seconds: (end - started) / 1000,
    setupSeconds: (render - started) / 1000,
    renderSeconds: timings,
    encodeSeconds: (end - encode) / 1000,
  };
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
