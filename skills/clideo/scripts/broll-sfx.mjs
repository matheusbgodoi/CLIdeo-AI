#!/usr/bin/env node
/**
 * Sound cues for a b-roll effect, computed from the same props the render uses — so every whoosh, marker and key
 * strike lands on its frame.
 *
 *   node broll-sfx.mjs screen3d|typewriter PROPS.json [--at S] [--out CUES.json] [--plan AUDIO_PLAN.json]
 *
 * PROPS.json is the clip's render props (Screen3D: keys or preset + durationInSeconds, highlights;
 * Typewriter: lines, cps, startS, seed). --at shifts the cues to where the clip sits in the reel.
 * Without --out/--plan the cues print as JSON; --plan appends them to the plan's "sfx" list (mix.py reads them).
 * Bundles engine/remotion/clideo/lib/brollSfx.ts with the engine workspace's esbuild (run `clideo setup` once).
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ENGINE } from "./paths.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const [kind, propsPath, ...rest] = process.argv.slice(2);
const opt = (name, def) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : def;
};
if (!["screen3d", "typewriter"].includes(kind) || !propsPath) {
  console.error("usage: broll-sfx.mjs screen3d|typewriter PROPS.json [--at S] [--out CUES.json] [--plan AUDIO_PLAN.json]");
  process.exit(2);
}

const esbuild = join(ENGINE, "node_modules", ".bin", "esbuild");
if (!existsSync(esbuild)) {
  console.error(`esbuild not found in the engine workspace (${ENGINE}); run: clideo setup`);
  process.exit(1);
}
const temporary = mkdtempSync(join(tmpdir(), "clideo-broll-"));
process.on("exit", () => rmSync(temporary, { recursive: true, force: true }));
const out = join(temporary, "cues.cjs");
const entry = join(HERE, "..", "engine", "remotion", "clideo", "lib", "brollSfxEntry.ts");
const r = spawnSync(esbuild, [entry, "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`, "--log-level=warning"]);
if (r.status !== 0) {
  console.error(String(r.stderr));
  process.exit(1);
}
const lib = createRequire(import.meta.url)(out);

const props = JSON.parse(readFileSync(propsPath, "utf8"));
const at = Number(opt("--at", 0));
let cues =
  kind === "screen3d"
    ? lib.screen3dCues(props.keys ?? lib.presetKeys(props.preset ?? "tilt-in", props.durationInSeconds ?? 4, props.focus, props.zoom), props.highlights, at)
    : lib.typewriterCues(lib.typeText(props.lines, { ...(props.pack ? lib.PACK_TYPING : {}), ...props }), at, props.sfxSeed, props.endBell === false ? null : 0.3);

const round = (v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
for (const c of cues) for (const k of Object.keys(c)) c[k] = round(c[k]);
const planPath = opt("--plan");
if (planPath) {
  const plan = JSON.parse(readFileSync(planPath, "utf8"));
  plan.sfx = [...(plan.sfx ?? []), ...cues];
  writeFileSync(planPath, JSON.stringify(plan, null, 1));
  console.log(`${cues.length} cues → ${planPath}`);
} else if (opt("--out")) {
  writeFileSync(opt("--out"), JSON.stringify(cues, null, 1));
  console.log(`${cues.length} cues → ${opt("--out")}`);
} else console.log(JSON.stringify(cues, null, 1));
