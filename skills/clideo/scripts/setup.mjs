#!/usr/bin/env node
/**
 * Prepare the CLIdeo engine on this machine (idempotent; safe to re-run after every update).
 *
 *   node scripts/setup.mjs [--engine <dir>] [--skip-npm] [--skip-pip] [--skip-animate] [--skip-paint] [--from-old <dir>]
 *
 * 1. Engine workspace (`$CLIDEO_ENGINE`, default ~/Developer/clideo-engine), made from engine/remotion/: React compositions in
 *    src/clideo/, the frame API they import in src/compat/, HyperFrames as the renderer — per-reel
 *    compositions in src/clideo/projects/ and media in public/ are kept across updates. `npm install` when the
 *    dependencies changed.
 * 2. Playfair Display Italic, Cutive Mono, Geist and Geist Mono (SIL OFL 1.1) and Special Elite (Apache 2.0) downloaded from Google Fonts into src/clideo/fonts/ (once).
 * 3. Licensed local fonts copied into public/fonts-local/ when they exist on this machine (never committed).
 * 4. Python venv (`$CLIDEO_VENV`, default ~/.cache/clideo/venv) with the transcription/keying/mixing deps.
 * 5. Type-check.
 * 6. playwright-core for the animation toolkit in the user cache (drives the installed Chrome).
 * 7. The painted storybook kit's runtime (pinned p5, p5.brush, puppeteer-core) in the user cache.
 * --from-old DIR: copy compositions, media and fonts from a previous render workspace (an older remotion
 * project that had src/clideo/ and public/clideo/) — once, without touching the source.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PLAYWRIGHT_CORE, RUNTIME_DIR } from "./animate-runtime/runtime.mjs";
import { ENGINE as DEFAULT_ENGINE, VENV, venvPython } from "./paths.mjs";

const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATE = join(SKILL_DIR, "engine", "remotion");
const PIP = ["Pillow==12.2.0", "numpy", "faster-whisper", "yt-dlp", "opencv-python-headless", "av==15.1.0"];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const ENGINE = resolve(option("--engine", DEFAULT_ENGINE));
const OLD = option("--from-old");

const run = (cmd, cmdArgs, cwd) => {
  console.log(`$ ${cmd} ${cmdArgs.join(" ")}${cwd ? `   (in ${cwd})` : ""}`);
  const r = spawnSync(cmd, cmdArgs, { cwd, stdio: "inherit" });
  if (r.status !== 0) throw new Error(`${cmd} exited with ${r.status}`);
};
const has = (cmd) => spawnSync("sh", ["-c", `command -v ${cmd}`]).status === 0;
const step = (title) => console.log(`\n== ${title}`);
// APFS clone on macOS (instant, no extra space), plain copy elsewhere
const copyTree = (src, dst) => {
  mkdirSync(dirname(dst), { recursive: true });
  if (process.platform === "darwin" && spawnSync("cp", ["-c", "-R", src, dst]).status === 0) return;
  cpSync(src, dst, { recursive: true });
};

step("Prerequisites");
for (const bin of ["ffmpeg", "node", "npm", "npx", "python3"]) {
  if (!has(bin)) throw new Error(`Missing ${bin}. Install it first (macOS: brew install ${bin === "npx" || bin === "npm" ? "node" : bin}).`);
}
console.log("ffmpeg, node, npm, npx, python3: ok");

step(`Engine workspace ${ENGINE}`);
mkdirSync(join(ENGINE, "src"), { recursive: true });
mkdirSync(join(ENGINE, "public"), { recursive: true });
const pkgNew = readFileSync(join(TEMPLATE, "package.json"), "utf8");
const pkgPath = join(ENGINE, "package.json");
const pkgChanged = !existsSync(pkgPath) || readFileSync(pkgPath, "utf8") !== pkgNew;
writeFileSync(pkgPath, pkgNew);
cpSync(join(TEMPLATE, "tsconfig.json"), join(ENGINE, "tsconfig.json"));
const target = join(ENGINE, "src", "clideo");
const keepDirs = ["projects", "fonts"].filter((d) => existsSync(join(target, d)));
const keep = keepDirs.length ? mkdtempSync(join(tmpdir(), "clideo-keep-")) : null;
for (const d of keepDirs) cpSync(join(target, d), join(keep, d), { recursive: true });
// Files of your own beside CLIdeo's (a component a project imports) survive the refresh too
const tree = (dir, under = "") => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tree(join(dir, e.name), join(under, e.name)) : [join(under, e.name)])) : []);
const shipped = new Set(tree(join(TEMPLATE, "clideo")));
const own = tree(target).filter((f) => !shipped.has(f) && !["projects", "fonts"].includes(f.split(sep)[0]) && !f.endsWith(".DS_Store"));
const ownFiles = own.map((f) => [f, readFileSync(join(target, f))]);
rmSync(target, { recursive: true, force: true });
cpSync(join(TEMPLATE, "clideo"), target, { recursive: true });
rmSync(join(ENGINE, "src", "compat"), { recursive: true, force: true });
cpSync(join(TEMPLATE, "compat"), join(ENGINE, "src", "compat"), { recursive: true });
for (const d of keepDirs) {
  if (d === "fonts") { for (const f of readdirSync(join(keep, d))) if (f.endsWith(".woff2")) cpSync(join(keep, d, f), join(target, d, f)); }
  else { rmSync(join(target, d), { recursive: true, force: true }); cpSync(join(keep, d), join(target, d), { recursive: true }); }
}
if (keep) rmSync(keep, { recursive: true, force: true }); // only here, once everything is back in place
for (const [f, body] of ownFiles) {
  mkdirSync(dirname(join(target, f)), { recursive: true });
  writeFileSync(join(target, f), body);
}
if (own.length) console.log(`kept your own files: ${own.join(", ")}`);
if (keepDirs.includes("projects")) console.log("kept src/clideo/projects/");
if (OLD) {
  const oldRoot = resolve(OLD);
  for (const [from, to] of [["src/clideo/projects", "src/clideo/projects"], ["public/clideo", "public/clideo"], ["public/fonts-local", "public/fonts-local"]]) {
    const s = join(oldRoot, from), d = join(ENGINE, to);
    if (!existsSync(s)) continue;
    if (from.endsWith("projects")) { for (const f of readdirSync(s)) if (f === "index.ts" || !existsSync(join(d, f))) cpSync(join(s, f), join(d, f), { recursive: true }); console.log(`compositions (and their registry index.ts) from ${s}`); }
    else if (!existsSync(d)) { copyTree(s, d); console.log(`${to} from ${s}`); }
  }
}
if (pkgChanged || !existsSync(join(ENGINE, "node_modules", "hyperframes"))) {
  if (flag("--skip-npm")) console.log("--skip-npm: dependencies NOT installed");
  else run("npm", ["install", "--no-audit", "--no-fund", "--silent"], ENGINE); // also prunes packages an older workspace installed
} else console.log("dependencies up to date");

// Portable faces from Google Fonts, fetched once into src/clideo/fonts/ (the CSS API serves woff2 to a Chrome user
// agent; take the latin subset of the requested face).
const googleFont = async (label, query, file) => {
  step(label);
  const out = join(target, "fonts", file);
  if (existsSync(out)) return console.log("present");
  const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${query}&display=swap`, { headers: { "user-agent": UA } })).text();
  const latin = css.split("/*").find((b) => b.startsWith(" latin */")) || "";
  const url = latin.match(/url\((https:[^)]+\.woff2)\)/)?.[1];
  if (!url) throw new Error(`could not read the Google Fonts CSS for ${label} (offline?)`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(await (await fetch(url)).arrayBuffer()));
  console.log(`downloaded ${url}`);
};
await googleFont("Playfair Display Italic (SIL OFL 1.1, Google Fonts)", "Playfair+Display:ital,wght@1,700", "PlayfairDisplay-Italic.woff2");
await googleFont("Special Elite (Apache 2.0, Google Fonts) — typewriter b-roll", "Special+Elite", "SpecialElite-Regular.woff2");
await googleFont("Cutive Mono (SIL OFL 1.1, Google Fonts) — typewriter b-roll, the classic typewriter face", "Cutive+Mono", "CutiveMono-Regular.woff2");
await googleFont("Geist (SIL OFL 1.1, Google Fonts) — Morph UI", "Geist:wght@100..900", "Geist.woff2");
await googleFont("Geist Mono (SIL OFL 1.1, Google Fonts) — Morph UI", "Geist+Mono:wght@100..900", "GeistMono.woff2");

