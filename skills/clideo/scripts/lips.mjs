/** clideo lips: word times to mouth shapes (lips/lips.py), and onto the shape keys of a face in Blender (lips/apply.py). */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanProfile, findBlender } from "./blender.mjs";
import { python } from "./paths.mjs";

const folder = fileURLToPath(new URL("../lips/", import.meta.url));

function option(args, name, fallback) {
  const at = args.indexOf(name);
  if (at < 0) return fallback;
  const [, value] = args.splice(at, 2);
  if (value === undefined) throw new Error(`${name} needs a value`);
  return value;
}

function apply(args) {
  const map = option(args, "--map", null);
  const start = option(args, "--start", "1");
  if (args.length !== 4 || !/^-?\d+$/.test(start)) throw new Error("usage: clideo lips apply FILE.blend OBJECT LIPS.json OUT.blend [--map MAP.json] [--start FRAME]");
  const [scene, object, lips, output] = args;
  for (const file of [scene, lips, map].filter(Boolean)) if (!existsSync(file)) throw new Error(`${file} does not exist`);
  if (!scene.endsWith(".blend") || !output.endsWith(".blend")) throw new Error("FILE and OUT are .blend files");
  if (resolve(scene) === resolve(output)) throw new Error("Write to a new .blend: the original stays as it is");
  const result = spawnSync(findBlender(), ["-b", "--factory-startup", "--disable-autoexec", resolve(scene), "--python-exit-code", "1",
    "-P", `${folder}apply.py`, "--", object, resolve(lips), resolve(output), map ? resolve(map) : "-", start],
  { encoding: "utf8", maxBuffer: 16 << 20, env: cleanProfile() });
  if (result.error) throw result.error;
  const line = result.stdout.split(/\r?\n/).find((text) => text.startsWith("CLIDEO_LIPS "));
  if (!line) throw new Error((result.stderr + result.stdout).match(/ValueError: (.*)/)?.[1] ?? (result.stderr || result.stdout).slice(-800));
  console.log(line.slice("CLIDEO_LIPS ".length));
}

export function lips([task, ...args]) {
  if (task === "apply") return apply(args);
  const [command, ...before] = python();
  const result = spawnSync(command, [...before, `${folder}lips.py`, ...(task === undefined ? [] : [task]), ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
