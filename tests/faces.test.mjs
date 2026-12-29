// node --test tests/*.test.mjs — is the face in the safe zone (scripts/faces.py), and reframe on real pixels.
// The faces are drawn by tests/face_scene.py and found by the real detector; decision tests use hand-made detections.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";
import { checkStageFaces } from "../skills/clideo/scripts/stage-faces.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills", "clideo", "scripts");
const LIB = join(ROOT, "skills", "clideo", "engine", "remotion", "clideo", "lib");
const [PY, ...PY_ARGS] = python();
const env = { ...process.env, CLIDEO_THREADS: "2" };
const py = (...args) => spawnSync(PY, [...PY_ARGS, ...args], { encoding: "utf8", env });
const hasNumpy = py("-c", "import numpy").status === 0;
const skip = hasNumpy ? false : "numpy missing (run clideo setup)";
// the detector is a 232 KB download the first time: without it (offline) only the tests on pixels are skipped
const hasModel = hasNumpy && spawnSync("ffmpeg", ["-version"]).status === 0
  && py("-c", `import sys; sys.path.insert(0, ${JSON.stringify(SCRIPTS)}); import cv2, facelib; facelib.ensure_model()`).status === 0;
const skipPixels = hasModel ? false : "needs ffmpeg, opencv and the YuNet model";
const tmp = mkdtempSync(join(tmpdir(), "clideo-faces-"));

const FPS = 30, STEP = 6;
const box = (top, bottom, centre = 540, extra = {}) => {
  const h = bottom - top, w = h / 1.25;
  return { box: [centre - w / 2, top, w, h], eyes: [[centre - w / 5, top + 0.42 * h], [centre + w / 5, top + 0.42 * h]], score: 0.9, ...extra };
};
/** Samples of a 1080x1920 video every 0.2 s. */
const detections = (seconds, facesAt, more = {}) => ({
  width: 1080, height: 1920, fps: `${FPS}/1`, frames: seconds * FPS, ...more,
  samples: Array.from({ length: Math.ceil(seconds * FPS / STEP) }, (_, i) => ({ frame: i * STEP, faces: facesAt((i * STEP) / FPS) })),
});
let count = 0;
const faces = (det, ...flags) => {
  const file = join(tmp, `det-${count++}.json`);
  writeFileSync(file, JSON.stringify(det));
  const r = py(join(SCRIPTS, "faces.py"), "--detections", file, "--every", "0.2", ...flags);
  assert.ok([0, 1].includes(r.status), r.stderr);
  return { status: r.status, report: JSON.parse(r.stdout), stderr: r.stderr };
};
const SAFE = box(450, 850);

