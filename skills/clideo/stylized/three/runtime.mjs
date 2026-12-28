import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("./", import.meta.url));
const cache = process.env.XDG_CACHE_HOME || join(homedir(), ".cache");
const key = createHash("sha256")
  .update(readFileSync(join(source, "package-lock.json")))
  .digest("hex")
  .slice(0, 16);
const prefix = join(cache, "clideo", "parallax", key);
export const runtime = resolve(process.env.CLIDEO_THREE_RUNTIME || prefix);

function setupThree() {
  if (process.env.CLIDEO_THREE_RUNTIME)
    throw new Error("Unset CLIDEO_THREE_RUNTIME to install into the managed cache");
  mkdirSync(prefix, { recursive: true });
  for (const name of ["package.json", "package-lock.json"]) {
    copyFileSync(join(source, name), join(prefix, name));
  }
  const result = spawnSync("npm", ["ci", "--no-audit", "--no-fund"], {
    cwd: prefix,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0 || !existsSync(join(prefix, "node_modules", "three"))) {
    throw result.error || new Error("Three.js runtime setup failed");
  }
  console.log(prefix);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) setupThree();
