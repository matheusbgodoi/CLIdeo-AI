/**
 * Scene "hook" (0 – 3.44 s): "O GPT acabou de fazer uma cirurgia em outra inteligência artificial."
 *
 * Frame one is already an isometric operating room seen from a low, tilted, moving camera: Astra (blue, GPT) leans
 * over the table with a scalpel, Qwen (purple, small) lies sedated under the lamp, the AI-vitals monitor ticks.
 * gpt → Astra's head snaps to camera, LED + chest flash, "GPT" label pops · acabou/fazer → anticipation: the scalpel
 * rises, the body coils, the lamp flares · cirurgia → the swipe: smear arc, blue cut line, 2 inverted impact frames,
 * focus-line burst, camera shake, Qwen's lid pops and a purple energy-cloud brain swells out · outra → the camera
 * whizzes into the open head and an iris (head shape morphing into a circle) opens onto the dark "inside the machine"
 * paper: the cloud fills the frame, Astra's orb arrives and its tendrils plug into the net · inteligência → the
 * "Qwen3.5 · 0.8B" tag, the edited weights light up blue · 2.6 the stamp "IA CONSERTANDO IA" slams in · artificial →
 * second wave of tendrils, the net starts to straighten (order morph), the camera keeps drifting to the cut.
 */
import { Ctx } from "../../../lib/anime/surface";
import { P, Poly, ellipse, path, blob } from "../../../lib/anime/geom";
import { Rand, noise1 } from "../../../lib/anime/random";
import { Clock, SPOT, robot, robotRig, RobotPose, label, stamp, openaiMark, qwenMark, focusLines, line, setDark, starGlint, roundPoly } from "../../../lib/spotink";
import { Cam3, ISO, camWith, deg, toScreen, billboard, box3, slab, cylinder3, floorGrid, groundShadow, drawList, onFace, facePoly, isoText, line3, V3 } from "../../../lib/spotink3d";
import { energyCloud, energyOrb, tendril, burst, paperDark, glow, glowStroke, sparkle, cloudNodes, rgba, CloudOpts } from "../../../lib/spotinkEnergy";
import { Cam2, applyCam, camSmear, seg, track, spring, kick, wiggle, blinking, morphPoly, lerp, outBack } from "../../../lib/spotinkMotion";

export const DURATION = 3.44;
/** Word cues (seconds from the panel start), measured on the cut. */
export const CUES = {
  gpt: 0.24,
  acabou: 0.7,
  fazer: 1.12,
  cirurgia: 1.5,
  outra: 2.16,
  inteligencia: 2.4,
  artificial: 2.8,
};

const T = CUES;
const T_STAMP = 2.6;
const T_SWIPE = T.cirurgia; // the scalpel crosses the head on this frame
const T_IRIS = T.outra + 0.04;
const PI = Math.PI;
const DEBUG = false;
const OUTBACK22 = outBack(2.2);
const OUTBACK14 = outBack(1.4);

// ---------------------------------------------------------------- the room (world units, z up)

const TOP = 106; // mattress surface
const S_ASTRA = 0.78; // the big model
const S_QWEN = 0.56; // the small model
const ASTRA_AT: V3 = [8, -112, 0];

/** Iso camera: low and tilted at frame 0 (already orbiting), settling higher. */
function room(t: number): Cam3 {
  const yaw = track(t, [{ t: -0.5, v: deg(-6) }, { t: 1.45, v: deg(16), ease: "outCubic" }, { t: 2.4, v: deg(22), ease: "inOutCubic" }]);
  const pitch = track(t, [{ t: -0.5, v: deg(14) }, { t: 1.6, v: deg(27), ease: "outCubic" }, { t: 2.4, v: deg(30), ease: "inOutCubic" }]);
  return camWith(ISO, { yaw, pitch, zoom: 1.42, cx: 520, cy: 838, roll: 0 });
}

interface Layout {
  cm: Cam3;
  astra: RobotPose;
  qwen: RobotPose;
  qHead: P; // Qwen head centre (screen, pre-camera)
  qTop: P; // top of Qwen's head (the cut)
  cloudC: P;
  cloudR: [number, number];
  cloudK: number;
  lamp: V3;
}

/** Astra's front arm through the beats: hover → raise (acabou) → coil (fazer) → SWIPE (cirurgia) → follow-through → probe. */
function astraArm(t: number): [number, number] {
  // screen-space angles for a robot facing right (0 = right, +down); mirrored into the robot's frame by the caller
  const up = track(t, [
    { t: 0, v: 0.12 },
    { t: 0.6, v: 0.04, ease: "inOutCubic" },
    { t: 0.95, v: -0.3, ease: OUTBACK22 }, // raise on "acabou"
    { t: 1.4, v: -0.5, ease: "inOutCubic" }, // coil on "fazer"
    { t: 1.53, v: 0.6, ease: "inExpo" }, // the swipe
    { t: 1.68, v: 0.8, ease: "outCubic" },
    { t: 2.1, v: 0.42, ease: "inOutCubic" },
  ]);
  const fore = track(t, [
    { t: 0, v: 0.62 },
    { t: 0.6, v: 0.5, ease: "inOutCubic" },
    { t: 0.95, v: -0.75, ease: OUTBACK22 },
    { t: 1.4, v: -1.0, ease: "inOutCubic" },
    { t: 1.53, v: 1.05, ease: "inExpo" },
    { t: 1.68, v: 1.3, ease: "outCubic" },
    { t: 2.1, v: 0.7, ease: "inOutCubic" },
  ]);
  return [up + wiggle(t, 1.3, 3) * 0.04, fore + wiggle(t, 1.7, 4) * 0.05];
}

