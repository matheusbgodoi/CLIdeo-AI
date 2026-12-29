import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanProfile, findBlender } from "./blender.mjs";
import { python } from "./paths.mjs";

const root = fileURLToPath(new URL("../stylized/", import.meta.url));
const effects = ["fire", "comic", "waterfall", "explosion", "liquid", "smoke", "impact", "slash"];
// Cycles and EEVEE studies of 48 or 50 frames. The first variant is the default.
const studies = {
  painterly: { count: 48, variants: { paint: ["paint"], smooth: ["smooth"] } },
  "brush-normal": {
    count: 48,
    variants: {
      paint: ["paint", "metal"],
      smooth: ["smooth", "metal"],
      tangent: ["tangent", "metal"],
      ceramic: ["paint", "ceramic"],
      "smooth-ceramic": ["smooth", "ceramic"],
    },
  },
  voronoi: { count: 72, variants: { paint: ["paint"], plain: ["plain"] } },
  organic: { count: 48, variants: { alive: ["alive"], still: ["still"] } },
  character: { count: 50, variants: { final: ["final"], clay: ["clay"] } },
};
const usage = `clideo style setup-three | layers OUT | three JSON OUT | anime JSON OUT [FRAMES] [hero|focus|plates]
  | pastel|curves OUT [FRAMES] | bake OUT | vfx EFFECT OUT [FRAMES] [ABC]
  | ${Object.keys(studies).join("|")} OUT [FRAMES] [VARIANT]
  | brushes OUT [SIZE] | paint-normals FILE.blend OBJECT OUT [--size N] [--stroke K] [--density K] [--seed N] [--normal-only] [--for-animation]
  | hygiene FILE.blend NAME [COPY.blend]
  | angles FILE.blend SUBJECT OUT [--close A,B] [--size N]
  | hair-motion FILE.blend HAIR OUT FRAMES [--head OBJECT] [--collide A,B] [--guides N] [--wind X,Y,Z] [--metre UNITS]
  | hair-check FILE.blend HAIR[,HAIR] OUT --head MESH [--attach A,B] [--scalp GROUP] [--frames 1,12] [--cut layered]
  | pairs ART.png RENDER.png OUT [GRID]
  | views REFS RENDERS OUT [LIMIT]
  | scan VIDEO|FOLDER OUT [preview|reduced|medium|full]`;

