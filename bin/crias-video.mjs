#!/usr/bin/env node
/**
 * crias-video installer.
 *
 *   npx github:matheusbgodoi/crias-video-skill install   # skill -> ~/.agents/skills + links for Claude Code and Codex
 *   npx github:matheusbgodoi/crias-video-skill setup     # engine: OpenMontage + src/crias + fonts (args pass through)
 *   npx github:matheusbgodoi/crias-video-skill uninstall
 *
 * Options for install: --agents-dir <dir> (default ~/.agents/skills),
 * --claude-dir <dir> (default ~/.claude/skills), --codex-dir <dir> (default ~/.codex/skills).
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NAME = "crias-video";
const REPO_SKILL = resolve(dirname(fileURLToPath(import.meta.url)), "..", "skills", NAME);
const [command, ...rest] = process.argv.slice(2);
const option = (name, fallback) => {
  const i = rest.indexOf(name);
  return i >= 0 && rest[i + 1] ? resolve(rest[i + 1]) : fallback;
};
const agentsDir = option("--agents-dir", join(homedir(), ".agents", "skills"));
const linkDirs = [option("--claude-dir", join(homedir(), ".claude", "skills")), option("--codex-dir", join(homedir(), ".codex", "skills"))];
const installed = join(agentsDir, NAME);

const exists = (p) => {
  try {
    lstatSync(p);
    return true;
  } catch {
    return false;
  }
};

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

const setup = () => {
  const script = existsSync(join(installed, "scripts", "setup.mjs"))
    ? join(installed, "scripts", "setup.mjs")
    : join(REPO_SKILL, "scripts", "setup.mjs");
  const r = spawnSync(process.execPath, [script, ...rest], { stdio: "inherit" });
  process.exit(r.status ?? 1);
};

if (command === "install") install();
else if (command === "uninstall") uninstall();
else if (command === "setup") setup();
else {
  console.log("usage: crias-video <install|setup|uninstall> [options]");
  process.exit(command ? 1 : 0);
}