function layout(t: number): Layout {
  const cm = room(t);
  // ---- Qwen lying on the table, head to +x, face up, head turned to camera
  const o = toScreen(cm, [0, 0, TOP]);
  const ax = toScreen(cm, [100, 0, TOP]);
  const theta = Math.atan2(ax[1] - o[1], ax[0] - o[0]);
  const hipW = toScreen(cm, [6, 4, TOP]);
  const lift = 40 * S_QWEN;
  const breathe = Math.sin(t * 5.2) * 1.2;
  const rot = PI / 2 + theta;
  const qx = hipW[0] - Math.cos(rot) * (lift + breathe), qy = hipW[1] - Math.sin(rot) * (lift + breathe);
  const lid = spring(t, T_SWIPE + 0.05, { k: 260, damp: 0.32 });
  const qwen: RobotPose = {
    x: qx, y: qy, s: S_QWEN, rot, headUpright: true, kind: "qwen", paint: 1, seed: 5,
    eyes: t < T_SWIPE + 0.06 ? "closed" : t < T_SWIPE + 0.22 ? "wide" : "spiral",
    armF: [1.45, 1.55], armB: [1.6, 1.6], legs: [0.02, -0.02],
    lid, shadow: false, led: t > T_SWIPE,
    headTilt: kick(t, T_SWIPE + 0.02, { k: 300, damp: 0.25 }) * 0.25,
  };
  const qr = robotRig(qwen);
  const qHead = qr.head;
  const qTop: P = [qHead[0], qHead[1] - 70 * S_QWEN];
  // ---- Astra behind the table, facing right (towards the head), leaning in
  const bb = billboard(cm, ASTRA_AT);
  const tg = t; // aliases for readability
  const snap = spring(tg, T.gpt, { k: 520, damp: 0.42 }); // head to camera
  const coil = track(tg, [{ t: 0.6, v: 0 }, { t: 0.95, v: 0.6, ease: "outCubic" }, { t: 1.4, v: 1, ease: "inOutCubic" }, { t: 1.52, v: -0.7, ease: "inExpo" }, { t: 2.0, v: -0.15, ease: "outCubic" }]);
  const lean = 0.3 - 0.2 * coil + 0.03 * Math.sin(t * 3.1);
  const squash = 1 - 0.07 * Math.max(0, coil) + 0.06 * kick(tg, T_SWIPE, { k: 300, damp: 0.3 }) + 0.05 * kick(tg, T.gpt, { k: 420, damp: 0.3 });
  const [u, f] = astraArm(t);
  const swapped = t > 1.98; // scalpel → probe (pop)
  const astra: RobotPose = {
    x: bb.x, y: bb.y - 108 * S_ASTRA, s: S_ASTRA, kind: "astra", paint: 1, seed: 6, flip: true,
    eyes: t < T.gpt ? "focus" : t < T.gpt + 0.12 ? "wide" : blinking(t, 1.9, 0.1, 11) ? "blink" : "focus",
    lookX: lerp(1, 0, snap),
    headTilt: lerp(0.16, -0.04, snap) + kick(tg, T.gpt, { k: 400, damp: 0.28 }) * 0.18 - kick(tg, T_SWIPE, { k: 300, damp: 0.3 }) * 0.1,
    armF: [PI - u, PI - f], hold: swapped ? "probe" : "scalpel", handF: "grip", toolAngF: -PI / 2 + 0.5,
    armB: [PI - 1.25 - 0.15 * coil, PI - 1.0 - 0.2 * coil + wiggle(t, 1.1, 8) * 0.05], handB: "open",
    legs: [0.08, -0.08], lean, squash,
    antenna: kick(tg, T.gpt, { k: 300, damp: 0.22 }) * -0.5 + kick(tg, T_SWIPE, { k: 200, damp: 0.2 }) * 0.6 + wiggle(t, 2, 5) * 0.06,
    led: true, glint: t < T_SWIPE ? 1 : 0.6, shadow: false,
  };
  // ---- the energy brain swelling out of the open head
  const kc = spring(t, T_SWIPE + 0.08, { k: 150, damp: 0.42 });
  const cloudR: [number, number] = [175 * kc + 2, 96 * kc + 2];
  const cloudC: P = [qTop[0] + 34 + cloudR[0] * 0.55, qTop[1] - 4 - cloudR[1] * 0.5];
  return { cm, astra, qwen, qHead, qTop, cloudC, cloudR, cloudK: kc, lamp: [128 + wiggle(t, 0.9, 2) * 8, 10, 440] };
}

// ---------------------------------------------------------------- outer camera (2D, on top of the iso camera)

