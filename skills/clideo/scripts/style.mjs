import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBlender } from "./blender.mjs";
import { python } from "./paths.mjs";

const root = fileURLToPath(new URL("../stylized/", import.meta.url));
const effects = ["fire", "comic", "waterfall", "explosion", "liquid", "smoke", "impact", "slash"];
const usage =
  "clideo style setup-three | layers OUT | three JSON OUT | anime JSON OUT [FRAMES] [hero|focus|plates] | pastel|curves OUT [FRAMES] | bake OUT | vfx EFFECT OUT [FRAMES] [ABC]";

function run(command, args, out) {
  const verbose = !out || process.env.CLIDEO_STYLE_VERBOSE === "1";
  const result = spawnSync(command, args, {
    stdio: verbose ? "inherit" : ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    maxBuffer: 16 << 20,
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
  if (verbose) return;
  if (process.exitCode) {
    console.error((result.stdout + result.stderr).slice(-2400));
    return;
  }
  const report = join(out, "report.json");
  const data = JSON.parse(readFileSync(report, "utf8"));
  const { frames, seconds, engine, gpu } = data;
  console.log(
    JSON.stringify({
      report,
      frames: Array.isArray(frames) ? frames.length : frames,
      seconds,
      engine,
      gpu,
      diagnostics: result.stderr.trim().slice(-400) || undefined,
    }),
  );
}

function frames(spec, count) {
  if (spec === "all") return Array.from({ length: count }, (_, i) => i + 1).join(",");
  const list = spec.split(",");
  if (new Set(list).size !== list.length || list.some((x) => !/^[1-9]\d*$/.test(x) || +x > count)) {
    throw new Error("Expected all or unique frames in 1.." + count);
  }
  return spec;
}

export function style([mode, ...args]) {
  if (mode === "setup-three" && args.length === 0) {
    return run(process.execPath, [join(root, "three", "runtime.mjs")]);
  }
  const extra = [];
  let count = 24;
  if (mode === "vfx") {
    const effect = args.shift();
    if (!effects.includes(effect)) throw new Error("Choose an effect from " + effects.join(", "));
    extra.push(effect);
    if (effect === "liquid") {
      if (args.length !== 3 || !args[2].endsWith(".abc"))
        throw new Error("Expected frames and Alembic .abc");
      count = 12;
      extra.push(resolve(args.pop()));
    }
  } else if (["anime", "three"].includes(mode)) {
    if (args.length < 2) throw new Error(usage);
    const file = resolve(args.shift());
    if (!statSync(file).isFile() || statSync(file).size > 65536)
      throw new Error("Expected small layer JSON");
    const spec = JSON.parse(readFileSync(file, "utf8"));
    count = spec.frames;
    if (
      !Array.isArray(spec.layers) ||
      !spec.layers.length ||
      spec.layers.length > 32 ||
      spec.layers.some(
        (l) =>
          typeof l?.id !== "string" ||
          !l.id.trim() ||
          typeof l.file !== "string" ||
          !Number.isFinite(l.distance),
      ) ||
      new Set(spec.layers.map((l) => l.id)).size !== spec.layers.length ||
      ![spec.fov, spec.truck, spec.dolly, spec.overscan].every(Number.isFinite)
    ) {
      throw new Error("Expected unique named layers and finite camera parameters");
    }
    if (!Number.isInteger(count) || count < 2 || count > 240) throw new Error("Expected 2..240 frames");
    extra.push(file);
    if (mode === "anime" && args.length === 3) {
      const variant = args.pop();
      if (!["hero", "focus", "plates"].includes(variant)) throw new Error(usage);
      extra.push(variant);
    }
  } else if (!["layers", "pastel", "bake", "curves"].includes(mode)) throw new Error(usage);
  const maxArgs = ["layers", "three", "bake"].includes(mode) ? 1 : 2;
  if (args.length < 1 || args.length > maxArgs) throw new Error(usage);
  const out = resolve(args[0]);
  const selected = frames(args[1] ?? "all", count);
  if (existsSync(out)) throw new Error("Use a fresh output folder");
  if (mode === "layers") {
    const [cmd, ...opts] = python();
    return run(cmd, [...opts, join(root, "landscape.py"), out]);
  }
  if (mode === "three")
    return run(process.execPath, [join(root, "three", "render.mjs"), ...extra, out], out);
  const job = mode === "bake" ? ["liquid.py", out] : ["build.py", mode, out, selected, ...extra];
  return run(
    findBlender(),
    [
      "-b",
      "--factory-startup",
      "-t",
      "3",
      "--python-exit-code",
      "1",
      "-P",
      join(root, job.shift()),
      "--",
      ...job,
    ],
    out,
  );
}
