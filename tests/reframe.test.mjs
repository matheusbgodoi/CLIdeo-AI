// node --test tests/
// reframe.py builds its crop path from face detections; these tests feed it hand-made
// detections (--detections ... --path-only), so no video, model or OpenCV is needed (numpy is).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(ROOT, "skills", "clideo", "scripts", "reframe.py");
const [PY, ...PY_ARGS] = python();
const hasNumpy = spawnSync(PY, [...PY_ARGS, "-c", "import numpy"]).status === 0;
const skip = hasNumpy ? false : "numpy missing (run clideo setup)";

const FPS = 30, W = 1920, H = 1080, STEP = 6; // detections at 5 fps
const CROP_W = 608;                           // 9:16 of a 1080-high frame
const DEADZONE = 61;                          // default: 10% of the crop width

/** A face whose eye midpoint is at (ex, ey): box w x 1.25w, eyes at 42% of the box height. */
const face = (ex, ey, w = 230, speech = 0) => ({
  box: [ex - w / 2, ey - 0.42 * 1.25 * w, w, 1.25 * w], score: 0.95, speech,
});

/** facesAt(t) -> faces at time t (seconds), sampled every STEP frames over `seconds`. */
function detections(seconds, facesAt) {
  const frames = seconds * FPS;
  const samples = [];
  for (let f = 0; f < frames; f += STEP) samples.push({ frame: f, faces: facesAt(f / FPS) });
  return { width: W, height: H, fps: `${FPS}/1`, frames, samples };
}