interface Cam2Pose { x: number; y: number; zoom: number; rot: number }
function outerCamRaw(t: number): Cam2Pose {
  const L = layout(Math.min(t, T.outra + 0.5));
  const base = {
    x: track(t, [{ t: -0.6, v: 610 }, { t: 1.45, v: 572, ease: "outCubic" }]),
    y: track(t, [{ t: -0.6, v: 512 }, { t: 1.45, v: 538, ease: "outCubic" }]),
    zoom: track(t, [{ t: -0.6, v: 1.02 }, { t: 1.45, v: 1.14, ease: "outCubic" }, { t: 2.1, v: 1.18, ease: "inOutCubic" }]),
    rot: track(t, [{ t: -0.6, v: -0.1 }, { t: 1.45, v: 0.0, ease: "outCubic" }, { t: 2.1, v: -0.015, ease: "inOutCubic" }]),
  };
  // whizz into the open head on "outra"
  const k = seg(t, T.outra - 0.2, 0.44, "whizz");
  const zoom = Math.exp(lerp(Math.log(base.zoom), Math.log(2.6), k)) * (1 + 0.035 * kick(t, T.gpt, { k: 380, damp: 0.35 }));
  return { x: lerp(base.x, L.cloudC[0], k), y: lerp(base.y, L.cloudC[1] + 10, k), zoom, rot: base.rot + 0.07 * k };
}
function outerCam(t: number, frame: number): Cam2 {
  const dt = 1 / 120;
  const a = outerCamRaw(t - dt), b = outerCamRaw(t + dt), m = outerCamRaw(t);
  // impact shake (per-frame jitter with a fast decay)
  const sh = t >= T_SWIPE ? 26 * Math.exp(-(t - T_SWIPE) * 7) : 0;
  const jx = (noise1(frame * 1.7, 41) - 0.5) * 2 * sh, jy = (noise1(frame * 1.9, 42) - 0.5) * 2 * sh;
  const vx = (-(b.x - a.x) / (2 * dt)) * m.zoom, vy = (-(b.y - a.y) / (2 * dt)) * m.zoom;
  return { x: m.x + jx / m.zoom, y: m.y + jy / m.zoom, zoom: m.zoom, rot: m.rot + sh * 0.0009 * Math.sign(jx), vx, vy, vzoom: (Math.log(b.zoom) - Math.log(a.zoom)) / (2 * dt), speed: Math.hypot(vx, vy) };
}
/** Pre-camera point → screen under a 2D camera. */
function camPt(cm: Pick<Cam2, "x" | "y" | "zoom" | "rot">, p: P, w: number, h: number): P {
  const dx = (p[0] - cm.x) * cm.zoom, dy = (p[1] - cm.y) * cm.zoom;
  const c = Math.cos(cm.rot), s = Math.sin(cm.rot);
  return [w / 2 + dx * c - dy * s, h / 2 + dx * s + dy * c];
}

// ---------------------------------------------------------------- props

function monitor(ctx: Ctx, c: Clock, cm: Cam3, t: number) {
  const x = -236, y = -40;
  cylinder3(ctx, c, cm, { x, y, z: 0, r: 7, h: 142, seed: 21 });
  cylinder3(ctx, c, cm, { x, y, z: 0, r: 34, h: 6, seed: 22 });
  const m = box3(ctx, c, cm, { x: x - 66, y: y - 9, z: 142, w: 132, d: 18, h: 92, r: 5, seed: 23, spot: { face: "+y", color: SPOT.qwen, alpha: 0.95 } });
  const fc = m.faces["+y"]!;
  const spike = Math.exp(-Math.max(0, t - T_SWIPE) * 4) * (t >= T_SWIPE ? 1 : 0);
  onFace(ctx, cm, fc, () => {
    // bars (vitals): bounce on every cue, spike on the cut
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 6; i++) {
      const beat = Math.max(...Object.values(T).map((ct) => kick(t, ct + i * 0.03, { k: 500, damp: 0.35 })));
      const hgt = 10 + 20 * noise1(t * 3 + i * 1.3, 7 + i) + 16 * Math.abs(beat) + 34 * spike * (0.5 + 0.5 * Math.sin(i * 2.1));
      ctx.fillRect(12 + i * 13, 82 - Math.min(52, hgt), 8, Math.min(52, hgt));
    }
    // ECG trace scrolling
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = 92 + i;
      const ph = (i / 40) * 4 + t * 3.2;
      const fr = ph - Math.floor(ph);
      let v = 0;
      if (fr > 0.42 && fr < 0.5) v = -18 * (1 + 2 * spike);
      else if (fr >= 0.5 && fr < 0.56) v = 10 * (1 + spike);
      v += (noise1(i * 0.7 + t * 9, 3) - 0.5) * 6 * spike;
      if (i === 0) ctx.moveTo(u > 128 ? 128 : u, 52 + v);
      ctx.lineTo(Math.min(126, u), 52 + v);
    }
    ctx.stroke();
  });
  line(ctx, c, facePoly(cm, fc, [[6, 6], [126, 6], [126, 86], [6, 86]]), 25, { w: 1.6, closed: true, color: "#fff" });
  isoText(ctx, cm, fc, "QWEN · SINAIS", 12, 18, { size: 9, color: "#fff", mono: true });
  // cable to the patient's head
  const a = toScreen(cm, [x + 50, y + 9, 150]);
  const b = toScreen(cm, [-40, 40, 60]);
  const e = toScreen(cm, [130, 30, TOP + 4]);
  const cable: Poly = [];
  for (let i = 0; i <= 18; i++) {
    const s = i / 18;
    const p = s < 0.5 ? lerpP(a, b, s * 2) : lerpP(b, e, (s - 0.5) * 2);
    cable.push([p[0], p[1] + Math.sin(s * PI) * 26 + Math.sin(t * 4 + s * 6) * 2]);
  }
  line(ctx, c, cable, 26, { w: 2.2, taper: false, alpha: 0.85 });
}
const lerpP = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** Instrument cart by the head end: a tray on a post with tools that rattle on every hit. */
function cart(ctx: Ctx, c: Clock, cm: Cam3, t: number) {
  const x = 262, y = 26;
  groundShadow(ctx, cm, x, y, 46, 34, { alpha: 0.5 });
  cylinder3(ctx, c, cm, { x, y, z: 0, r: 30, h: 8, seed: 51 });
  cylinder3(ctx, c, cm, { x, y, z: 8, r: 6, h: 104, seed: 52 });
  const tray = slab(ctx, c, cm, { x: x - 50, y: y - 34, z: 112, w: 100, d: 68, h: 10, seed: 53, bevel: 5, spot: { face: "top", color: SPOT.astraLight, alpha: 0.8 } });
  void tray;
  const jig = (i: number) => (Math.abs(kick(t, T_SWIPE, { k: 600, damp: 0.25 })) + Math.abs(kick(t, T.gpt, { k: 600, damp: 0.3 })) * 0.5) * 3 * (i % 2 ? 1 : -1);
  // tools lying on the tray (drawn as world lines)
  const tools: [V3, V3][] = [[[x - 36, y - 18, 124], [x + 22, y - 24, 124]], [[x - 32, y - 2, 124], [x + 30, y + 4, 124]], [[x - 26, y + 16, 124], [x + 34, y + 20, 124]]];
  tools.forEach(([a, b], i) => {
    const pa = toScreen(cm, a), pb = toScreen(cm, b);
    const d = jig(i);
    line(ctx, c, [[pa[0], pa[1] - d], [pb[0], pb[1] - d]], 54 + i, { w: 4.2, taper: false });
    ctx.fillStyle = i === 1 ? SPOT.astra : SPOT.ink;
    ctx.beginPath();
    ctx.arc(pb[0], pb[1] - d, i === 2 ? 5 : 3.5, 0, PI * 2);
    ctx.fill();
  });
}

