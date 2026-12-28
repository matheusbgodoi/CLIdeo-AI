import { resolve } from "node:path";
import { cleanProfile, findBlender } from "./blender.mjs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { python } from "./paths.mjs";
import { plan, queue, readJSON } from "./studio-clock.mjs";
import { readFileSync } from "node:fs";

const modes = ["brief", "edit", "asset", "film-2d", "film-3d", "create", "score", "sound", "vfx", "color", "pastel", "painterly", "painterly-normal", "painterly-voronoi", "character", "character-from-art", "organic", "vfx-2d", "curves", "anime", "three", "motion", "hardware"];

export function studio([task, ...args]) {
  if (task === "audit" && args.length === 2) {
    const script = fileURLToPath(new URL("./studio-audit.py", import.meta.url));
    const [scene, checks] = args.map(path => resolve(path));
    if (!scene.endsWith(".blend")) throw new Error("Expected a saved .blend");
    readJSON(checks);
    const r = spawnSync(findBlender(), ["-b", "--factory-startup", "--disable-autoexec", scene,
      "--python-exit-code", "1", "-P", script, "--", checks], { encoding: "utf8", maxBuffer: 8388608, env: cleanProfile() });
    if (r.error) throw r.error;
    const report = r.stdout.split(/\r?\n/).find(line => line.startsWith("CLIDEO_AUDIT "));
    if (!report) throw new Error((r.stderr || r.stdout).slice(-1200) || "Blender returned no audit");
    const result = JSON.parse(report.slice("CLIDEO_AUDIT ".length));
    console.log(JSON.stringify(result));
    process.exitCode = r.status || (r.signal || result.hits.length ? 1 : 0);
    return;
  }
  if (["sheet", "stem", "sample"].includes(task) && args.length === 3) {
    const [bin, ...flags] = python();
    const file = fileURLToPath(new URL("./studio-media.py", import.meta.url));
    const input = task !== "sheet" ? JSON.stringify(plan(readJSON(args.shift()))) : "";
    const r = spawnSync(bin, [...flags, file, task, ...args], { input, stdio: ["pipe", "inherit", "inherit"] });
    if (r.error) throw r.error;
    process.exitCode = r.status ?? 1;
    return;
  }
  if (task === "queue" && args.length === 2) return console.log(JSON.stringify(queue(plan(readJSON(args[0])), readJSON(args[1]))));
  if (task === "plan" && args.length === 1) return console.log(JSON.stringify(plan(readJSON(args[0]))));
  if (modes.includes(task) && !args.length) {
    const file = new URL(`../references/studio-${task}.md`, import.meta.url);
    process.stdout.write(readFileSync(file, "utf8"));
    return;
  }
  throw new Error(`usage: clideo studio <${modes.join("|")}|plan|sheet|stem|sample|queue|audit>`);
}