function reframe(det, ...flags) {
  const dir = mkdtempSync(join(tmpdir(), "clideo-reframe-"));
  writeFileSync(join(dir, "det.json"), JSON.stringify(det));
  const out = join(dir, "path.json");
  const r = spawnSync(PY, [...PY_ARGS, SCRIPT, "--detections", join(dir, "det.json"), "--path-only",
    "--path", out, ...flags], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return { path: JSON.parse(readFileSync(out, "utf8")), stdout: r.stdout, file: out };
}

const centreAt = (path, t) => path.x[Math.round(t * FPS)] + path.crop.w / 2;
const span = (values) => Math.max(...values) - Math.min(...values);
const wobble = (t, amp) => amp * Math.sin(t * 7.3) * Math.cos(t * 3.1); // deterministic noise

test("a still speaker with detector noise gives a perfectly still frame", { skip }, () => {
  const { path } = reframe(detections(10, (t) => [face(900 + wobble(t, 6), 400 + wobble(t + 1, 4))]), "--zoom", "1");
  assert.deepEqual([path.crop.w, path.crop.h], [CROP_W, H]);
  assert.equal(span(path.x), 0);
  assert.ok(Math.abs(centreAt(path, 5) - 900) < 6);
  assert.equal(path.stats.still_frames_pct, 100);
});

test("head moves inside the dead zone (a lean, a gesture) do not move the frame", { skip }, () => {
  const lean = (t) => (t > 3 && t < 3.5 ? 90 : 0); // a 0.5 s lean beyond the dead zone
  const { path } = reframe(detections(8, (t) => [face(900 + 0.8 * DEADZONE * Math.sin(t * 2) + lean(t), 400)]));
  assert.equal(span(path.x), 0);
});

test("a real move becomes one eased pan that lands on the speaker", { skip }, () => {
  const { path } = reframe(detections(10, (t) => [face(t < 5 ? 500 : 1300, 400)]));
  const x = path.x;
  // zero-phase easing: the pan starts ~1 s before the jump is centred (offline, no lag)
  assert.ok(span(x.slice(0, Math.round(3.5 * FPS))) < 0.5, "still before the move");
  assert.equal(span(x.slice(Math.round(6.5 * FPS))), 0, "still after the move");
  assert.ok(Math.abs(centreAt(path, 9) - 1300) < 5);
  const v = x.slice(1).map((value, i) => value - x[i]);
  assert.ok(v.every((d) => d >= -1e-9), "monotonic, no overshoot");
  const peak = v.indexOf(Math.max(...v));
  assert.ok(Math.abs(peak / FPS - 5) < 0.3, "fastest at the move, eased on both sides");
  const moving = v.filter((d) => d > 0.05).length / FPS;
  assert.ok(moving > 0.8 && moving < 3, `pan lasts ${moving}s`);
});

test("a jump (fast move or cut) is followed and the face never leaves the crop", { skip }, () => {
  const { path } = reframe(detections(8, (t) => [face(t < 4 ? 400 : 1500, 400)]));
  for (let t = 0; t < 8; t += 0.2) {
    const eye = t < 4 ? 400 : 1500, left = path.x[Math.round(t * FPS)];
    if (Math.abs(t - 4) > 0.21) assert.ok(eye > left && eye < left + CROP_W, `eye outside at ${t}s`);
  }
  assert.equal(path.stats.eye_outside_crop_pct, 0);
});

test("a lost face: hold the framing, then ease to the centre", { skip }, () => {
  const { path } = reframe(detections(10, (t) => (t < 3 ? [face(500, 400)] : [])), "--hold", "1");
  // last detection at 2.8 s: the frame has not moved 1 s later
  assert.ok(Math.abs(centreAt(path, 3.8) - 500) < 1, "held for --hold seconds");
  assert.ok(Math.abs(centreAt(path, 9) - W / 2) < 1, "then centred");
  const x = path.x.slice(Math.round(3 * FPS));
  assert.ok(x.slice(1).every((v, i) => v >= x[i] - 1e-9), "one eased move, no back and forth");
});

test("two people: largest and center pick consistently despite size noise", { skip }, () => {
  // left is larger on average, right is nearer the centre; sizes wobble by +-30 px
  const det = detections(10, (t) => [face(450, 400, 290 + wobble(t, 30)), face(1100, 400, 230 + wobble(t + 2, 30))]);
  const largest = reframe(det, "--subject", "largest").path;
  const center = reframe(det, "--subject", "center").path;
  assert.equal(largest.subject_switches.length, 1);
  assert.equal(center.subject_switches.length, 1);
  assert.ok(Math.abs(centreAt(largest, 5) - 450) < DEADZONE);
  assert.ok(Math.abs(centreAt(center, 5) - 1100) < DEADZONE);
});

test("speaking follows the face whose mouth moves, switching after --switch-after", { skip }, () => {
  const det = detections(12, (t) => [
    face(450, 400, 300, t < 6 ? 2 : 0),  // bigger, talks first
    face(1400, 400, 220, t < 6 ? 0 : 2), // smaller, talks second
  ]);
  const { path } = reframe(det, "--subject", "speaking");
  assert.ok(Math.abs(centreAt(path, 3) - 450) < DEADZONE);
  assert.ok(Math.abs(centreAt(path, 11) - 1400) < DEADZONE);
  const switchAt = path.subject_switches[1].frame / FPS;
  assert.ok(switchAt > 5.5 && switchAt < 8, `switched at ${switchAt}s`);
  assert.equal(reframe(det).path.subject_switches.length, 1, "auto keeps the bigger face");
});

test("--zoom frees the vertical axis and --face-y places the eye line", { skip }, () => {
  const { path } = reframe(detections(6, () => [face(900, 500)]), "--zoom", "1.5", "--face-y", "0.38", "--size", "1080x1920");
  assert.deepEqual([path.crop.w, path.crop.h, path.output.w, path.output.h], [404, 720, 1080, 1920]);
  const eyeLine = (500 - path.y[90]) / path.crop.h;
  assert.ok(Math.abs(eyeLine - 0.38) < 0.01, `eye line at ${eyeLine}`);
  assert.equal(path.stats.face_in_safe_zone_pct, 100);
});

test("other aspects size the crop; the path is deterministic", { skip }, () => {
  const det = detections(4, (t) => [face(800 + 100 * t, 400)]);
  assert.deepEqual(reframe(det, "--aspect", "4:5").path.crop, { w: 864, h: 1080 });
  assert.deepEqual(reframe(det, "--aspect", "1:1").path.crop, { w: 1080, h: 1080 });
  const a = reframe(det), b = reframe(det);
  assert.equal(readFileSync(a.file, "utf8"), readFileSync(b.file, "utf8"));
});
