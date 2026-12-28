#!/usr/bin/env node
/** Read-only dependency preflight. Never installs, renders, opens browsers or downloads models. */
import { spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, readFileSync, statSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ENGINE, venvPython } from "./paths.mjs";

const USAGE = "usage: clideo doctor [--for plan|render|transcribe|mix] [--media] [--transcriber faster|mlx] [--json]";

function executable(name) {
  const candidates = name.includes("/") ? [name]
    : (process.env.PATH || "").split(delimiter).filter(Boolean).map((directory) => join(directory, name));
  return candidates.find((path) => {
    try { accessSync(path, constants.X_OK); return statSync(path).isFile(); } catch { return false; }
  });
}

function isFile(path) {
  try { return statSync(path).isFile(); } catch { return false; }
}

export function inspectDependencies({ workflow = "plan", media = false, transcriber = "faster" } = {}) {
  const checks = [];
  const check = (id, ok, message, hint) => checks.push({ id, status: ok ? "ok" : "error", message, ...(!ok && { hint }) });
  const major = Number(process.versions.node.split(".")[0]);
  check("node", major >= 18, `Node ${process.versions.node}`, "Use Node.js 18 or newer, as required by CLIdeo.");
  const scripts = dirname(fileURLToPath(import.meta.url));
  const entry = { plan: "make-plan.mjs", render: "clideo.mjs", transcribe: "transcribe.py", mix: "mix.py" }[workflow];
  check("workflow-script", isFile(join(scripts, entry)), "Selected workflow script is installed.", "Repair the CLIdeo installation; preserve projects and media.");
  if (workflow === "render") {
    const minor = Number(process.versions.node.split(".")[1]);
    check("node-render", major > 22 || (major === 22 && minor >= 19), "Node can run HyperFrames.", "Rendering needs Node.js 22.19 or newer.");
    for (const name of ["ffmpeg", "ffprobe"]) check(`${name}-path`, !!executable(name), `${name} is on PATH.`, `Install ${name} or correct PATH. No command or download was attempted.`);
    check("render-entry", isFile(join(ENGINE, "src/clideo/index.ts")), "Render entry is available.", "Check CLIDEO_ENGINE and run clideo setup only when the workspace is safe to update.");
    check("frame-api", isFile(join(ENGINE, "src/compat/remotion.tsx")), "CLIdeo's frame API is installed.", "This workspace predates the HyperFrames renderer. Run clideo setup when it is safe to update.");
    check("hyperframes-cli", isFile(join(ENGINE, "node_modules/hyperframes/bin/hyperframes.mjs")), "Local HyperFrames CLI is available.", "Install the workspace's pinned dependencies with clideo setup; do not rely on an npx download during render.");
    let valid = false;
    try { const data = JSON.parse(readFileSync(join(ENGINE, "package.json"), "utf8")); valid = !!data && typeof data === "object" && !Array.isArray(data); } catch {}
    check("engine-package", valid, "Render workspace package.json is readable.", "Check CLIDEO_ENGINE and its package.json before setup.");
  }
  const binaries = workflow === "transcribe" ? ["ffmpeg"] : workflow === "mix" ? ["ffmpeg", "ffprobe"] : media ? ["ffprobe"] : [];
  for (const name of binaries) {
    const path = executable(name);
    const probe = path && spawnSync(path, ["-version"], { encoding: "utf8", timeout: 5000, maxBuffer: 65536 });
    check(name, !!probe && !probe.error && probe.status === 0, `${name} can start locally.`, `Install ${name} or correct PATH. No installation was attempted.`);
  }
  if (["transcribe", "mix"].includes(workflow)) {
    const path = executable(existsSync(venvPython) ? venvPython : "python3");
    const module = transcriber === "mlx" ? "mlx_whisper" : "faster_whisper";
    const probeCode = workflow === "transcribe"
      ? `import importlib.util,json,sys; print(json.dumps({"python":sys.version_info.major == 3,"backend":importlib.util.find_spec("${module}") is not None}))`
      : 'import json,sys; print(json.dumps({"python":sys.version_info.major == 3}))';
    const probe = path && spawnSync(path, ["-I", "-c", probeCode], { encoding: "utf8", timeout: 5000, maxBuffer: 65536 });
    let result;
    try { if (probe && !probe.error && probe.status === 0) result = JSON.parse(probe.stdout); } catch {}
    check("python", result?.python === true, "Selected Python interpreter can start in isolated mode.", "Check CLIDEO_VENV or install Python 3. A broken existing venv is not bypassed.");
    if (workflow === "transcribe") {
      check(`transcriber:${transcriber}`, result?.backend === true, `${module} is discoverable in the selected Python environment.`, `Install the selected ${module} backend in the CLIdeo environment. This check does not download or load a model.`);
    }
  }
  return { schemaVersion: 1, workflow, ...(workflow === "transcribe" && { transcriber }),
    ok: checks.every((c) => c.status === "ok"), checks,
    limits: ["Dependency preflight only; does not validate project inputs, model weights, GPU availability, fonts or browser authorization.",
      "No setup, render, browser, update check or model download was performed."] };
}

export function doctor(args) {
  const options = { workflow: "plan", media: false, transcriber: "faster" };
  let json = false;
  const fail = () => { console.error(USAGE); return 2; };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--json") json = true;
    else if (args[i] === "--media") options.media = true;
    else if (args[i] === "--for") { options.workflow = args[++i]; if (!["plan", "render", "transcribe", "mix"].includes(options.workflow)) return fail(); }
    else if (args[i] === "--transcriber") { options.transcriber = args[++i]; if (!["faster", "mlx"].includes(options.transcriber)) return fail(); }
    else if (["--help", "-h"].includes(args[i])) { console.log(USAGE); return 0; }
    else return fail();
  }
  const report = inspectDependencies(options);
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    for (const check of report.checks) console.log(`${check.status.toUpperCase()} ${check.id}: ${check.message}${check.hint ? ` ${check.hint}` : ""}`);
    console.log(report.ok ? `Ready for ${report.workflow} dependency checks; project inputs still need validation.` : "Preflight failed. Resolve the listed dependencies before the selected workflow.");
  }
  return report.ok ? 0 : 1;
}
