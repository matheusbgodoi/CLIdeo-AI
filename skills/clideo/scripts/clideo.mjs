#!/usr/bin/env node
/**
 * clideo — agent-first video editing toolkit (Claude Code, Codex).
 *
 * Lives inside the skill so an installed copy runs on its own:
 *   node <skill-dir>/scripts/clideo.mjs <command>      (agents; <skill-dir> holds SKILL.md)
 *   clideo <command>                                    (after npm i -g github:matheusbgodoi/CLIdeo-AI)
 *
 *   npx github:matheusbgodoi/CLIdeo-AI install        skill -> ~/.agents/skills + Claude Code/Codex links
 *   clideo style setup-three | layers | three | anime | pastel | curves | bake | vfx   isolated stylized studies
 *   clideo studio MODE | plan | queue | sheet | audit | stem | sample   production guides and checks
 *   clideo score check SCORE.json | render SCORE.json OUT_DIR [--bank DIR] | master IN.wav OUT.wav | measure FILE
 *   clideo score bank list | show NAME | fetch NAMES | index FOLDER NAME ARTICULATION KIND   recorded instruments (CC0)
 *   clideo lips WORDS.json OUT.json [--audio dry.wav] [--fps 24] [--lang pt|en]   word times to mouth shapes per frame
 *   clideo lips check LIPS.json | apply FILE.blend OBJECT LIPS.json OUT.blend [--map MAP.json]
 *   clideo setup [--engine DIR] [--from-old DIR]   engine workspace + fonts + Python venv + tsc
 *   clideo doctor [--for plan|render|transcribe|mix] [--json]   read-only dependency preflight
 *   clideo plan --words W --spec S --out P [--media M]   caption plan from word timestamps
 *   clideo check PLAN                              validate the caption timeline
 *   clideo transcribe IN OUT.json [--lang pt] [--model medium]   word timestamps (+ probability)
 *   clideo silences IN OUT.json [--db -35] [--min 0.5]          speech blocks and silence valleys
 *   clideo render COMPOSITION PLAN OUT [--frame N | --frames A-B] [--scale K] [--muted] [--crf N] [--workers N] [--entry FILE]
 *              CaptionTrackVideo or a project id; OUT is .mp4, .webm or .mov (alpha), .png or a PNG folder
 *   clideo hyperframes init|add|catalog|lint|check|snapshot|render ...   native HTML motion projects, local only
 *   clideo key IN OUT.webm [--mode green|white|black] [--start S] [--end S] [--strength K]
 *              [--no-despill] [--black-until S] [--black-strength K] [--preview PNG]
 *   clideo capture URL OUT.png [css_height] [css_width] [light]
 *   clideo sfx whoosh|impact|pop OUT.wav [--dur S] [--seed N]
 *   clideo sfx gen "PROMPT" OUT.wav [--dur S] [--influence 0-1] [--loop] [--dry-run]   ElevenLabs sound generation
 *   clideo sfxlib index DIR...|find QUERY|pick CATEGORY|stats   private catalogue of your own SFX library
 *   clideo broll-sfx screen3d|typewriter PROPS.json [--at S] [--plan AUDIO_PLAN]   sound cues for a b-roll effect
 *   clideo lut index DIR|list|apply IN OUT --look NAME [--log CAMERA]|compare   LUT library (log → Rec.709 + looks)
 *   clideo paint new DIR | render DIR [--clip --out=…]   painted storybook animation (vendored p5.brush kit)
 *   clideo beatgrid SONG [--min 90] [--max 150] [--json OUT]   tempo, first beat, bar starts (Morph UI, beat edits)
 *   clideo typewriter-pack SOURCE_DIR [--name typewriter]       a template's typewriter assets → a local pack
 *   clideo blender probe|render|encode|comp ...                 3D b-roll in Blender, transparent, on a GPU node
 *   clideo film list|new|setup|check|render|still|inspect|events|cues ...   isolated Cinetic motion, CLIdeo direction
 *   clideo noir-cut check|render|sound ...                      native 16:9 paper-cut animation, no browser
 *   clideo retention VIDEO [--words W.json] [--lang pt] [--json OUT]   content-engineering check of a finished reel
 *   clideo mix AUDIO_PLAN OUT.wav                  voice leveling + constant music + clips + SFX
 *   clideo finalize IN OUT.mp4 [lufs] [--copy-video]              -14 LUFS, yuv420p, faststart
 *   clideo sheet VIDEO OUT.png [every_n] [crop_y:crop_h]
 *   clideo animate TOOL [args...]                  drawn b-roll: the vendored animation toolkit's tools
 *              (build, still, tile, export, review, storyboard, gallery...; see references/animated-broll.md)
 *   clideo create TOOL [args...]                   create mode (references/create.md): align, retime, extend_music,
 *              frames, finish, qc, eleven_web
 *   clideo denoise IN OUT [--engine deepfilter|rnnoise] [--strength 12]   AI voice noise reduction
 *   clideo reframe IN OUT.mp4 [--platform reels] [--zoom auto]    vertical crop that follows the face and keeps it safe
 *   clideo faces VIDEO [--platform reels|tiktok|shorts|all] [--sheet OUT.jpg]   is the face in the safe zone? exit 1 when not
 *   clideo deadtime VIDEO OUT.json [--words W | --lang pt] [--render OUT.mp4]   long recording → rough cut, chapters, shorts
 *   clideo reverse start|frames|events|ink|check|render|compare ...   native reference reconstruction
 *   clideo analyze VIDEO OUTDIR                                   measured breakdown of a reference video
 *   clideo dub prepare|voice|words|mix ...                         dub an edit into another language
 *   clideo version [--check] · clideo update [vX.Y.Z]             releases (references/releases.md)
 *   clideo uninstall
 *
 * Install options: --agents-dir, --claude-dir, --codex-dir.
 * Engine workspace: $CLIDEO_ENGINE (default ~/Developer/clideo-engine); Python: $CLIDEO_VENV
 * (default ~/.cache/clideo/venv). See scripts/paths.mjs.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { animateNodePath } from "./animate-runtime/runtime.mjs";
import { ENGINE, python as clideoPython } from "./paths.mjs";
import { notice, update, version } from "./update.mjs";
import { style } from "./style.mjs";
import { studio } from "./studio.mjs";
import { lips } from "./lips.mjs";
import { doctor } from "./doctor.mjs";
import { render } from "./render.mjs";
import { native } from "./hyperframes.mjs";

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
const python = clideoPython();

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

// Create mode tools (scripts/create/): system python3 (mlx-whisper / Playwright usually live there).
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
  console.log(`\nNext: prepare the engine (render workspace + fonts + Python venv):\n  node "${join(installed, "scripts", "clideo.mjs")}" setup`);
};

const uninstall = () => {
  for (const dir of linkDirs) {
    const link = join(dir, NAME);
    if (exists(link)) rmSync(link, { recursive: true, force: true });
  }
  rmSync(installed, { recursive: true, force: true });
  console.log(`removed ${installed} and its links (the engine workspace and venv are left untouched)`);
};

const commands = {
  style: () => {
    try { style(rest); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  },
  studio: () => {
    try { studio(rest); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  },
  score: () => run(python[0], [...python.slice(1), join(skillDir, "score", "score.py"), ...rest]),
  lips: () => {
    try { lips(rest); }
    catch (error) { console.error(`lips: ${error.message}`); process.exitCode = 1; }
  },
  install,
  uninstall,
  doctor: () => { process.exitCode = doctor(rest); },
  setup: () => run(process.execPath, [script("setup.mjs"), ...rest]),
  plan: () => run(process.execPath, [script("make-plan.mjs"), ...rest]),
  check: () => run(process.execPath, [script("check-plan.mjs"), ...rest]),
  render: () => render(rest).catch((e) => { console.error(`clideo render: ${e.message}`); process.exitCode = 1; }),
  hyperframes: () => native(rest),
  key: () => run(python[0], [...python.slice(1), script("key-clip.py"), ...rest]),
  sfx: () => rest[0] === "gen"
    ? run(python[0], [...python.slice(1), script("sfx_gen.py"), ...rest.slice(1)])
    : run(python[0], [...python.slice(1), script("sfx.py"), ...rest]),
  sfxlib: () => run(python[0], [...python.slice(1), script("sfxlib.py"), ...rest]),
  motion: () => run(process.execPath, [script("motion.mjs"), ...rest]),
  film: () => run(process.execPath, [script("film.mjs"), ...rest]),
  "broll-sfx": () => run(process.execPath, [script("broll-sfx.mjs"), ...rest]),
  lut: () => run(python[0], [...python.slice(1), script("lut.py"), ...rest]),
  retention: () => run(python[0], [...python.slice(1), script("retention.py"), ...rest]),
  paint: () => run(process.execPath, [script("paint.mjs"), ...rest]),
  beatgrid: () => run(python[0], [...python.slice(1), script("beatgrid.py"), ...rest]),
  blender: () => run(process.execPath, [script("blender.mjs"), ...rest]),
  "noir-cut": () => run(process.execPath, [script("noir-cut.mjs"), ...rest]),
  "typewriter-pack": () => run(python[0], [...python.slice(1), script("typewriter-pack.py"), ...rest]),
  mix: () => run(python[0], [...python.slice(1), script("mix.py"), ...rest]),
  transcribe: () => run(python[0], [...python.slice(1), script("transcribe.py"), ...rest]),
  denoise: () => run(python[0], [...python.slice(1), script("denoise.py"), ...rest]),
  reframe: () => run(python[0], [...python.slice(1), script("reframe.py"), ...rest]),
  faces: () => run(python[0], [...python.slice(1), script("faces.py"), ...rest]),
  deadtime: () => run(python[0], [...python.slice(1), script("deadtime.py"), ...rest]),
  dub: () => run(python[0], [...python.slice(1), script("dub.py"), ...rest]),
  reverse: () => run(python[0], [...python.slice(1), script("reference.py"), ...rest]),
  analyze: () => run(python[0], [...python.slice(1), script("analyze.py"), ...rest]),
  version: () => version(rest),
  update: () => update(rest[0]).catch((e) => { console.error(`clideo update: ${e.message}`); process.exit(1); }),
  silences: () => run(python[0], [...python.slice(1), script("silences.py"), ...rest]),
  capture: () => run("bash", [script("capture-page.sh"), ...rest]),
  finalize: () => run("bash", [script("finalize.sh"), ...rest]),
  sheet: () => run("bash", [script("contact-sheet.sh"), ...rest]),
  "post-caption": () => run(process.execPath, [script("post-caption.mjs"), ...rest]),
  animate,
  create,
};

if (!["doctor", "studio", "style"].includes(command)) notice(command);
if (commands[command]) commands[command]();
else {
  console.log("usage: clideo <style|studio|score|lips|install|setup|doctor|version|update|plan|check|transcribe|silences|deadtime|denoise|reframe|faces|analyze|reverse|dub|render|hyperframes|motion|film|blender|noir-cut|key|capture|sfx|mix|finalize|sheet|post-caption|animate|create|uninstall> [args]\n(see the header of scripts/clideo.mjs in the skill)");
  process.exit(command ? 1 : 0);
}
