#!/usr/bin/env node
/**
 * Prepare the clideo engine on this machine (idempotent).
 *
 *   node scripts/setup.mjs [--openmontage <dir>] [--skip-make] [--skip-pip] [--skip-animate]
 *
 * 1. Ensures OpenMontage exists (clones it if missing) and is set up.
 * 2. Installs the extra Python deps the editing flow needs, with known pins.
 * 3. Copies engine/remotion/clideo -> <OpenMontage>/remotion-composer/src/clideo
 *    (a separate Remotion entry point; OpenMontage files are never patched).
 * 4. Copies licensed local fonts into remotion-composer/public/fonts-local/
 *    when they exist on this machine (never committed anywhere).
 * 5. Type-checks the composer.
 * 6. Installs playwright-core for the animation toolkit (drawn b-roll) in the user cache,
 *    unless it is already there; it drives the installed Chrome (no browser download).
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PLAYWRIGHT_CORE, RUNTIME_DIR } from "./animate-runtime/runtime.mjs";

const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE = join(SKILL_DIR, "engine", "remotion", "clideo");
const OPENMONTAGE_REPO = "https://github.com/calesthio/OpenMontage.git";
// av 19 removed `metadata_errors`, which faster-whisper 1.2.x still passes.
const PIP_EXTRAS = ["yt-dlp", "faster-whisper", "youtube-transcript-api", "opencv-python-headless", "av==15.1.0"];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const OM = resolve(option("--openmontage", process.env.OPENMONTAGE_DIR || join(homedir(), "Developer", "OpenMontage")));
const COMPOSER = join(OM, "remotion-composer");

const run = (cmd, cmdArgs, cwd) => {
  console.log(`$ ${cmd} ${cmdArgs.join(" ")}${cwd ? `   (in ${cwd})` : ""}`);
  const r = spawnSync(cmd, cmdArgs, { cwd, stdio: "inherit" });
  if (r.status !== 0) throw new Error(`${cmd} exited with ${r.status}`);
};
const has = (cmd) => spawnSync("sh", ["-c", `command -v ${cmd}`]).status === 0;
const step = (title) => console.log(`\n== ${title}`);

step("Prerequisites");
for (const bin of ["git", "ffmpeg", "node", "npx"]) {
  if (!has(bin)) throw new Error(`Missing ${bin}. Install it first (macOS: brew install ${bin === "npx" ? "node" : bin}).`);
}
console.log("git, ffmpeg, node, npx: ok");

step(`OpenMontage at ${OM}`);
if (!existsSync(OM)) {
  mkdirSync(dirname(OM), { recursive: true });
  run("git", ["clone", OPENMONTAGE_REPO, OM]);
}
if (!flag("--skip-make") && !existsSync(join(OM, ".venv"))) {
  // Python 3.12 wheels are the safest for its deps; the Makefile prefers uv.
  run("make", ["setup", "PYTHON_VERSION=3.12"], OM);
} else {
  console.log(".venv present (or --skip-make): skipping make setup");
}

step("Python extras");
const venvPython = join(OM, ".venv", "bin", "python");
if (flag("--skip-pip")) console.log("--skip-pip: skipped");
else if (!existsSync(venvPython)) console.log(`No ${venvPython}; run without --skip-make first.`);
else run(venvPython, ["-m", "pip", "install", "-q", ...PIP_EXTRAS]);

step("Engine -> remotion-composer/src/clideo");
if (!existsSync(COMPOSER)) throw new Error(`Not found: ${COMPOSER}`);
const target = join(COMPOSER, "src", "clideo");
// projects/ holds per-reel compositions written by the agent: keep them.
const projects = join(target, "projects");
const keep = existsSync(projects) ? mkdtempSync(join(tmpdir(), "clideo-projects-")) : null;
if (keep) cpSync(projects, keep, { recursive: true });
rmSync(target, { recursive: true, force: true });
cpSync(ENGINE, target, { recursive: true });
if (keep) {
  rmSync(projects, { recursive: true, force: true });
  cpSync(keep, projects, { recursive: true });
  console.log("kept existing src/clideo/projects/");
}
console.log(`copied ${readdirSync(target).length} entries to ${target}`);
// Keep the OpenMontage clone's `git status` clean without touching its .gitignore.
const exclude = join(OM, ".git", "info", "exclude");
if (existsSync(exclude) && !readFileSync(exclude, "utf8").includes("remotion-composer/src/clideo/")) {
  appendFileSync(exclude, "\nremotion-composer/src/clideo/\n");
  console.log("added remotion-composer/src/clideo/ to .git/info/exclude");
}

step("Local fonts (licensed, machine-only)");
const fontsDir = join(COMPOSER, "public", "fonts-local");
mkdirSync(fontsDir, { recursive: true });
const FONT_SOURCES = [
  {
    out: "ChamberiDisplay-BoldItalic.otf",
    candidates: [
      join(homedir(), "Library", "Fonts", "CHAMBERIDISPLAY-BOLDITALIC.OTF"),
      join(homedir(), "Library", "Fonts", "ChamberiDisplay-BoldItalic.otf"),
      "/Library/Fonts/ChamberiDisplay-BoldItalic.otf",
    ],
  },
  {
    out: "RedactionItalic.otf",
    candidates: [
      join(homedir(), "Library", "Application Support", "Adobe", "CEP", "extensions", "CRIAs Captions", "fontes", "RedactionItalic-lgB8w.otf"),
    ],
  },
];
for (const font of FONT_SOURCES) {
  const src = font.candidates.find((p) => existsSync(p));
  if (src) {
    cpSync(src, join(fontsDir, font.out));
    console.log(`${font.out}: copied from ${src}`);
  } else {
    console.log(`${font.out}: not found on this machine -> use serifFont "playfair" or add the file manually`);
  }
}

step("Type-check");
run("npx", ["tsc", "--noEmit", "-p", "."], COMPOSER);

step(`Animation toolkit runtime (${PLAYWRIGHT_CORE}) -> ${RUNTIME_DIR}`);
if (flag("--skip-animate")) console.log("--skip-animate: skipped");
else if (existsSync(join(RUNTIME_DIR, "node_modules", "playwright-core", "package.json"))) console.log("playwright-core present");
else {
  mkdirSync(RUNTIME_DIR, { recursive: true });
  run("npm", ["install", "--prefix", RUNTIME_DIR, "--no-audit", "--no-fund", "--silent", PLAYWRIGHT_CORE]);
}

console.log(`\nReady. Render with:
  cd "${COMPOSER}" && npx remotion render src/clideo/index.ts CaptionTrackVideo out.mp4 --props=plan.json`);