step("Local fonts (licensed, machine-only)");
const fontsDir = join(ENGINE, "public", "fonts-local");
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
    candidates: [join(homedir(), "Library", "Application Support", "Adobe", "CEP", "extensions", "CRIAs Captions", "fontes", "RedactionItalic-lgB8w.otf")],
  },
  // Display faces of the Spot Ink titles and punch captions (lib/displayFonts.ts): Akira (commercial, the user's own
  // licence), Big Shoulders and Bebas Neue (SIL OFL 1.1), installed in the user's or the system's font folder.
  ...["Akira-Super-Bold.otf", "Akira-Bold.otf", "BigShoulders-Black.ttf", "BebasNeue-Regular.ttf"].map((file) => ({
    out: file,
    candidates: [join(homedir(), "Library", "Fonts", file), join("/Library", "Fonts", file)],
    missing: "ImpactTitle / PunchCaptions fail to render without it",
  })),
];
for (const font of FONT_SOURCES) {
  const src = font.candidates.find((p) => existsSync(p));
  if (src) { cpSync(src, join(fontsDir, font.out)); console.log(`${font.out}: copied from ${src}`); }
  else if (existsSync(join(fontsDir, font.out))) console.log(`${font.out}: present`);
  else console.log(`${font.out}: not on this machine -> ${font.missing ?? 'use serifFont "playfair"'}; or add the file to ${fontsDir}`);
}

