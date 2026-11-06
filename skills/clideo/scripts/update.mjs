/**
 * Versions and updates. Releases are GitHub releases of the repository (tags vX.Y.Z, notes = the CHANGELOG section).
 *
 *   clideo version            the installed version
 *   clideo version --check    compare with the latest release (network, ~1 s) and say what to do
 *   clideo update [vX.Y.Z]    install the latest (or that) release, then refresh the engine (setup --skip-pip)
 *
 * Every other command prints a one-line notice when the daily background check found a newer release
 * (cache: ~/.cache/clideo/update-check.json). Opt out: CLIDEO_NO_UPDATE_CHECK=1. Opt in to applying releases
 * without asking: CLIDEO_AUTO_UPDATE=1 (off by default: an update in the middle of someone's work is a surprise).
 */
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = "matheusbgodoi/CLIdeo-AI";
const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "clideo", "update-check.json");
const DAY = 24 * 3600 * 1000;

export const localVersion = () => readFileSync(join(SKILL_DIR, "VERSION"), "utf8").trim();
const parse = (v) => String(v).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
export const newer = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const readCache = () => { try { return JSON.parse(readFileSync(CACHE, "utf8")); } catch { return null; } };

export async function latestRelease() {
  const endpoint = `repos/${REPO}/releases/latest`;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 4000);
  let release;
  try {
    const r = await fetch(`https://api.github.com/${endpoint}`, { headers: { accept: "application/vnd.github+json", "user-agent": "clideo" }, signal: ctrl.signal });
    if (r.ok) release = await r.json();
  } catch {} finally { clearTimeout(timer); }
  // GitHub hides private repositories behind 404. Let gh use its existing credentials; never read tokens.
  if (!release) {
    const result = spawnSync("gh", ["api", "--hostname", "github.com", endpoint], {
      encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 4000, maxBuffer: 1024 * 1024,
      env: { ...process.env, GH_PROMPT_DISABLED: "1" },
    });
    if (result.error || result.status !== 0) return null;
    try { release = JSON.parse(result.stdout); } catch { return null; }
  }
  if (!release || typeof release.tag_name !== "string" || !release.tag_name || typeof release.html_url !== "string") return null;
  const out = { tag: release.tag_name, url: release.html_url,
    notes: typeof release.body === "string" ? release.body.slice(0, 4000) : "", checkedAt: Date.now() };
  try {
    mkdirSync(dirname(CACHE), { recursive: true });
    if (existsSync(CACHE)) chmodSync(CACHE, 0o600);
    writeFileSync(CACHE, JSON.stringify(out), { mode: 0o600 });
  } catch {} // Cache failures must not hide a successfully discovered release.
  return out;
}

/** Called before every command: never blocks, never fails. */
export function notice(command) {
  if (process.env.CLIDEO_NO_UPDATE_CHECK || ["version", "update", "install", "uninstall"].includes(command)) return;
  const c = readCache();
  if (!c || Date.now() - (c.checkedAt || 0) > DAY) {   // refresh in a detached child; this run uses what is cached
    try { spawn(process.execPath, [fileURLToPath(import.meta.url), "--refresh"], { detached: true, stdio: "ignore" }).unref(); } catch {}
  }
  if (c?.tag && newer(c.tag, localVersion())) {
    if (process.env.CLIDEO_AUTO_UPDATE === "1") { update(c.tag).catch(() => {}); return; }
    console.error(`CLIdeo ${c.tag} is available (installed ${localVersion()}) — run \`clideo update\` (notes: ${c.url})`);
  }
}

export async function version(args) {
  const v = localVersion();
  if (!args.includes("--check")) { console.log(v); return; }
  const r = await latestRelease();
  if (!r) { console.log(`${v} (could not check GitHub releases; verify network and repository access with gh auth status)`); return; }
  if (newer(r.tag, v)) console.log(`${v} installed — ${r.tag} available: run \`clideo update\`\n${r.url}\n\n${r.notes}`);
  else console.log(`${v} — up to date (latest release ${r.tag})`);
}

/**
 * Which release `clideo update` installs: the one asked for; else the latest release read from GitHub now
 * (the background cache can be days old), the cache only when GitHub cannot be reached; never one older than
 * or equal to the installed version unless asked for explicitly (null = nothing to do).
 */
export function updateTarget({ asked, latest, cached, installed }) {
  if (asked) return asked.startsWith("v") ? asked : `v${asked}`;
  const tag = latest?.tag || cached?.tag;
  return tag && newer(tag, installed) ? tag : null;
}

export async function update(tag) {
  const run = (cmd, a) => { console.log(`$ ${cmd} ${a.join(" ")}`); const r = spawnSync(cmd, a, { stdio: "inherit" }); if (r.status !== 0) throw new Error(`${cmd} exited with ${r.status}`); };
  const latest = tag ? null : await latestRelease();
  const target = updateTarget({ asked: tag, latest, cached: readCache(), installed: localVersion() });
  if (!target && !latest?.tag) throw new Error("Could not determine the latest release; verify network and repository access with gh auth status.");
  if (!target) { console.log(`${localVersion()} — up to date`); return; }
  run("npx", ["-y", `github:${REPO}#${target}`, "install"]);
  const installed = join(process.env.CLIDEO_AGENTS_DIR || join(homedir(), ".agents", "skills"), "clideo", "scripts", "clideo.mjs");
  if (existsSync(installed)) run(process.execPath, [installed, "setup", "--skip-pip"]);
  console.log("updated — new sessions of your agent load the new skill");
}

if (process.argv[2] === "--refresh") await latestRelease();