function table3(ctx: Ctx, c: Clock, cm: Cam3) {
  groundShadow(ctx, cm, 0, 0, 190, 80, { alpha: 0.6 });
  slab(ctx, c, cm, { x: -86, y: -44, z: 0, w: 172, d: 88, h: 14, seed: 11, bevel: 6 });
  cylinder3(ctx, c, cm, { x: 0, y: 0, z: 14, r: 22, h: 66, seed: 12 });
  slab(ctx, c, cm, { x: -170, y: -64, z: 80, w: 340, d: 128, h: 16, seed: 13, bevel: 7 });
  slab(ctx, c, cm, { x: -150, y: -50, z: 96, w: 300, d: 100, h: 10, r: 30, seed: 14, spot: { face: "top", color: SPOT.qwenLight, alpha: 0.85 } });
}

function lampCone(ctx: Ctx, c: Clock, cm: Cam3, L: Layout, t: number, flare: number) {
  const [lx, ly, lz] = L.lamp;
  // cone from the shade rim onto the mattress
  const rim: Poly = [], pool: Poly = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * PI * 2;
    rim.push(toScreen(cm, [lx + Math.cos(a) * 40, ly + Math.sin(a) * 40, lz - 4]));
    pool.push(toScreen(cm, [lx + Math.cos(a) * 120 - 10, ly + Math.sin(a) * 74, TOP + 10]));
  }
  const hull = convexHull([...rim, ...pool]);
  ctx.save();
  ctx.globalAlpha = 0.1 + 0.18 * flare;
  ctx.fillStyle = SPOT.astraLight;
  ctx.fill(path(hull));
  ctx.restore();
  glow(ctx, pool.reduce((s, p) => s + p[0], 0) / pool.length, pool.reduce((s, p) => s + p[1], 0) / pool.length, 150 + 60 * flare, SPOT.astraLight, 0.55 + 0.5 * flare, { sy: 0.45 });
  // dashed cone edges
  ctx.save();
  ctx.setLineDash([6, 9]);
  ctx.lineDashOffset = -t * 60;
  ctx.strokeStyle = SPOT.ink;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.6;
  ctx.stroke(path(hull));
  ctx.restore();
}
function lampShade(ctx: Ctx, c: Clock, cm: Cam3, L: Layout, t: number, flare: number) {
  const [lx, ly, lz] = L.lamp;
  // dust motes in the light
  const r = new Rand(77);
  for (let i = 0; i < 18; i++) {
    const u = r.next(), v = r.next(), sp = 0.2 + r.next() * 0.5;
    const z = lz - 20 - ((v * 200 + t * 60 * sp) % 200);
    const p = toScreen(cm, [lx + (u - 0.5) * 120 * (1 - (z - TOP) / 300) + Math.sin(t * 2 + i) * 6, ly + (r.next() - 0.5) * 60, z]);
    ctx.fillStyle = SPOT.ink;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 1.4 + r.next() * 1.2, 0, PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // arm up out of frame + shade
  line3(ctx, c, cm, [[lx, ly, lz + 24], [lx, ly, lz + 420]], 31, { w: 4 });
  cylinder3(ctx, c, cm, { x: lx, y: ly, z: lz, r: 46, h: 22, seed: 32, spot: { face: "sides", color: SPOT.astra, alpha: 0.9 } });
  cylinder3(ctx, c, cm, { x: lx, y: ly, z: lz + 22, r: 18, h: 12, seed: 33 });
  const bulb = toScreen(cm, [lx, ly, lz - 2]);
  glow(ctx, bulb[0], bulb[1], 50 + 30 * flare, "#ffffff", 0.9);
}

function convexHull(pts: Poly): Poly {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Poly = [], hi: Poly = [];
  for (const q of p) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop();
    hi.push(q);
  }
  lo.pop();
  hi.pop();
  return lo.concat(hi);
}

