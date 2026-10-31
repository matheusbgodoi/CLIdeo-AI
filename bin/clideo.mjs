#!/usr/bin/env node
/**
 * clideo — agent-first video editing toolkit (Claude Code, Codex).
 *
 *   npx github:matheusbgodoi/clideo install        skill -> ~/.agents/skills + Claude Code/Codex links
 *   clideo setup [--openmontage DIR]               engine: OpenMontage + src/clideo + fonts + tsc
 *   clideo plan --words W --spec S --out P [--media M]   caption plan from word timestamps
 *   clideo check PLAN                              validate the caption timeline
 *   clideo render COMPOSITION PLAN OUT [remotion flags...]   e.g. CaptionTrackVideo or a project id
 *   clideo key IN OUT.webm [--mode green|white|black] [--start S] [--black-until S] [--preview PNG]
 *   clideo capture URL OUT.png [css_height] [css_width] [light]
 *   clideo sfx whoosh|impact|pop OUT.wav [--dur S] [--seed N]
 *   clideo mix AUDIO_PLAN OUT.wav                  voice leveling + ducked music + clips + SFX
 *   clideo finalize IN OUT.mp4 [lufs]              -14 LUFS, yuv420p, faststart
 *   clideo sheet VIDEO OUT.png [every_n] [crop_y:crop_h]
 *   clideo uninstall
 *
 * Install options: --agents-dir, --claude-dir, --codex-dir.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NAME = "clideo";
const REPO_SKILL = resolve(dirname(fileURLToPath(import.meta.url)), "..", "skills", NAME);
const [command, ...rest] = process.argv.slice(2);
const option = (name, fallback) => {
  const i = rest.indexOf(name);
  return i >= 0 && rest[i + 1] ? resolve(rest[i + 1]) : fallback;
};
const agentsDir = option("--agents-dir", join(homedir(), ".agents", "skills"));
const linkDirs = [option("--claude-dir", join(homedir(), ".claude", "skills")), option("--codex-dir", join(homedir(), ".codex", "skills"))];
const installed = join(agentsDir, NAME);
const skillDir = existsSync(join(installed, "SKILL.md")) ? installed : REPO_SKILL;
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
const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd });
  process.exit(r.status ?? 1);
};
const script = (file) => join(skillDir, "scripts", file);

const install = () => {
  mkdirSync(agentsDir, { recursive: true });
  rmSync(installed, { recursive: true, force: true });
  cpSync(REPO_SKILL, installed, { recursive: true });
  console.log(`skill   -> ${installed}`);
  for (const dir of linkDirs) {
    mkdirSync(dir, { recursive: true });
    const link = join(dir, NAME);
    if (exists(link)) rmSync(link, { recursive: true, force: true });
    symlinkSync(installed, link);
    console.log(`link    -> ${link}`);
  }
  console.log(`\nNext: prepare the engine (OpenMontage + Remotion entry + fonts):\n  node "${join(installed, "scripts", "setup.mjs")}"`);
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
};

if (commands[command]) commands[command]();
else {
  console.log("usage: clideo <install|setup|plan|check|render|key|capture|sfx|mix|finalize|sheet|uninstall> [args]\n(see the header of bin/clideo.mjs)");
  process.exit(command ? 1 : 0);
}