test("the Python zones are the engine's presets", { skip }, () => {
  const source = readFileSync(join(LIB, "safeZones.ts"), "utf8");
  const zones = JSON.parse(py("-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(SCRIPTS)}); import facelib; print(json.dumps(facelib.ZONES))`).stdout);
  for (const [name, preset] of [["reels", '"instagram-reels"'], ["tiktok", "tiktok"], ["shorts", '"youtube-shorts"'], ["all", '"all-platforms"']]) {
    const body = source.slice(source.indexOf(`  ${preset}: {`)).split("}")[0];
    const value = (key) => {
      const raw = body.match(new RegExp(`${key}: ([^,]+),`))[1];
      return raw === "true" ? true : raw === "false" ? false : Number(raw.replace("REF_W - SIDE_MARGIN", "1032").replace("SIDE_MARGIN", "48"));
    };
    assert.deepEqual(zones[name], { top: value("top"), bottom: value("bottom"), left: value("left"), right: value("right"), rail_top: value("railTop"), rail_left: value("railLeft"), sides: value("sidesDead") }, name);
  }
});

test("a safe face passes; each way of being unsafe is a span with its reason and a fix", { skip }, () => {
  assert.equal(faces(detections(4, () => [SAFE])).status, 0);
  const bad = (face, ...flags) => {
    const { status, report, stderr } = faces(detections(6, (t) => [t >= 2 && t < 4 ? face : SAFE]), ...flags);
    assert.equal(status, 1);
    assert.equal(report.spans.length, 1);
    const [span] = report.spans;
    assert.ok(Math.abs(span.start - 2) < 0.05 && Math.abs(span.end - 4) < 0.05, `${span.start}-${span.end}`);
    assert.match(stderr, /UNSAFE 2\.00-4\.00 s/);
    return span;
  };
  const high = bad(box(330, 610));
  assert.deepEqual(Object.keys(high.problems), ["top"]);
  assert.ok(high.fix.zoom > 1.1, "a punch-in moves the face down");
  // the suggested crop really makes that face safe
  const { x, y, w, h } = high.fix.crop, k = 1920 / h, [bx, by, bw, bh] = box(330, 610).box;
  assert.ok(Math.abs(w / h - 9 / 16) < 0.01);
  const fixed = { box: [(bx - x) * k, (by - y) * k, bw * k, bh * k], score: 0.9 };
  assert.equal(faces(detections(2, () => [fixed])).status, 0);

  assert.deepEqual(Object.keys(bad(box(600, 1000)).problems), ["captions"]);
  assert.equal(faces(detections(3, () => [box(600, 1000)]), "--captions", "none").status, 0, "no captions, nothing to cover it");
  const close = bad(box(300, 1100));
  assert.deepEqual(Object.keys(close.problems).sort(), ["captions", "top"]);
  assert.ok(close.fix.scale < 0.7 && !close.fix.crop, "too large: a crop cannot help");
  assert.ok("cut" in bad(box(450, 850, 100)).problems);
  assert.equal(bad(box(200, 600)).fix.moveDown, 220, "no crop of this picture can lower a face that size enough");
  assert.ok("buttons" in bad(box(450, 850, 760), "--platform", "tiktok").problems, "TikTok's buttons start at y 360");
  assert.equal(faces(detections(3, () => [box(450, 850, 760)])).status, 0, "on Reels nothing is there");
});

test("deliberate exceptions do not fail", { skip }, () => {
  const during = (face, from = 2, to = 4) => detections(12, (t) => (t >= from && t < to ? face : [SAFE]));
  const bad = box(100, 600);
  assert.equal(faces(during([])).status, 0, "b-roll without a face");
  assert.equal(faces(during([box(120, 190)])).status, 0, "a tiny face far away");
  assert.equal(faces(during([bad])).status, 1);
  assert.equal(faces(during([bad]), "--ignore", "2-4").status, 0, "an ignored range");
  const slide = faces(during([bad], 2, 2.4));
  assert.equal(slide.status, 0, "a layout sliding by");
  assert.equal(slide.report.notes[0].kind, "brief");

  const split = faces(during([box(1060, 1520)], 2, 8));
  assert.equal(split.status, 0, "split layout: the speaker under the panel");
  assert.equal(faces(during([box(1400, 1800)], 2, 8)).status, 1, "a split may not push the eyes under the caption text either");

  // somebody else's face, briefly: b-roll with people. The speaker's own short shot still counts.
  const look = (i) => ({ look: Array.from({ length: 36 }, (_, k) => (k === i ? 1 : 0)) });
  const shots = (other) => detections(12, (t) => (t >= 2 && t < 4 ? [box(100, 600, 540, other)] : [{ ...SAFE, ...look(1) }]), { cuts: [60, 120] });
  assert.equal(faces(shots(look(5))).status, 0);
  assert.equal(faces(shots(look(5))).report.notes[0].kind, "cutaway");
  assert.equal(faces(shots(look(1))).status, 1);

  const pair = faces(detections(4, () => [SAFE, box(430, 800, 60)]));
  assert.equal(pair.status, 0, "a second person at the edge is a note");
  assert.equal(pair.report.notes[0].kind, "second-face");
  assert.equal(faces(detections(4, () => [])).report.verdict, "no-face");
});

test("a plan gives the platform, the caption baseline and when captions are on screen", { skip }, () => {
  const plan = join(tmp, "plan.json");
  writeFileSync(plan, JSON.stringify({ safeZone: "youtube-shorts", anchor: { baselineY: 1200 }, blocks: [{ words: [{ word: "oi", startMs: 0, endMs: 1700 }] }] }));
  const { report } = faces(detections(6, (t) => [t < 3 ? SAFE : box(700, 1150)]), "--plan", plan);
  assert.equal(report.platform, "shorts");
  assert.deepEqual(report.captions, [1120, 1200]);
  assert.equal(report.verdict, "pass", "the face is low only after the last caption");
});

const render = (name, scene) => {
  const json = join(tmp, `${name}.json`), video = join(tmp, `${name}.mp4`);
  writeFileSync(json, JSON.stringify(scene));
  const r = py(join(ROOT, "tests", "face_scene.py"), json, video);
  assert.equal(r.status, 0, r.stderr);
  return video;
};

test("pixels: a cut 16:9 take fails the check when centre-cropped and passes after reframe", { skip: skipPixels }, () => {
  const wall = [60, 120, 70];
  const take = render("take", { width: 960, height: 540, fps: 24, shots: [
    { seconds: 1.5, people: [{ x: 250, y: 170, w: 80, talks: true }] },
    { seconds: 1.5, wall, people: [{ x: 500, y: 75, w: 80, talks: true }] },              // hair at the top edge
    { seconds: 2, people: [{ x: 640, y: 200, w: 84, to: [330, 200], talks: true }] }, // walks
  ] });
  const run = (file, ...args) => {
    const r = py(join(SCRIPTS, file), ...args);
    assert.ok([0, 1].includes(r.status), r.stderr);
    return { status: r.status, out: JSON.parse(r.stdout) };
  };
  const plain = join(tmp, "centre.mp4"), vertical = join(tmp, "vertical.mp4"), sheet = join(tmp, "sheet.jpg");
  assert.equal(spawnSync("ffmpeg", ["-v", "error", "-y", "-i", take, "-vf", "crop=304:540,scale=540:960", "-preset", "ultrafast", plain]).status, 0);
  const before = run("faces.py", plain, "--sheet", sheet);
  assert.equal(before.status, 1);
  assert.ok(existsSync(sheet));

  const reframed = run("reframe.py", take, vertical, "--size", "540x960", "--preset", "ultrafast").out;
  assert.equal(reframed.stats.source_cuts, 2);
  assert.deepEqual(reframed.shots.map((s) => s.from), [0, 36, 72]);
  assert.equal(reframed.frames_rendered, 120);
  assert.equal(reframed.stats.face_in_safe_zone_pct, 100);
  const after = run("faces.py", vertical);
  assert.equal(after.status, 0, JSON.stringify(after.out.spans));
  assert.ok(after.out.faceSeenPct > 80);
});

const ENGINE_DIR = process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine");
const ESBUILD = join(ENGINE_DIR, "node_modules", ".bin", "esbuild");

test("before the render: stage segments that push the face out of the zone are named", { skip: existsSync(ESBUILD) ? false : "needs clideo setup" }, async () => {
  const load = async (name) => {
    const out = join(tmp, `${name}.mjs`);
    const r = spawnSync(ESBUILD, [join(LIB, `${name}.ts`), "--bundle", "--format=esm", `--outfile=${out}`, "--log-level=warning"], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return import(out);
  };
  const engine = { ...(await load("stage")), ...(await load("safeZones")) };
  const geometry = { width: 1080, height: 1920, face: { x: 540, y: 725, top: 480, bottom: 970 }, seamY: 1000, fadePx: 230, headGap: 18, transitionMs: 450, chinGap: 26, splitCaptionTop: 650 };
  const check = (segments, g = geometry) => checkStageFaces({ geometry: g, segments }, "instagram-reels", engine);
  assert.deepEqual(check([{ fromMs: 0, mode: "full", zoom: 1.15 }, { fromMs: 2000, mode: "split" }, { fromMs: 5000, mode: "full", zoom: 1.25 }]), []);
  const close = check([{ fromMs: 9000, mode: "full", zoom: 1.6 }]);
  assert.match(close.join("\n"), /9000 ms.*top bar.*zoom of 1\.2\d or less/);
  assert.deepEqual(check([{ fromMs: 9000, mode: "full", zoom: 1.6, faceException: "extreme close-up on purpose" }]), []);
  assert.match(check([{ fromMs: 0, mode: "split" }], { ...geometry, headGap: 500 }).join(), /bottom text/);
  assert.match(check([{ fromMs: 0, mode: "full", zoom: 1 }], { ...geometry, face: { x: 540, y: 1100, top: 850, bottom: 1300 } }).join(), /captions cover/);
});

test("source cuts: a jump cut is one, a whip pan, a flash and a caption are not", { skip }, () => {
  const r = py("-c", `
import sys, json; sys.path.insert(0, ${JSON.stringify(SCRIPTS)})
import numpy as np, facelib as F
step = np.full(200, 0.3); share = np.full(200, 0.01); stays = np.zeros(200)
def spike(k, change, lasts): step[k], share[k], stays[k] = change, 0.2, lasts
spike(40, 2.4, 2.4)                                  # a jump cut in the same room
step[80:92] = 9; share[80:92] = 0.6; stays[80:92] = 20  # a whip pan
spike(120, 30, 0.5); spike(121, 30, 30)              # one white frame
found = F.cut_frames(step, share, stays, 30)
face = lambda x: [{"box": [x, 100, 100, 125]}]
samples = [{"frame": 39, "faces": face(300)}, {"frame": 40, "faces": face(360)}, {"frame": 59, "faces": face(360)}, {"frame": 60, "faces": face(362)},
           {"frame": 69, "faces": []}, {"frame": 70, "faces": face(5)}]
print(json.dumps([found, F.framing_cuts([40, 60, 70], samples)]))`);
  assert.equal(r.status, 0, r.stderr);
  const [found, framing] = JSON.parse(r.stdout);
  assert.ok(found.includes(40));
  assert.ok(!found.some((k) => k >= 80 && k < 92) && !found.includes(120), JSON.stringify(found));
  assert.deepEqual(framing, [40, 70], "a caption that pops up at 60 leaves the face where it was");
});