/** The swipe smear: the area swept by the blade over the last ~90 ms, blue with a white-hot edge. */
function swipeSmear(ctx: Ctx, c: Clock, t: number) {
  const a = T_SWIPE - 0.1, b = T_SWIPE + 0.12;
  if (t < a || t > b + 0.12) return;
  const tip: Poly = [], grip: Poly = [];
  const span = 0.11;
  for (let i = 0; i <= 14; i++) {
    const ti = Math.max(a, t - span + (span * i) / 14);
    const rg = robotRig(layout(Math.min(ti, b)).astra);
    if (!rg.toolTipF) continue;
    tip.push(rg.toolTipF);
    grip.push(lerpP(rg.gripF, rg.toolTipF, 0.35));
  }
  const fade = 1 - seg(t, b, 0.12, "outCubic");
  if (tip.length < 3) return;
  const shape: Poly = [...tip, ...grip.reverse()];
  ctx.save();
  ctx.globalAlpha = 0.85 * fade;
  ctx.fillStyle = SPOT.astraLight;
  ctx.fill(path(shape));
  ctx.restore();
  glowStroke(ctx, tip, SPOT.astra, 7 * fade + 1, { alpha: fade, hot: true });
  line(ctx, c, tip, 91, { w: 3.5, alpha: fade });
  // speed hairlines inside the smear
  for (let j = 1; j < 4; j++) {
    const k = j / 4;
    const ln = tip.map((p, i) => lerpP(p, grip[grip.length - 1 - i] ?? p, k));
    line(ctx, c, ln, 92 + j, { w: 1.4, alpha: 0.5 * fade, taper: true });
  }
}

