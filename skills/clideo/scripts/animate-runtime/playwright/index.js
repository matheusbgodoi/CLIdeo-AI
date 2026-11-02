// Stand-in for the "playwright" package: playwright-core driving an installed Chrome/Chromium
// ($CHROME_BIN first). Loaded only by `clideo animate` (see ../runtime.mjs).
const { existsSync } = require("node:fs");
const { execSync } = require("node:child_process");

let core;
try {
  core = require("playwright-core");
} catch {
  throw new Error("playwright-core is missing: run `clideo setup --skip-make --skip-pip` (installs it for the animation tools)");
}

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ];
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    try {
      candidates.push(execSync(`command -v ${name}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim());
    } catch {}
  }
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error("No Chrome/Chromium found: install Google Chrome or set CHROME_BIN");
  return found;
}

const launch = core.chromium.launch.bind(core.chromium);
core.chromium.launch = (options = {}) => launch({ executablePath: findChrome(), ...options });
module.exports = core;