function run(command, args, out, env = process.env) {
  const verbose = !out || process.env.CLIDEO_STYLE_VERBOSE === "1";
  const result = spawnSync(command, args, {
    stdio: verbose ? "inherit" : ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    env,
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
  const { frames, seconds, engine, gpu = data.details?.device } = data;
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

function blender(scene, script, args, out) {
  return run(
    findBlender(),
    [
      "-b",
      "--factory-startup",
      ...(scene ? ["--disable-autoexec", scene] : []),
      "-t",
      "3",
      "--python-exit-code",
      "1",
      "-P",
      join(root, script),
      "--",
      ...args,
    ],
    out,
    cleanProfile(),
  );
}

function savedScene(file) {
  if (!file?.endsWith(".blend") || !existsSync(file)) throw new Error("Expected a saved .blend");
  return resolve(file);
}

function fresh(file) {
  if (existsSync(file)) throw new Error("Use a fresh output path");
  return resolve(file);
}

function frames(spec, count) {
  if (spec === "all" && count === 10000) return spec; // the saved scene knows its own length
  if (spec === "all") return Array.from({ length: count }, (_, i) => i + 1).join(",");
  const list = spec.split(",");
  if (new Set(list).size !== list.length || list.some((x) => !/^[1-9]\d*$/.test(x) || +x > count)) {
    throw new Error("Expected all or unique frames in 1.." + count);
  }
  return spec;
}

/** A turntable video or a folder of pictures becomes a rough textured model plus the camera of every picture. macOS, on the machine. */
function scan(input, out, detail = "medium", ...rest) {
  if (!input || !out || rest.length || !["preview", "reduced", "medium", "full"].includes(detail)) throw new Error(usage);
  if (process.platform !== "darwin") throw new Error("scan uses Apple's photogrammetry: macOS only");
  if (!existsSync(input)) throw new Error("Nothing at " + input);
  const folder = fresh(out);
  const source = join(root, "scan.swift");
  const tool = join(homedir(), ".cache", "clideo", "bin", "scan-" + createHash("sha256").update(readFileSync(source)).digest("hex").slice(0, 12));
  mkdirSync(folder, { recursive: true });
  if (!existsSync(tool)) {
    mkdirSync(join(tool, ".."), { recursive: true });
    run("swiftc", ["-O", source, "-o", tool], undefined, { ...process.env, CLANG_MODULE_CACHE_PATH: join(homedir(), ".cache", "clideo", "swift") });
    if (process.exitCode) return;
  }
  let pictures = resolve(input);
  if (statSync(pictures).isFile()) {
    pictures = join(folder, "frames");
    mkdirSync(pictures);
    run("ffmpeg", ["-v", "error", "-i", resolve(input), join(pictures, "%04d.png")]);
    if (process.exitCode) return;
  }
  // The library writes long warnings of its own; keep them unless something fails.
  const result = spawnSync(tool, [pictures, folder, detail], { encoding: "utf8", maxBuffer: 64 << 20 });
  process.exitCode = result.status ?? 1;
  if (process.exitCode) return console.error((result.stderr || result.stdout || String(result.error)).split("\n").filter((l) => l.startsWith("SCAN")).join("\n") || result.stderr?.slice(-1200));
  console.log(readFileSync(join(folder, "report.json"), "utf8"));
}

/** The approved picture and the render, cut into the same tiles and enlarged side by side: colour, edges and gaps show here. */
function pairs(art, render, out, grid = "3", ...rest) {
  if (!art || !render || !out || rest.length || !/^[2-6]$/.test(grid)) throw new Error(usage);
  for (const file of [art, render]) if (!existsSync(file)) throw new Error("No picture at " + file);
  const [folder, n, side] = [fresh(out), +grid, 900];
  mkdirSync(folder, { recursive: true });
  const tiles = Array.from({ length: n * n }, (_, i) => ({ x: i % n, y: Math.floor(i / n), name: `row${Math.floor(i / n) + 1}-col${(i % n) + 1}.jpg` }));
  const whole = `scale=${side * n}:${side * n}:force_original_aspect_ratio=increase:flags=lanczos,crop=${side * n}:${side * n},split=${n * n}`;
  const cut = (input, tag) =>
    `[${input}:v]${whole}${tiles.map((_, i) => `[${tag}s${i}]`).join("")};` +
    tiles.map(({ x, y }, i) => `[${tag}s${i}]crop=${side}:${side}:${x * side}:${y * side}[${tag}${i}]`).join(";");
  const graph = [cut(0, "a"), cut(1, "b"), ...tiles.map((_, i) => `[a${i}][b${i}]hstack[p${i}]`)].join(";");
  const outputs = tiles.flatMap(({ name }, i) => ["-map", `[p${i}]`, "-frames:v", "1", "-update", "1", "-q:v", "2", join(folder, name)]);
  run("ffmpeg", ["-v", "error", "-i", resolve(art), "-i", resolve(render), "-filter_complex", graph, ...outputs]);
  if (!process.exitCode) console.log(JSON.stringify({ out: folder, tiles: tiles.map((t) => t.name), left: "picture", right: "render" }));
}

export function style([mode, ...args]) {
  if (mode === "setup-three" && args.length === 0) {
    return run(process.execPath, [join(root, "three", "runtime.mjs")]);
  }
  if (mode === "paint-normals") {
    const [file, object, out, ...flags] = args;
    if (!object || !out || out.startsWith("--")) throw new Error(usage);
    return blender(savedScene(file), "object_normal.py", [object, fresh(out), ...flags], resolve(out));
  }
  if (mode === "angles" || mode === "hair-motion" || mode === "hair-check") {
    const [file, subject, out, ...rest] = args;
    const moving = mode === "hair-motion";
    const script = { angles: "angles.py", "hair-motion": "hair_motion.py", "hair-check": "hair_check.py" }[mode];
    const selection = moving ? rest.shift() : undefined;
    const known = { angles: ["--close", "--size"], "hair-motion": ["--head", "--collide", "--guides", "--wind", "--metre"], "hair-check": ["--head", "--attach", "--scalp", "--frames", "--cut"] }[mode];
    if (!subject || !out || out.startsWith("--") || rest.length % 2 || rest.some((x, i) => i % 2 === 0 && !known.includes(x))) throw new Error(usage);
    const tail = moving ? [frames(selection ?? "", 10000), ...rest] : rest;
    return blender(savedScene(file), script, [subject, fresh(out), ...tail], resolve(out));
  }
  if (mode === "pairs") return pairs(...args);
  if (mode === "views") {
    const [refs, renders, out, ...limit] = args;
    if (!refs || !renders || !out || limit.length > 1 || (limit.length && !(+limit[0] > 0 && +limit[0] <= 1))) throw new Error(usage);
    const [cmd, ...opts] = python();
    return run(cmd, [...opts, join(root, "views.py"), resolve(refs), resolve(renders), fresh(out), ...limit]);
  }
  if (mode === "scan") return scan(...args);
  if (mode === "hygiene") {
    const [file, name, copy, ...rest] = args;
    if (!/^\w+$/.test(name ?? "") || rest.length || (copy && !copy.endsWith(".blend"))) throw new Error(usage);
    return blender(savedScene(file), "character_hygiene.py", [name, ...(copy ? [fresh(copy)] : [])]);
  }
  if (mode === "brushes") {
    const [out, size = "1024", ...rest] = args;
    if (!out || rest.length || !["512", "1024", "2048", "4096"].includes(size)) throw new Error(usage);
    const [cmd, ...opts] = python();
    return run(cmd, [...opts, join(root, "brushes.py"), fresh(out), size]);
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
  } else if (studies[mode]) {
    const { variants } = studies[mode];
    count = studies[mode].count;
    const maps = mode === "painterly" && args.length === 5 ? args.splice(3).map((f) => resolve(f)) : [];
    const variant = args.length === 3 ? args.pop() : Object.keys(variants)[0];
    if (!Object.hasOwn(variants, variant)) throw new Error("Choose from " + Object.keys(variants).join(", "));
    extra.push(...variants[variant], ...maps);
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
  return blender(null, job.shift(), job, out);
}