/** Outer world: the room, both robots, the cut, the brain. Drawn under the outer camera (pre-camera coordinates). */
/** `lite` (during the iris, camera pushed 2.6x into the head): skip what is off-frame or swallowed by the iris. */
function paintRoom(ctx: Ctx, c: Clock, L: Layout, t: number, lite = false, skipCloud = false, onScreen: (p: P, pad: number) => boolean = () => true) {
  const cm = L.cm;
  const flare = Math.max(seg(t, T.fazer, 0.12, "outCubic") * (1 - seg(t, T.fazer + 0.2, 0.5, "inOutCubic")), Math.exp(-Math.max(0, t - T_SWIPE) * 5) * (t >= T_SWIPE ? 1.2 : 0));
  floorGrid(ctx, cm, { x0: -520, y0: -420, x1: 520, y1: 420, step: 40, lines: true, alpha: 0.75 });
  lampCone(ctx, c, cm, L, t, flare);
  const dl = drawList();
  if (onScreen(toScreen(cm, [-236, -40, 190]), 220)) dl.at(cm, [-236, -40, 60], () => monitor(ctx, c, cm, t));
  const bbA = billboard(cm, ASTRA_AT);
  dl.add(bbA.depth, () => {
    groundShadow(ctx, cm, ASTRA_AT[0], ASTRA_AT[1], 54, 26, { alpha: 0.5 });
    robot(ctx, c, L.astra);
  });
  dl.at(cm, [0, 0, 40], () => table3(ctx, c, cm));
  if (onScreen(toScreen(cm, [262, 26, 110]), 160)) dl.at(cm, [262, 26, 60], () => cart(ctx, c, cm, t));
  dl.flush();
  // patient on the mattress (after the table), the light over everything
  robot(ctx, c, L.qwen);
  // Astra's upper body and arm again, over the patient (2D robots can't interleave): above the patient's body,
  // around the patient's head, then the hand and tool on top of everything
  if (!lite) {
    const qr = robotRig(L.qwen);
    const surf = qr.hip[1] - 26 * S_QWEN;
    const hb = 92 * S_QWEN, hh = 76 * S_QWEN;
    const ar = robotRig(L.astra);
    ctx.save();
    const cl = new Path2D();
    cl.rect(-400, -400, 2000, surf + 400);
    cl.rect(L.qHead[0] + hb, L.qHead[1] - hh, -2 * hb, 2 * hh);
    ctx.clip(cl, "evenodd");
    robot(ctx, c, L.astra);
    ctx.restore();
    ctx.save();
    const hc = new Path2D();
    hc.arc(ar.gripF[0], ar.gripF[1], 34, 0, PI * 2);
    if (ar.toolTipF) {
      hc.moveTo(ar.toolTipF[0] + 26, ar.toolTipF[1]);
      hc.arc(ar.toolTipF[0], ar.toolTipF[1], 26, 0, PI * 2);
      const m = lerpP(ar.gripF, ar.toolTipF, 0.5);
      hc.moveTo(m[0] + 26, m[1]);
      hc.arc(m[0], m[1], 26, 0, PI * 2);
    }
    ctx.clip(hc);
    robot(ctx, c, L.astra);
    ctx.restore();
    if (DEBUG) {
      ctx.fillStyle = "red";
      for (const q of [ar.toolTipF ?? ar.gripF, L.qTop, ar.gripF]) ctx.fillRect(q[0] - 4, q[1] - 4, 8, 8);
      ctx.fillRect(0, surf, 1080, 1);
    }
  }
  // the cut line on the lid seam
  if (t >= T_SWIPE - 0.03) {
    const k = seg(t, T_SWIPE - 0.03, 0.09, "outCubic");
    const fade = 1 - seg(t, T_SWIPE + 0.35, 0.5, "inOutCubic");
    const hw = 84 * S_QWEN;
    const y = L.qTop[1] + 6;
    const cut: Poly = [[L.qHead[0] - hw * 1.15, y + 4], [L.qHead[0] + hw * (2.3 * k - 1.15), y - 4]];
    glowStroke(ctx, cut, SPOT.astra, 5, { alpha: fade, hot: true });
    for (let i = 0; i < 4; i++) sparkle(ctx, lerpP(cut[0], cut[1], (i + 0.5) / 4)[0], y - 2, 10 * fade, SPOT.astra, { alpha: fade });
  }
  // the brain cloud swelling out of the open head
  if (L.cloudK > 0.01 && !skipCloud) {
    const st = energyCloud(ctx, c, { cx: L.cloudC[0], cy: L.cloudC[1], rx: L.cloudR[0], ry: L.cloudR[1], color: SPOT.qwen, seed: 17, k: Math.min(1, L.cloudK * 1.4), intensity: 1.1, nodes: 26, density: lerp(0.65, 0.35, seg(t, T.outra - 0.1, 0.3, "inOutCubic")), speed: 1.4 });
    // the stalk from the open head into the cloud
    const kk = Math.min(1, L.cloudK);
    for (let j = 0; j < 3; j++) {
      const a: P = [L.qTop[0] - 18 + j * 18, L.qTop[1] + 4];
      const e: P = [L.cloudC[0] - L.cloudR[0] * (0.45 - j * 0.12), L.cloudC[1] + L.cloudR[1] * 0.45];
      const pts: Poly = [];
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const q = lerpP(a, e, u);
        pts.push([q[0] - Math.sin(u * PI) * 26 + Math.sin(u * 9 - t * 14 + j * 2) * 5 * (1 - u), q[1] - Math.sin(u * PI) * 10]);
      }
      glowStroke(ctx, pts.slice(0, Math.max(2, Math.round(17 * kk))), SPOT.qwen, (5 - j) * kk, { alpha: 0.8, hot: j === 1 });
    }
    void st;
  }
  // Astra in front of the cloud only for its arm? (Astra stands behind: the swipe smear goes on top)
  swipeSmear(ctx, c, t);
  lampShade(ctx, c, cm, L, t, flare);
  // scalpel glint (thumb-stopper on frame one) and the tool-swap pop
  const rg = robotRig(L.astra);
  if (rg.toolTipF && t < T_SWIPE) {
    const g = 0.6 + 0.4 * Math.sin(t * 9);
    starGlint(ctx, rg.toolTipF[0], rg.toolTipF[1], 16 * g + 8 * kick(t, T.acabou + 0.2, { k: 200, damp: 0.4 }), SPOT.astra);
  }
  if (t > 1.9 && t < 2.3) burst(ctx, c, rg.gripF[0], rg.gripF[1], { t0: 1.98, color: SPOT.astra, seed: 61, n: 12, speed: 380, life: 0.35 });
  // "GPT" label on the head snap
  const ra = rg.head;
  const kl = spring(t, T.gpt + 0.02, { k: 380, damp: 0.38 }) * (1 - seg(t, T_SWIPE + 0.16, 0.22, "inBack"));
  if (kl > 0.01) {
    const lx = ra[0] + 170, ly = ra[1] - 6;
    line(ctx, c, [[lx - 60, ly + 4], [ra[0] + 64, ra[1] + 2]], 71, { w: 2.4, alpha: Math.min(1, kl) });
    label(ctx, c, "GPT", lx, ly, { k: kl, size: 34, accent: SPOT.astra, seed: 72, rot: -0.06 + kick(t, T.gpt + 0.02, { k: 300, damp: 0.3 }) * 0.2, emblem: (g, x, y, r) => openaiMark(g, x, y, r, SPOT.ink) });
  }
  // LED + chest flash on "GPT"
  const fl = Math.exp(-Math.max(0, t - T.gpt) * 6) * (t >= T.gpt ? 1 : 0);
  if (fl > 0.02) {
    glow(ctx, rg.antenna[0], rg.antenna[1], 70 * fl + 10, SPOT.astra, fl);
    glow(ctx, rg.chest[0], rg.chest[1], 80 * fl, SPOT.astra, fl * 0.8);
    sparkle(ctx, rg.antenna[0], rg.antenna[1], 26 * fl, SPOT.astra);
  }
  // focus lines toward the operating point (charge up through "fazer", burst on the cut)
  const fo = 0.1 + 0.25 * seg(t, T.fazer, 0.35, "inCubic") + (t >= T_SWIPE ? 0.6 * Math.exp(-(t - T_SWIPE) * 4) : 0);
  focusLines(ctx, c, L.qTop[0], L.qTop[1], 260 - 80 * seg(t, T.fazer, 0.4, "inOutCubic"), 900, 70, 13, fo);
  // cut burst
  if (t >= T_SWIPE && t < T_SWIPE + 0.8) {
    burst(ctx, c, L.qTop[0], L.qTop[1] + 4, { t0: T_SWIPE, color: SPOT.astra, seed: 81, n: 22, speed: 820, life: 0.5 });
    burst(ctx, c, L.qTop[0], L.qTop[1] - 6, { t0: T_SWIPE + 0.06, color: SPOT.qwen, seed: 82, n: 18, speed: 520, life: 0.6, dir: -PI / 2, spread: 2.2 });
  }
}

