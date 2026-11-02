/**
 * Where the animation toolkit (skills/clideo/animate) finds Playwright.
 * `clideo setup` installs playwright-core here; `clideo animate` puts the shim in
 * playwright/ first on NODE_PATH, so the toolkit's require("playwright") drives the
 * installed Chrome instead of a browser Playwright would have to download.
 */
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const PLAYWRIGHT_CORE = "playwright-core@1.63.0";
export const RUNTIME_DIR = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "clideo", "animate");
const SHIM_DIR = dirname(fileURLToPath(import.meta.url));

export const animateNodePath = () =>
  [SHIM_DIR, join(RUNTIME_DIR, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter);
