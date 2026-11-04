#!/usr/bin/env node
/** Approved Noir Cut native renderer: no browser or shared-engine setup required. */
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const STYLE = resolve(dirname(fileURLToPath(import.meta.url)), "../experiments/noir-cut");
const REQUIREMENTS = join(STYLE, "requirements-local.txt");
const PYTHON = process.env.CLIDEO_NOIR_PYTHON || "python3";
const USAGE = `Noir Cut — native 16:9 paper-cut animation, 24 fps
clideo noir-cut check
clideo noir-cut render --out FILE [--scene title|demo|story|pulse] [--word TEXT]
                      [--width 1920] [--frames N] [--still SECONDS]
clideo noir-cut sound --out DIR [--scene title|demo|story|pulse] [--seed N]
                     [--duration SECONDS (title only)]

render writes a silent H.264 MP4, or a PNG with --still.
sound writes 48 kHz stereo full, SFX-only and bed WAVs plus cue JSON.
The demo soundtrack uses its fixed seed (no --seed option).
Runtime: CLIDEO_NOIR_PYTHON (default python3), CLIDEO_NOIR_FONT (Montserrat Black).
Pinned packages: ${REQUIREMENTS}
Style, provenance and mux workflow: references/noir-cut.md`;

// Inspect the same interpreter and font the renderer uses; never install packages automatically.
const PREFLIGHT = `import gzip, importlib, json, sys
from pathlib import Path
visual = sys.argv[1] == 'visual'
style = Path(sys.argv[2])
sys.path.insert(0, str(style))
required = {'numpy': 'numpy'}
if visual: required.update({'Pillow': 'PIL', 'opencv-python-headless': 'cv2'})
versions = {}; errors = []
for package, module in required.items():
    try: versions[package] = importlib.import_module(module).__version__
    except Exception as error: errors.append(f'{package}: {error}')
if errors:
    print('Missing or unusable Noir Cut packages:\\n' + '\\n'.join(errors), file=sys.stderr)
    print(f'Install using: {sys.executable} -m pip install -r "{style / "requirements-local.txt"}"', file=sys.stderr)
    sys.exit(1)
report = {'python': sys.executable, 'packages': versions}
if visual:
    from kit import FONT
    from PIL import ImageFont
    try: ImageFont.truetype(str(FONT), 180)
    except Exception as error:
        print(f'Cannot load Noir Cut font {FONT}: {error}. Set CLIDEO_NOIR_FONT to Montserrat-Black.ttf.', file=sys.stderr)
        sys.exit(1)
    report['font'] = str(FONT)
    try:
        with gzip.open(style / 'motion-profile.json.gz', 'rt') as file: motion = json.load(file)
        if [pose['frame'] for pose in motion['poses']] != list(range(0, 125, 2)):
            raise ValueError('motion profile must contain all 63 poses from frame 0 through 124')
        with gzip.open(style / 'typography-poses.json.gz', 'rt') as file: title = json.load(file)
        if not all(str(frame) in title['frames'] for frame in range(122, 341)):
            raise ValueError('typography profile must contain frames 122 through 340')
    except Exception as error:
        print(f'Invalid packaged Noir Cut vector profile: {error}', file=sys.stderr)
        sys.exit(1)
    report['profiles'] = '63 motion poses, 219 typography frames'
print(json.dumps(report))
`;

function preflight(visual) {
  const result = spawnSync(PYTHON, ["-c", PREFLIGHT, visual ? "visual" : "sound", STYLE], {
    encoding: "utf8",
  });
  if (result.error) throw new Error(`Cannot run ${PYTHON}: ${result.error.message}. Set CLIDEO_NOIR_PYTHON to a Python interpreter.`);
  if (result.status !== 0) {
    throw new Error(result.stderr.trim());
  }
  return JSON.parse(result.stdout);
}

function requireBinary(command, args = ["-version"]) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.error || result.status !== 0) throw new Error(`Noir Cut requires ${command} on PATH: ${result.error?.message || result.stderr.trim()}`);
  return result.stdout;
}

function runPython(script, args) {
  const result = spawnSync(PYTHON, [join(STYLE, script), ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

function sound(args) {
  const { values } = parseArgs({ args, options: {
    scene: { type: "string", default: "title" }, out: { type: "string" },
    seed: { type: "string" }, duration: { type: "string" },
  } });
  const scripts = { title: "sound.py", demo: "sound_usecases.py", story: "sound_story.py", pulse: "sound_pulse.py" };
  if (!Object.hasOwn(scripts, values.scene)) throw new Error("sound --scene must be title, demo, story or pulse");
  if (!values.out) throw new Error("sound requires --out DIR");
  if (values.seed !== undefined && values.scene === "demo") throw new Error("sound --scene demo uses a fixed seed; omit --seed");
  if (values.duration !== undefined && values.scene !== "title") throw new Error("sound --duration applies only to --scene title");
  const flags = ["--out", values.out];
  for (const name of ["seed", "duration"]) if (values[name] !== undefined) flags.push(`--${name}`, values[name]);
  preflight(false);
  runPython(scripts[values.scene], flags);
}

function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === "--help" || args.includes("--help")) return console.log(USAGE);
  if (command === "sound") return sound(args);
  if (command !== "check" && command !== "render") throw new Error(USAGE);
  if (command === "check" && args.length) throw new Error("noir-cut check takes no flags");
  const runtime = preflight(true);
  const encoders = requireBinary("ffmpeg", ["-hide_banner", "-encoders"]);
  if (!encoders.includes("libx264")) throw new Error("Noir Cut requires an FFmpeg build with the libx264 encoder");
  if (command === "check") {
    requireBinary("ffprobe");
    return console.log(JSON.stringify({ ...runtime, ffmpeg: "libx264", ffprobe: "available", requirements: REQUIREMENTS }, null, 2));
  }
  runPython("render.py", args);
}

try { main(); }
catch (error) { console.error(`clideo noir-cut: ${error.message}`); process.exitCode = 1; }