step(`Python venv ${VENV}`);
if (flag("--skip-pip")) console.log("--skip-pip: skipped");
else {
  if (!existsSync(venvPython)) run("python3", ["-m", "venv", VENV]);
  run(venvPython, ["-m", "pip", "install", "-q", "--upgrade", "pip"]);
  run(venvPython, ["-m", "pip", "install", "-q", ...PIP]);
}

step("Type-check");
if (existsSync(join(ENGINE, "node_modules", "typescript"))) run("npx", ["tsc", "--noEmit", "-p", "."], ENGINE);
else console.log("typescript not installed (--skip-npm?): skipped");

step("Render browser (Chrome Headless Shell, pinned by HyperFrames)");
if (flag("--skip-npm")) console.log("--skip-npm: skipped");
else if (spawnSync(process.execPath, [join(SKILL_DIR, "scripts", "clideo.mjs"), "hyperframes", "browser", "ensure"], { stdio: "inherit", env: { ...process.env, CLIDEO_ENGINE: ENGINE } }).status !== 0) console.log("not installed now: the first render tries again");

step(`Animation toolkit runtime (${PLAYWRIGHT_CORE}) -> ${RUNTIME_DIR}`);
if (flag("--skip-animate")) console.log("--skip-animate: skipped");
else if (existsSync(join(RUNTIME_DIR, "node_modules", "playwright-core", "package.json"))) console.log("playwright-core present");
else {
  mkdirSync(RUNTIME_DIR, { recursive: true });
  run("npm", ["install", "--prefix", RUNTIME_DIR, "--no-audit", "--no-fund", "--silent", PLAYWRIGHT_CORE]);
}

step("Painted storybook kit runtime (pinned p5, p5.brush, puppeteer-core)");
if (flag("--skip-paint")) console.log("--skip-paint: skipped");
else run(process.execPath, [join(SKILL_DIR, "scripts", "paint.mjs"), "install"]);

console.log(`\nReady. Render with:
  clideo render CaptionTrackVideo plan.json out.mp4      (runs in ${ENGINE})`);
