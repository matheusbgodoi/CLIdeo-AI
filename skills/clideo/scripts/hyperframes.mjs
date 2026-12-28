/**
 * The pinned HyperFrames CLI installed in the engine workspace, run offline-first: no telemetry, no update check, no
 * skill installation, no account. Commands that upload, bill or sign in are refused here.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ENGINE } from "./paths.mjs";

export const cli = (prefix = ENGINE) => join(prefix, "node_modules", "hyperframes", "bin", "hyperframes.mjs");
export const LOCAL_COMMANDS = ["init", "add", "catalog", "lint", "check", "snapshot", "keyframes", "render", "compare", "diff", "measure", "beats", "compositions", "timeline", "info", "docs", "doctor", "browser", "preview"];
const cache = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "clideo", "hyperframes");

export const environment = () => ({
  ...process.env,
  HYPERFRAMES_NO_TELEMETRY: "1",
  DO_NOT_TRACK: "1",
  HYPERFRAMES_NO_UPDATE_CHECK: "1",
  HYPERFRAMES_SKIP_SKILLS: "1",
  HYPERFRAMES_CONFIG_DIR: process.env.HYPERFRAMES_CONFIG_DIR || join(cache, "config"),
  HYPERFRAMES_CACHE_DIR: process.env.HYPERFRAMES_CACHE_DIR || cache,
});

export function hyperframes(args, { prefix, ...options } = {}) {
  if (!existsSync(cli(prefix))) throw new Error("HyperFrames is not installed: run clideo setup");
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 19)) throw new Error(`HyperFrames needs Node 22.19 or newer (this is ${process.versions.node})`);
  const r = spawnSync(process.execPath, [cli(prefix), ...args], { env: environment(), stdio: "inherit", ...options });
  if (r.error) throw r.error;
  return r;
}

/** `clideo hyperframes ARGS`: native HyperFrames projects (HTML compositions). */
export function native(args) {
  if (!LOCAL_COMMANDS.includes(args[0])) throw new Error(`clideo hyperframes runs local commands only: ${LOCAL_COMMANDS.join(", ")}`);
  // `add` copies its snippet to the system clipboard unless told otherwise
  const extra = args[0] === "add" && !args.includes("--clipboard") ? ["--no-clipboard"] : [];
  process.exitCode = hyperframes([...args, ...extra]).status ?? 1;
}