// ---------------------------------------------------------------- inside the machine (dark)

const OCT: Poly = blob(0, 0, 100, 29, 0.24, 64, 6);
const CIRC: Poly = ellipse(0, 0, 100, 100, 64);
const HOT = [3, 9, 14, 20, 25, 29];

function paintInside(ctx: Ctx, c: Clock, t: number, w: number, h: number, from: { c: P; r: [number, number] }) {
  paperDark(ctx, w, h, 9);
  // own camera: arrives from the outer zoom, settles, then keeps pushing and rolling
  const settle = seg(t, T_IRIS, 0.5, "outExpo");
  const zoom = 1 + 0.07 * seg(t, T_IRIS + 0.3, 1.0, "inOutCubic") + 0.03 * kick(t, T_STAMP, { k: 500, damp: 0.3 });
  const rot = lerp(0.07, -0.02, settle) + 0.02 * seg(t, 2.7, 0.8, "inOutCubic");
  const shake = t >= T_STAMP ? 9 * Math.exp(-(t - T_STAMP) * 9) : 0;
  ctx.save();
  ctx.translate(w / 2 + (noise1(c.frame * 2.1, 5) - 0.5) * 2 * shake, 620 + (noise1(c.frame * 2.3, 6) - 0.5) * 2 * shake);
  ctx.rotate(rot);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -620);
  // the cloud: from the zoomed outer cloud to the frame-filling brain
  const cx = lerp(from.c[0], 470, settle), cy = lerp(from.c[1], 618, settle);
  const rx = lerp(from.r[0], 330, settle), ry = lerp(from.r[1], 172, settle);
  const hotK = HOT.map((_, i) => seg(t, T.inteligencia + i * 0.07, 0.25, "outCubic"));
  const order = seg(t, T.artificial, 0.75, "inOutCubic") * 0.75;
  const cloud: CloudOpts = { cx, cy, rx, ry, color: SPOT.qwen, seed: 17, dark: true, intensity: 0.95 + 0.25 * kick(t, T_STAMP, { k: 300, damp: 0.4 }), hot: HOT, hotColor: SPOT.astra, hotK: Math.min(...hotK.slice(0, 3)) * 0.5 + Math.max(...hotK) * 0.5, order, speed: 1.3, density: lerp(0.45, 0.75, seg(t, T_IRIS + 0.2, 0.3, "inOutCubic")) };
  const st = energyCloud(ctx, c, cloud);
  // Astra's orb whizzes in from the right
  const ko = seg(t, T_IRIS + 0.04, 0.5, OUTBACK14);
  const ox = lerp(1240, 905, ko), oy = 600 + Math.sin(t * 2.4) * 6;
  const orb = energyOrb(ctx, c, { cx: ox, cy: oy, r: 96, color: SPOT.astra, seed: 31, dark: true, spin: 1.6, rings: 64, k: Math.min(1, ko * 1.2), intensity: 1.1 + 0.4 * kick(t, T.inteligencia, { k: 200, damp: 0.4 }) });
  openaiMark(ctx, orb.cx, orb.cy, 30, "rgba(255,255,255,0.92)", t * 0.8);
  // tendrils plug into the edited weights (first wave on "inteligência", second on "artificial")
  HOT.forEach((ni, j) => {
    const t0 = j < 3 ? T.inteligencia - 0.12 + j * 0.07 : T.artificial - 0.04 + (j - 3) * 0.07;
    const k = seg(t, t0, 0.2, "outCubic");
    if (k <= 0) return;
    const a: P = [orb.cx - orb.r * 0.9, orb.cy + (j - 2.5) * 22];
    tendril(ctx, c, a, st.nodes[ni], { color: SPOT.astra, seed: 50 + j, k, bow: (j % 2 ? 1 : -1) * (30 + j * 12), dark: true, width: 2.4, forks: 2 });
    if (k >= 1) sparkle(ctx, st.nodes[ni][0], st.nodes[ni][1], 14 + 6 * Math.sin(t * 12 + j), SPOT.astra, { dark: true });
  });
  if (t > T.inteligencia) burst(ctx, c, st.nodes[HOT[0]][0], st.nodes[HOT[0]][1], { t0: T.inteligencia + 0.08, color: SPOT.astra, seed: 90, n: 16, speed: 420, life: 0.5, dark: true });
  // a pulse ring from the orb on the last beat (keeps the tail alive)
  for (const tp of [T.artificial + 0.3, T.artificial + 0.52]) {
    const kr = seg(t, tp, 0.45, "outCubic");
    if (kr > 0 && kr < 1) glowStroke(ctx, ellipse(orb.cx, orb.cy, orb.r * (1 + 1.6 * kr), orb.r * (1 + 1.6 * kr) * 0.9, 48), SPOT.astra, 3 * (1 - kr), { closed: true, alpha: 1 - kr, dark: true });
  }
  if (t > T.artificial) burst(ctx, c, st.nodes[HOT[4]][0], st.nodes[HOT[4]][1], { t0: T.artificial + 0.12, color: SPOT.astra, seed: 91, n: 16, speed: 420, life: 0.5, dark: true });
  ctx.restore();
  // the patient's tag on "inteligência"
  const kq = spring(t, T.inteligencia, { k: 380, damp: 0.4 });
  if (kq > 0.01) label(ctx, c, "Qwen3.5 · 0.8B", 262, 478, { k: kq, size: 28, accent: SPOT.qwen, seed: 73, rot: -0.04 + kick(t, T.inteligencia, { k: 300, damp: 0.3 }) * 0.15, emblem: (g, x, y, r) => qwenMark(g, x, y, r) });
  void cloudNodes;
  void rgba;
}

