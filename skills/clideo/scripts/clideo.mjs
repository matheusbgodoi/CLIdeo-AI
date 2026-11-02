#!/usr/bin/env node
/**
 * clideo — agent-first video editing toolkit (Claude Code, Codex).
 *
 * Lives inside the skill so an installed copy runs on its own:
 *   node <skill-dir>/scripts/clideo.mjs <command>      (agents; <skill-dir> holds SKILL.md)
 *   clideo <command>                                    (after npm i -g github:matheusbgodoi/CLIdeo-AI)
 *
 *   npx github:matheusbgodoi/CLIdeo-AI install        skill -> ~/.agents/skills + Claude Code/Codex links
 *   clideo setup [--openmontage DIR]               engine: OpenMontage + src/clideo + fonts + tsc
 *   clideo plan --words W --spec S --out P [--media M]   caption plan from word timestamps
 *   clideo check PLAN [--openmontage DIR]          validate the caption timeline
 *   clideo render COMPOSITION PLAN OUT [remotion flags...]   e.g. CaptionTrackVideo or a project id
 *   clideo key IN OUT.webm [--mode green|white|black] [--start S] [--end S] [--strength K]
 *              [--no-despill] [--black-until S] [--black-strength K] [--preview PNG]
 *   clideo capture URL OUT.png [css_height] [css_width] [light]
 *   clideo sfx whoosh|impact|pop OUT.wav [--dur S] [--seed N]
 *   clideo mix AUDIO_PLAN OUT.wav                  voice leveling + ducked music + clips + SFX
 *   clideo finalize IN OUT.mp4 [lufs]              -14 LUFS, yuv420p, faststart
 *   clideo sheet VIDEO OUT.png [every_n] [crop_y:crop_h]
 *   clideo animate TOOL [args...]                  drawn b-roll: the vendored animation toolkit's tools
 *              (build, still, tile, export, review, storyboard, gallery...; see references/animated-broll.md)
 *   clideo create TOOL [args...]                   create mode (references/create.md): align, retime, extend_music,
 *              frames, finish, qc, eleven_web
 *   clideo uninstall
 *
 * Install options: --agents-dir, --claude-dir, --codex-dir.
 * OpenMontage: --openmontage DIR (setup, check) or $OPENMONTAGE_DIR (every command),
 * default ~/Developer/OpenMontage.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { animateNodePath } from "./animate-runtime/runtime.mjs";

const NAME = "clideo";
const SOURCE_SKILL = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [command, ...rest] = process.argv.slice(2);
const option = (name, fallback) => {
  const i = rest.indexOf(name);
  return i >= 0 && rest[i + 1] ? resolve(rest[i + 1]) : fallback;
};
const agentsDir = option("--agents-dir", join(homedir(), ".agents", "skills"));
const linkDirs = [option("--claude-dir", join(homedir(), ".claude", "skills")), option("--codex-dir", join(homedir(), ".codex", "skills"))];
const installed = join(agentsDir, NAME);
// Always the skill this CLI ships in: a repository checkout, an npx copy or an installed copy.
const skillDir = SOURCE_SKILL;
const OM = resolve(process.env.OPENMONTAGE_DIR || join(homedir(), "Developer", "OpenMontage"));
const venvPython = join(OM, ".venv", "bin", "python");
const python = existsSync(venvPython) ? [venvPython, "-I"] : ["python3", "-I"];

const exists = (p) => {
  try {
    lstatSync(p);
    return true;
  } catch {
    return false;
  }
};
// Same directory even through symlinks (macOS /var -> /private/var).
const samePath = (a, b) => {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return false;
  }
};
const run = (cmd, args, cwd, env) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd, env });
  process.exit(r.status ?? 1);
};
const script = (file) => join(skillDir, "scripts", file);

// The vendored animation toolkit (animate/, MIT, cth9191/animate) with Playwright supplied by setup.
const animate = () => {
  const [tool, ...args] = rest;
  const tools = join(skillDir, "animate", "tools");
  const file = join(tools, `${tool}.mjs`);
  if (!tool || !existsSync(file)) {
    const names = readdirSync(tools).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, -4));
    throw new Error(`usage: clideo animate <${names.join("|")}> [args]`);
  }
  run(process.execPath, [file, ...args], undefined, { ...process.env, NODE_PATH: animateNodePath() });
};

// Create mode tools (scripts/create/): system python3 (mlx-whisper / Playwright live there, not in the OpenMontage venv).
const create = () => {
  const [tool, ...args] = rest;
  const dir = join(skillDir, "scripts", "create");
  const names = readdirSync(dir).filter((f) => /\.(py|sh)$/.test(f)).map((f) => f.replace(/\.(py|sh)$/, ""));
  if (!tool || !names.includes(tool)) throw new Error(`usage: clideo create <${names.join("|")}> [args]`);
  const py = join(dir, `${tool}.py`);
  if (existsSync(py)) run("python3", [py, ...args]);
  else run("bash", [join(dir, `${tool}.sh`), ...args]);
};

const install = () => {
  if (samePath(SOURCE_SKILL, installed)) {
    console.log(`already installed at ${installed}; to update, run install from the repository or npx github:matheusbgodoi/CLIdeo-AI install`);
    return;
  }
  mkdirSync(agentsDir, { recursive: true });
  rmSync(installed, { recursive: true, force: true });
  cpSync(SOURCE_SKILL, installed, { recursive: true });
  console.log(`skill   -> ${installed}`);
  for (const dir of linkDirs) {
    mkdirSync(dir, { recursive: true });
    const link = join(dir, NAME);
    if (exists(link)) rmSync(link, { recursive: true, force: true });
    symlinkSync(installed, link);
    console.log(`link    -> ${link}`);
  }
  console.log(`\nNext: prepare the engine (OpenMontage + Remotion entry + fonts):\n  node "${join(installed, "scripts", "clideo.mjs")}" setup`);
};

const uninstall = () => {
  for (const dir of linkDirs) {
    const link = join(dir, NAME);
    if (exists(link)) rmSync(link, { recursive: true, force: true });
  }
  rmSync(installed, { recursive: true, force: true });
  console.log(`removed ${installed} and its links (OpenMontage is left untouched)`);
};

const commands = {
  install,
  uninstall,
  setup: () => run(process.execPath, [script("setup.mjs"), ...rest]),
  plan: () => run(process.execPath, [script("make-plan.mjs"), ...rest]),
  check: () => run(process.execPath, [script("check-plan.mjs"), ...rest]),
  render: () => {
    const [composition, plan, out, ...flags] = rest;
    if (!composition || !plan || !out) throw new Error("usage: clideo render COMPOSITION PLAN OUT [flags]");
    run("npx", ["remotion", "render", "src/clideo/index.ts", composition, resolve(out), `--props=${resolve(plan)}`, ...flags], join(OM, "remotion-composer"));
  },
  key: () => run(python[0], [...python.slice(1), script("key-clip.py"), ...rest]),
  sfx: () => run(python[0], [...python.slice(1), script("sfx.py"), ...rest]),
  mix: () => run(python[0], [...python.slice(1), script("mix.py"), ...rest]),
  capture: () => run("bash", [script("capture-page.sh"), ...rest]),
  finalize: () => run("bash", [script("finalize.sh"), ...rest]),
  sheet: () => run("bash", [script("contact-sheet.sh"), ...rest]),
  "post-caption": () => run(process.execPath, [script("post-caption.mjs"), ...rest]),
  animate,
  create,
};

if (commands[command]) commands[command]();
else {
  console.log("usage: clideo <install|setup|plan|check|render|key|capture|sfx|mix|finalize|sheet|post-caption|animate|create|uninstall> [args]\n(see the header of scripts/clideo.mjs in the skill)");
  process.exit(command ? 1 : 0);
}
