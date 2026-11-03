#!/usr/bin/env node
/**
 * The painted storybook style: hand-painted characters in p5.js + p5.brush (watercolour fills, boiling ink lines,
 * drawn key views), from the vendored kit in <skill>/paint/ (MIT, see paint/UPSTREAM.md).
 *
 *   node paint.mjs new PIECE_DIR            copy the kit into a new piece (its own src/scenes, characters, config)
 *   node paint.mjs render PIECE_DIR [ARGS]  run the kit's renderer there: --clip --out=out/video.mp4,
 *                                           --sheet=0.5,1,2 --out=out/check/a.jpg, --stills=…, --strip=…, --frames …
 *   node paint.mjs install                  the npm runtime (pinned p5, p5.brush, puppeteer-core) in the user cache
 *
 * A piece is a working folder (never inside the skill): read its ANIMATION_GUIDE.md first, storyboard, write the
 * scenes in src/scenes/, check contact sheets, render. Pieces share one runtime: node_modules is a link to
 * $CLIDEO_PAINT_RUNTIME (default ~/.cache/clideo/paint). Chrome: the installed one (CHROME_PATH to override).
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "paint");
const cache = process.env.XDG_CACHE_HOME || join(homedir(), ".cache");
export const PAINT_RUNTIME = resolve(process.env.CLIDEO_PAINT_RUNTIME || join(cache, "clideo", "paint"));

const deps = () => Object.entries(JSON.parse(readFileSync(join(KIT, "package.json"), "utf8")).dependencies).map(([n, v]) => `${n}@${v}`);

export const installRuntime = () => {
  const want = deps();
  const have = want.every((spec) => {
    const [name, version] = spec.split(/@(?=[^@]*$)/);
    const pkg = join(PAINT_RUNTIME, "node_modules", name, "package.json");
    return existsSync(pkg) && JSON.parse(readFileSync(pkg, "utf8")).version === version;
  });
  if (have) return console.log(`paint runtime present (${want.join(", ")}) -> ${PAINT_RUNTIME}`);
  mkdirSync(PAINT_RUNTIME, { recursive: true });
  const r = spawnSync("npm", ["install", "--prefix", PAINT_RUNTIME, "--no-audit", "--no-fund", "--silent", ...want], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
  console.log(`paint runtime installed (${want.join(", ")}) -> ${PAINT_RUNTIME}`);
};

const link = (piece) => {
  const nm = join(piece, "node_modules");
  let present = false;
  try {
    present = lstatSync(nm).isSymbolicLink() || existsSync(nm);
  } catch {}
  if (!present) symlinkSync(join(PAINT_RUNTIME, "node_modules"), nm, "dir");
};

const [cmd, target, ...rest] = process.argv.slice(2);
if (cmd === "install") installRuntime();
else if (cmd === "new" && target) {
  const piece = resolve(target);
  if (existsSync(piece) && readdirSync(piece).length) {
    console.error(`${piece} is not empty: a piece starts from a fresh copy of the kit`);
    process.exit(1);
  }
  installRuntime();
  cpSync(KIT, piece, { recursive: true, filter: (src) => !src.endsWith("UPSTREAM.md") });
  rmSync(join(piece, "node_modules"), { recursive: true, force: true });
  link(piece);
  console.log(`new piece -> ${piece}\nNext: read ${join(piece, "ANIMATION_GUIDE.md")}, storyboard, write src/scenes/, then\n  clideo paint render ${target} --sheet=0.5,2,4 --out=out/check/a.jpg`);
} else if (cmd === "render" && target) {
  const piece = resolve(target);
  if (!existsSync(join(piece, "render.mjs"))) {
    console.error(`${piece} is not a paint piece (no render.mjs): create one with clideo paint new DIR`);
    process.exit(1);
  }
  installRuntime();
  link(piece);
  const r = spawnSync(process.execPath, ["render.mjs", ...rest], { cwd: piece, stdio: "inherit" });
  process.exit(r.status ?? 1);
} else {
  console.error("usage: clideo paint new PIECE_DIR | render PIECE_DIR [render flags] | install");
  process.exit(2);
}