// ---------------------------------------------------------------- paint

export function paint(ctx: Ctx, c: Clock, w: number, h: number): void {
  const t = c.t;
  const oc = outerCam(t, c.frame);
  const irisK = seg(t, T_IRIS, 0.3, "inOutCubic");
  const L = layout(t);
  // iris geometry (also decides when the room is fully swallowed and can be skipped)
  const cc = camPt(oc, L.cloudC, w, h);
  const irisR = lerp(90, 1300, irisK);
  const morphK = seg(t, T_IRIS, 0.3, "inOutCubic");
  const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - cc[0], (y - cc[1]) / 0.92)));
  const covered = t >= T_IRIS && (irisK >= 1 || (morphK >= 1 && irisR * 0.98 > far));
  if (!covered) {
    ctx.save();
    applyCam(ctx, oc, w, h);
    const onScreen = (p: P, pad: number) => {
      const q = camPt(oc, p, w, h);
      const m = pad * oc.zoom;
      return q[0] > -m && q[0] < w + m && q[1] > -m && q[1] < h + m;
    };
    paintRoom(ctx, c, L, t, t >= T.outra - 0.1, t >= T_IRIS && irisR > L.cloudR[0] * oc.zoom * 0.8, onScreen);
    ctx.restore();
    camSmear(ctx, oc, w, h, c, { threshold: 1300, seed: 3, ghost: t < T_IRIS });
  }
  // impact frames: the two frames on "cirurgia" are inverted
  const fImpact = Math.round(T_SWIPE * c.fps);
  if (c.frame === fImpact || c.frame === fImpact + 1) {
    ctx.save();
    ctx.globalCompositeOperation = "difference";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    // manga impact frame: pure ink, no colour (then a blue tint survives only on the second frame)
    ctx.globalCompositeOperation = "saturation";
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, w, h);
    if (c.frame === fImpact + 1) {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = SPOT.astraLight;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
    const p = camPt(oc, L.qTop, w, h);
    focusLines(ctx, c, p[0], p[1], 120, 1400, 90, 19, c.frame === fImpact ? 0.0 : 0.9);
    if (c.frame === fImpact) {
      ctx.save();
      ctx.globalCompositeOperation = "difference";
      focusLines(ctx, c, p[0], p[1], 120, 1400, 90, 19, 1);
      ctx.restore();
    }
  }
  // the iris into the head: the head outline morphs into a circle that swallows the frame
  if (t >= T_IRIS) {
    const r = irisR;
    const shape = morphPoly(OCT, CIRC, morphK).map(([x, y]) => [cc[0] + (x / 100) * r, cc[1] + (y / 100) * r * 0.92] as P);
    const from = { c: cc, r: [L.cloudR[0] * oc.zoom, L.cloudR[1] * oc.zoom] as [number, number] };
    ctx.save();
    if (!covered) ctx.clip(path(shape));
    paintInside(ctx, c, t, w, h, from);
    ctx.restore();
    setDark(ctx, false);
    if (!covered) {
      glowStroke(ctx, shape, SPOT.qwen, 8, { closed: true, alpha: 0.9, dark: false });
      line(ctx, c, shape, 101, { w: 7, closed: true });
    }
  }
  // the stamp slams in and stays readable
  if (t >= T_STAMP) {
    const k = Math.max(0.001, spring(t, T_STAMP, { k: 520, damp: 0.33 }));
    const g = Math.exp(-(t - T_STAMP) * 6);
    if (g > 0.05) focusLines(ctx, c, 540, 750, 260, 900, 60, 23, 0.5 * g);
    stamp(ctx, c, "IA CONSERTANDO IA", 540, 640, { k, size: 52, color: SPOT.astra, rot: -0.05 + kick(t, T_STAMP, { k: 260, damp: 0.3 }) * 0.08, seed: 41 });
  }
}
