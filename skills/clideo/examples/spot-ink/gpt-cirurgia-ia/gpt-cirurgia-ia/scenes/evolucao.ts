/**
 * Scene "evolucao" — the last 3.38 s of the reel, under "Imagina quanto que isso pode acelerar a evolução das próprias
 * IAs." Panel canvas 1080x1000; t = 0 at the panel's first frame.
 *
 * An isometric spiral staircase of AI generations around an ink pillar. On every step a robot head (Astra blue and
 * Qwen purple, alternating) rises out of a collar; a little wrench is handed up the spiral, each head fixing the next
 * (the fixed head wakes up and its spot colour paints in). The camera cranes up with each landing. "acelerar": the
 * wrench morphs into a comet, steps spawn faster and faster with an exponential rise, lightning zaps race up and the
 * camera whips up and around (ease-and-whizz, smear). "evolução": a big stitched hybrid head (half Astra, half Qwen)
 * pops on the top dais with a morphing starburst and an energy halo. "IAs": a purple "?" stamp slams in; the whole
 * thing keeps orbiting slowly to the end.
 */
import { Ctx } from "../../../lib/anime/surface";
import { P, Poly, ellipse, path } from "../../../lib/anime/geom";
import { Rand, noise1 } from "../../../lib/anime/random";
import { Clock, SPOT, clamp01, line, spot, robot, RobotPose, Eyes, focusLines, mixHex, starGlint, openaiMark, qwenMark } from "../../../lib/spotink";
import { Cam3, ISO, V3, project, toScreen, prism3, cylinder3, drawList, faceOf, faceVisible, isoText, deg } from "../../../lib/spotink3d";
import { glow, glowStroke, sparkle, tendril, burst, rgba } from "../../../lib/spotinkEnergy";
import { seg, spring, kick, track, morphPoly, camSmear, Cam2, E, lerp, wiggle, Key, outBack } from "../../../lib/spotinkMotion";
import { displayFonts, DISPLAY } from "../../../lib/displayFonts";

displayFonts();

export const DURATION = 3.38;
/** Word cues (seconds from the panel start), measured on the cut. */
export const CUES = {
  imagina: 0.24,
  quanto: 0.54,
  isso: 0.9,
  pode: 1.02,
  acelerar: 1.22,
  evolucao: 1.68,
  proprias: 2.3,
  ias: 2.66,
};

// ---------------------------------------------------------------- the staircase (world units, z up)

type Kind = "astra" | "qwen";
interface Step {
  i: number;
  kind: Kind;
  phi: number; // angle around the pillar
  z: number; // bottom of the slab
  land: number; // landing time
  fix: number; // the moment the head is fixed (wakes up, paints in)
  drop: number; // fall duration
}
const N = 17;
const PILLAR_R = 34;
const STEP_IN = 30, STEP_OUT = 232, STEP_H = 24, STEP_HALF = 0.43;
const HEAD_R = 150; // where the head stands on the step
// a double helix: each generation lands on the opposite side (Astra strand / Qwen strand), drifting slowly round
const DPHI = Math.PI + 0.1;
const PHI0 = -10.22;
const RISE0 = 122, GROW = 1.1;
const T_ACC = CUES.acelerar, T_EVO = CUES.evolucao, T_PROP = CUES.proprias, T_IAS = CUES.ias;

const STEPS: Step[] = (() => {
  // landing / fix times: one per word in the calm phase, then an accelerating burst after "acelerar"
  const slow: [number, number][] = [
    [-1.2, -1.1],
    [-0.9, -0.8],
    [-0.6, -0.5],
    [0.14, CUES.imagina],
    [0.44, CUES.quanto],
    [0.8, CUES.isso],
    [0.94, CUES.pode],
    [1.13, T_ACC],
  ];
  const out: Step[] = [];
  let z = 0;
  let tl = T_ACC;
  let gap = 0.088;
  for (let i = 0; i < N; i++) {
    if (i > 0) z += i <= 7 ? RISE0 : RISE0 * Math.pow(GROW, i - 7);
    let land: number, fix: number;
    if (i < slow.length) [land, fix] = slow[i];
    else {
      tl += gap;
      gap *= 0.83;
      land = tl - 0.02;
      fix = tl;
    }
    out.push({ i, kind: i % 2 === 0 ? "astra" : "qwen", phi: PHI0 + i * DPHI, z, land, fix, drop: i <= 7 ? 0.3 : 0.17 });
  }
  return out;
})();
const Z_TOP = STEPS[N - 1].z + STEP_H + 150; // the hybrid's dais top
const T_DAIS = 1.6; // dais lands
const T_POP = T_EVO; // hybrid pops
const HYB_S = 1.28;

// ---------------------------------------------------------------- camera

const CP0 = Math.asin(0.5);
interface Shot {
  cam: Cam3;
  zf: number;
}
function zFocus(t: number): number {
  const keys: Key<number>[] = [{ t: -0.1, v: STEPS[2].z + STEP_H }];
  for (let i = 3; i <= 7; i++) keys.push({ t: STEPS[i].land + 0.16, v: STEPS[i].z + STEP_H, ease: "outCubic" });
  for (let i = 8; i < N; i++) keys.push({ t: STEPS[i].land, v: STEPS[i].z + STEP_H, ease: "linear" });
  keys.push({ t: T_EVO + 0.16, v: Z_TOP, ease: outBack(1.4) });
  keys.push({ t: 2.3, v: Z_TOP + 26, ease: "outCubic" });
  keys.push({ t: DURATION, v: Z_TOP + 46, ease: "linear" });
  return track(t, keys);
}
function shotAt(t: number): Shot {
  const zoom = track(t, [
    { t: 0, v: 1.3 },
    { t: T_ACC, v: 1.2, ease: "inOutCubic" },
    { t: T_EVO + 0.06, v: 0.74, ease: "whizz" },
    { t: 2.25, v: 0.84, ease: "outCubic" },
    { t: DURATION, v: 0.88, ease: "linear" },
  ]);
  const yaw = ISO.yaw - 0.6 * t - 1.05 * seg(t, T_ACC, T_EVO + 0.06 - T_ACC, "whizz") - 0.25 * seg(t, T_EVO, 0.8, "outCubic");
  const pitch = CP0 + deg(7) * seg(t, T_ACC, 0.5, "whizz") - deg(4) * seg(t, T_EVO + 0.1, 0.8, "inOutCubic");
  const yf = track(t, [
    { t: 0, v: 548 },
    { t: T_ACC, v: 540 },
    { t: T_EVO + 0.06, v: 716, ease: "whizz" },
  ]);
  const cx = track(t, [
    { t: 0, v: 556 },
    { t: T_ACC, v: 540 },
    { t: T_EVO + 0.06, v: 452, ease: "whizz" },
    { t: DURATION, v: 440, ease: "linear" },
  ]);
  const zf = zFocus(t);
  const roll = 0.07 * kick(t, T_ACC + 0.06, { k: 60, damp: 0.5 }) - 0.035 * kick(t, T_IAS, { k: 200, damp: 0.35 });
  const cy = yf + zf * Math.cos(pitch) * zoom;
  return { cam: { yaw, pitch, zoom, cx, cy, roll }, zf };
}
/** Screen shake from impacts (px). */
function shake(t: number): P {
  const hits: [number, number][] = [
    [CUES.imagina, 3],
    [CUES.quanto, 3],
    [CUES.isso, 3],
    [CUES.pode, 3],
    [T_ACC, 6],
    [T_POP, 11],
    [T_IAS + 0.1, 16],
  ];
  let x = 0, y = 0;
  for (const [t0, a] of hits) {
    const k = kick(t, t0, { k: 1400, damp: 0.22 });
    x += a * k * 0.6 * Math.sin(t0 * 37);
    y += a * k;
  }
  return [x, y];
}

// ---------------------------------------------------------------- shapes (module level: morph alignment is cached per array)

const WRENCH: Poly = (() => {
  const pts: P[] = [];
  const hw = 5.6, hx0 = -36, cx = 26, R = 15;
  for (let k = 0; k <= 8; k++) {
    const a = -Math.PI / 2 - (k / 8) * Math.PI;
    pts.push([hx0 + Math.cos(a) * hw, Math.sin(a) * hw]);
  }
  const aB = Math.atan2(hw, -Math.sqrt(R * R - hw * hw));
  for (let k = 0; k <= 12; k++) {
    const a = aB + (0.55 - aB) * (k / 12);
    pts.push([cx + Math.cos(a) * R, Math.sin(a) * R]);
  }
  pts.push([cx + 8, 5.2], [cx + 2.5, 4.4], [cx + 2.5, -4.4], [cx + 8, -5.2]);
  for (let k = 0; k <= 12; k++) {
    const a = -0.55 + (-aB + 0.55) * (k / 12);
    pts.push([cx + Math.cos(a) * R, Math.sin(a) * R]);
  }
  return pts;
})();
const starPoly = (n: number, r1: number, r2: number): Poly => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
  const r = i % 2 ? r2 : r1;
  return [Math.cos(a) * r, Math.sin(a) * r] as P;
});
const COMET = starPoly(5, 26, 9);
const CIRCLE = ellipse(0, 0, 1, 1, 64);
const BURST_A = starPoly(14, 1, 0.62);
const BURST_B = starPoly(9, 1.12, 0.48);
const QMARK_RING = ellipse(0, 0, 1, 1, 48);

const xf = (poly: Poly, x: number, y: number, s: number, rot = 0, sy = s): Poly => {
  const c = Math.cos(rot), sn = Math.sin(rot);
  return poly.map(([px, py]) => [x + (px * c - py * sn) * s, y + (px * sn + py * c) * sy] as P);
};

// ---------------------------------------------------------------- per-step state

const colOf = (k: Kind) => (k === "astra" ? SPOT.astra : SPOT.qwen);
const liteOf = (k: Kind) => (k === "astra" ? SPOT.astraLight : SPOT.qwenLight);

/** World z offset of a falling step (0 once landed) and its visibility. */
function dropOf(s: Step, t: number): { dz: number; vis: number; land: number } {
  const t0 = s.land - s.drop;
  if (t < t0) return { dz: 0, vis: 0, land: 0 };
  const H = s.i <= 7 ? 340 : 560;
  if (t < s.land) {
    const u = (t - t0) / s.drop;
    return { dz: H * (1 - u * u), vis: clamp01(u * 3), land: 0 };
  }
  // after the impact: a tiny rebound (follow-through)
  return { dz: -9 * kick(t, s.land, { k: 520, damp: 0.32 }), vis: 1, land: 1 };
}
/** Pillar top (world z) — it extrudes up to meet each falling step. */
function pillarTop(t: number): number {
  let top = STEPS[0].z + STEP_H;
  for (const s of STEPS) {
    const t0 = s.land - s.drop * 1.1;
    if (t >= t0) top = lerp(STEPS[Math.max(0, s.i - 1)].z + STEP_H, s.z, seg(t, t0, s.drop * 1.1, "outCubic"));
  }
  const td = T_DAIS - 0.2;
  if (t >= td) top = lerp(STEPS[N - 1].z + STEP_H, Z_TOP - 30, seg(t, td, 0.2, "outCubic"));
  return top;
}
const headWorld = (s: Step): V3 => [Math.cos(s.phi) * HEAD_R, Math.sin(s.phi) * HEAD_R, s.z + STEP_H];

interface HeadInfo {
  x: number; // collar top centre (screen)
  y: number;
  s: number; // robot scale
  hx: number; // head centre (screen)
  hy: number;
  rise: number;
  depth: number;
}
const BUST_CUT = 150; // robot units below the head centre's hip offset where the neck enters the collar
function headInfo(cam: Cam3, s: Step, t: number, dz: number): HeadInfo {
  const w = headWorld(s);
  const q = project(cam, [w[0], w[1], w[2] + dz + 14]);
  const sc = 0.58 * Math.pow(cam.zoom, 0.62);
  const rise = s.land < -0.3 ? 1 : spring(t, s.land + 0.02, s.i > 7 ? { k: 700, damp: 0.45 } : { k: 300, damp: 0.42 });
  return { x: q[0], y: q[1], s: sc, hx: q[0], hy: q[1] - (246 - BUST_CUT) * sc, rise, depth: q[2] };
}

// ---------------------------------------------------------------- drawing helpers

function wedge(s: Step, dz: number, squash: number): V3[] {
  const z = s.z + dz;
  const pts: V3[] = [];
  const a0 = s.phi - STEP_HALF, a1 = s.phi + STEP_HALF;
  pts.push([Math.cos(s.phi - 0.36) * STEP_IN, Math.sin(s.phi - 0.36) * STEP_IN, z]);
  for (let k = 0; k <= 7; k++) {
    const a = a0 + ((a1 - a0) * k) / 7;
    pts.push([Math.cos(a) * STEP_OUT, Math.sin(a) * STEP_OUT, z]);
  }
  pts.push([Math.cos(s.phi + 0.36) * STEP_IN, Math.sin(s.phi + 0.36) * STEP_IN, z]);
  void squash;
  return pts;
}

/** A head bust: the robot drawn whole, clipped above the collar so the neck goes into it. */
function bust(ctx: Ctx, c: Clock, h: HeadInfo, pose: Omit<RobotPose, "x" | "y" | "s">, clipHalf?: "L" | "R", cutY?: number) {
  if (h.rise <= 0.001) return;
  const s = h.s;
  const sink = (1 - h.rise) * 260 * s;
  const hipY = h.y + BUST_CUT * s + sink;
  ctx.save();
  ctx.beginPath();
  const x0 = clipHalf === "R" ? h.x : h.x - 240 * s;
  const x1 = clipHalf === "L" ? h.x : h.x + 240 * s;
  ctx.rect(x0, h.y - 480 * s, x1 - x0, 480 * s + (cutY ?? 4));
  ctx.clip();
  robot(ctx, c, { ...pose, x: h.x, y: hipY, s, shadow: false } as RobotPose);
  ctx.restore();
}

function collar(ctx: Ctx, c: Clock, cam: Cam3, w: V3, dz: number, kind: Kind, seed: number) {
  cylinder3(ctx, c, cam, { x: w[0], y: w[1], z: w[2] + dz, r: 25, h: 14, n: 22, seed, edge: 2.6, inner: 1.3, gap: 4, spot: { face: "sides", color: liteOf(kind), alpha: 0.9 } });
}

function drawWrench(ctx: Ctx, c: Clock, x: number, y: number, sc: number, rot: number, kind: Kind, morph: number, seed: number) {
  const shape = morph <= 0 ? WRENCH : morphPoly(WRENCH, COMET, morph);
  const poly = xf(shape, x, y, sc, rot);
  const col = colOf(kind);
  if (morph > 0) glow(ctx, x, y, 60 * sc * (0.4 + morph), col, 0.7 * morph);
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.fill(path(poly));
  ctx.restore();
  spot(ctx, c, poly, mixHex(col, "#ffffff", 0.15 * (1 - morph)), seed, { off: [2.5, 2] });
  line(ctx, c, poly, seed + 1, { w: 2.6, closed: true, step: 1.5 });
  if (morph < 0.5) {
    // handle groove
    const g = xf([[-30, 0], [8, 0]], x, y, sc, rot);
    line(ctx, c, g, seed + 2, { w: 1.2, alpha: 0.7 * (1 - morph * 2) });
  }
}

/** Head screen position of step i at time t (with its drop). */
function headAt(cam: Cam3, i: number, t: number): HeadInfo {
  const s = STEPS[i];
  return headInfo(cam, s, t, dropOf(s, t).dz);
}
const eyePt = (h: HeadInfo): P => [h.hx, h.hy - 4 * h.s];

/** The wrench hands up the spiral in the calm phase; from "acelerar" it is a comet. Returns its screen state. */
function courier(cam: Cam3, t: number): { x: number; y: number; rot: number; morph: number; kind: Kind; vis: number; giver: number } | null {
  // calm phase: from the fixed head i-1 to head i, i = 3..7
  for (let i = 3; i <= 7; i++) {
    const s = STEPS[i], prev = STEPS[i - 1];
    const dep = Math.max(prev.fix + 0.1, s.land - 0.13);
    if (t < s.fix) {
      if (t < prev.fix && i > 3) continue;
      const a = headAt(cam, i - 1, t), b = headAt(cam, i, t);
      const hover: P = [a.hx + 62 * a.s * 2.1, a.hy - 50 * a.s * 2.1];
      const strike: P = [b.hx + 70 * b.s * 1.9, b.hy - 38 * b.s * 1.9];
      if (t < dep) {
        // hover by the head that holds it, bobbing; anticipation dip right before the throw
        const dip = seg(t, dep - 0.09, 0.09, "inCubic") * 12;
        return { x: hover[0] + Math.sin(t * 9) * 3, y: hover[1] + Math.cos(t * 7) * 3 + dip, rot: -0.6 + Math.sin(t * 6) * 0.15 + dip * 0.03, morph: 0, kind: prev.kind, vis: 1, giver: i - 1 };
      }
      const u = (t - dep) / (s.fix - dep);
      const e = E.inOutCubic(u);
      const arc = Math.sin(Math.PI * e) * 70;
      return { x: lerp(hover[0], strike[0], e), y: lerp(hover[1], strike[1], e) - arc, rot: -0.6 - Math.PI * 2 * E.outCubic(u) + 0.4 * e, morph: 0, kind: prev.kind, vis: 1, giver: i - 1 };
    }
  }
  return null;
}

// ---------------------------------------------------------------- the hybrid, starburst and the "?"

function starburst(ctx: Ctx, c: Clock, x: number, y: number, t: number) {
  const k = seg(t, T_POP - 0.04, 0.4, E.outBack);
  if (k <= 0) return;
  const pulse = 1 + 0.12 * kick(t, T_PROP, { k: 160, damp: 0.35 }) + 0.1 * kick(t, T_IAS, { k: 260, damp: 0.3 });
  const m1 = seg(t, T_POP - 0.04, 0.32, "outCubic");
  const m2 = seg(t, T_PROP, 0.36, E.inOutBack);
  const R = 205 * k * pulse;
  // outer: circle → 14-point burst → 9-point burst
  const outerU = m2 > 0 ? morphPoly(BURST_A, BURST_B, m2) : morphPoly(CIRCLE, BURST_A, m1);
  const rot1 = t * 0.35 + m2 * 0.4;
  const outer = xf(outerU, x, y, R, rot1, R * 0.98);
  glow(ctx, x, y, R * 1.3, SPOT.qwen, 0.35 * k);
  glow(ctx, x - 30, y + 10, R * 0.9, SPOT.astra, 0.3 * k);
  spot(ctx, c, outer, SPOT.qwenLight, 71, { off: [6, 5], alpha: 0.95 });
  line(ctx, c, outer, 72, { w: 3.2, closed: true });
  const inner = xf(morphPoly(CIRCLE, BURST_A, m1), x, y, R * 0.7, -t * 0.5 + 0.11, R * 0.7);
  spot(ctx, c, inner, SPOT.astraLight, 73, { off: [5, 4], alpha: 0.95 });
  line(ctx, c, inner, 74, { w: 2.2, closed: true, alpha: 0.85 });
  // radial hatch inside the outer spikes
  ctx.save();
  ctx.clip(path(outer));
  ctx.strokeStyle = SPOT.ink;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + rot1;
    ctx.moveTo(x + Math.cos(a) * R * 0.72, y + Math.sin(a) * R * 0.72);
    ctx.lineTo(x + Math.cos(a) * R * 1.2, y + Math.sin(a) * R * 1.2);
  }
  ctx.stroke();
  ctx.restore();
}

/** Energy halo: tilted orbit rings with travelling sparks; back half before the head, front half after. */
function halo(ctx: Ctx, c: Clock, x: number, y: number, t: number, front: boolean) {
  const k = seg(t, T_POP, 0.45, "outCubic");
  if (k <= 0) return;
  const pulse = 1 + 0.1 * kick(t, T_PROP, { k: 160, damp: 0.35 });
  const rings: [number, number, number, string][] = [
    [150, 0.3, 0.35, SPOT.astra],
    [170, 0.26, -0.5, SPOT.qwen],
    [128, 0.42, 1.25, mixHex(SPOT.astra, SPOT.qwen, 0.5)],
  ];
  rings.forEach(([rx, ry, tilt, col], j) => {
    const R = rx * k * pulse;
    const pts: P[] = [];
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const a = (front ? 0 : Math.PI) + (i / n) * Math.PI;
      const ex = Math.cos(a) * R, ey = Math.sin(a) * R * ry;
      pts.push([x + ex * Math.cos(tilt) - ey * Math.sin(tilt), y + ex * Math.sin(tilt) + ey * Math.cos(tilt)]);
    }
    glowStroke(ctx, pts, col, 2.4, { alpha: 0.75 * k });
    // sparks riding the ring
    for (let m = 0; m < 2; m++) {
      const a = t * (2.4 + j * 0.7) * (j % 2 ? -1 : 1) + m * Math.PI + j;
      const isFront = Math.sin(a) > 0;
      if (isFront !== front) continue;
      const ex = Math.cos(a) * R, ey = Math.sin(a) * R * ry;
      sparkle(ctx, x + ex * Math.cos(tilt) - ey * Math.sin(tilt), y + ex * Math.sin(tilt) + ey * Math.cos(tilt), 9, col);
    }
  });
}

function hybrid(ctx: Ctx, c: Clock, x: number, y: number, t: number) {
  const k = spring(t, T_POP - 0.02, { k: 230, damp: 0.4 });
  if (k <= 0.001) return { hx: x, hy: y, s: 0 };
  const s = HYB_S * Math.max(0.05, k);
  const hip = y + BUST_CUT * s;
  const blink = Math.abs(t - 2.05) < 0.05 || Math.abs(t - 3.08) < 0.05;
  const eyes: Eyes = t < T_POP + 0.3 ? "wide" : blink ? "blink" : t < T_PROP ? "focus" : t < T_IAS ? "happy" : t < T_IAS + 0.45 ? "wide" : "open";
  const tilt = 0.2 * seg(t, T_IAS + 0.04, 0.35, E.outBack) - 0.06 * kick(t, T_POP, { k: 120, damp: 0.4 });
  const look = t > T_IAS ? 0.8 * seg(t, T_IAS, 0.3, "outCubic") : wiggle(t, 1.3, 4) * 0.3;
  const ant = 0.6 * kick(t, T_POP + 0.05, { k: 90, damp: 0.25 }) + 0.4 * kick(t, T_IAS + 0.1, { k: 120, damp: 0.3 });
  const sq = 1 - 0.1 * kick(t, T_POP + 0.12, { k: 380, damp: 0.3 });
  const base = { y: hip, s, paint: 1, eyes, lookX: look, headTilt: tilt, antenna: ant, shadow: false, led: true, squash: sq } as const;
  const hy = y - 96 * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 300 * s, y - 520 * s, 300 * s, 520 * s + 4);
  ctx.clip();
  robot(ctx, c, { ...base, x, kind: "astra", seed: 61 });
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y - 520 * s, 300 * s, 520 * s + 4);
  ctx.clip();
  robot(ctx, c, { ...base, x, kind: "qwen", seed: 62, flip: true, lid: 0.15 + 0.5 * seg(t, T_PROP, 0.3, E.outBack) * (1 - seg(t, T_IAS, 0.2)) });
  ctx.restore();
  // the surgical seam: a zig-zag stitch down the middle of the head (rotates with the head tilt)
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const pv: P = [x, y - 28 * s];
  const rotP = (px: number, py: number): P => [pv[0] + (px - pv[0]) * ct - (py - pv[1]) * st, pv[1] + (px - pv[0]) * st + (py - pv[1]) * ct];
  const top = hy - 74 * s, bot = hy + 70 * s;
  const seam: P[] = [];
  const nZ = 9;
  for (let i = 0; i <= nZ; i++) seam.push(rotP(x + (i % 2 ? 5 : -5) * s * 1.2, lerp(top, bot, i / nZ)));
  line(ctx, c, seam, 81, { w: 2.2, step: 1.5 });
  for (let i = 0; i < nZ; i++) {
    const yy = lerp(top, bot, (i + 0.5) / nZ);
    line(ctx, c, [rotP(x - 12 * s, yy - 3 * s), rotP(x + 12 * s, yy + 3 * s)], 90 + i, { w: 2.4, step: 1.5 });
  }
  return { hx: x, hy, s };
}

function qStamp(ctx: Ctx, c: Clock, x: number, y: number, t: number) {
  if (t < T_IAS - 0.12) return;
  const fall = seg(t, T_IAS - 0.12, 0.12, "inCubic"); // slams down (accelerating)
  const sc = lerp(2.6, 1, fall) * (1 - 0.14 * kick(t, T_IAS, { k: 520, damp: 0.3 }));
  const rot = lerp(-0.42, -0.1, fall) + 0.05 * kick(t, T_IAS, { k: 200, damp: 0.3 }) + 0.025 * Math.sin(t * 3.1);
  const alpha = clamp01(fall * 2);
  const breathe = 1 + 0.025 * Math.sin((t - T_IAS) * 6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sc * breathe, sc * breathe);
  // ink spatter that flies out on impact
  if (t > T_IAS) {
    const r = new Rand(77);
    const u = seg(t, T_IAS, 0.4, "outCubic");
    for (let i = 0; i < 22; i++) {
      const a = r.next() * Math.PI * 2, d = 140 + r.next() * 90 * u + 40 * u, rr = 2 + r.next() * 6;
      ctx.fillStyle = i % 3 === 0 ? SPOT.qwen : SPOT.ink;
      ctx.globalAlpha = alpha * (0.9 - 0.4 * u);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, rr * (1 - 0.3 * u), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
  }
  // stamp ring: rough double border
  const ring = xf(QMARK_RING, 0, 0, 132);
  ctx.fillStyle = "rgba(255,255,255,0.93)";
  ctx.fill(path(ring));
  line(ctx, c, ring, 301, { w: 7, closed: true, color: SPOT.qwen });
  line(ctx, c, xf(QMARK_RING, 0, 0, 116), 302, { w: 2.6, closed: true, color: SPOT.qwen });
  // the glyph: ink drop shadow, purple body off register, ink outline
  ctx.font = `400 230px ${DISPLAY.impact}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.fillStyle = SPOT.ink;
  ctx.fillText("?", 11, 22);
  ctx.fillStyle = SPOT.qwen;
  ctx.fillText("?", 4, 14);
  ctx.strokeStyle = SPOT.ink;
  ctx.lineWidth = 6;
  ctx.strokeText("?", 0, 10);
  // dry-brush highlight streaks
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.restore();
  ctx.restore();
  // star glints on the ring after the slam
  if (t > T_IAS + 0.08) {
    const g = seg(t, T_IAS + 0.08, 0.3, E.outBack);
    starGlint(ctx, x + 112, y - 96, 16 * g * (1 + 0.2 * Math.sin(t * 12)), SPOT.qwen);
    starGlint(ctx, x - 120, y + 84, 11 * g, SPOT.astra);
  }
}

// ---------------------------------------------------------------- ambient: motes that parallax past the crane

const MOTES = (() => {
  const r = new Rand(4242);
  return Array.from({ length: 64 }, () => ({ a: r.next() * Math.PI * 2, rad: r.range(240, 560), z: r.range(-300, Z_TOP + 700), kind: r.next(), ph: r.next() * 10 }));
})();

// ---------------------------------------------------------------- paint

export function paint(ctx: Ctx, c: Clock, w: number, h: number): void {
  const t = c.t;
  const { cam } = shotAt(t);
  const [shx, shy] = shake(t);
  ctx.save();
  ctx.translate(shx, shy);

  // --- background: motes (parallax), blueprint helix of the steps to come, energy trail
  ctx.save();
  for (const m of MOTES) {
    const a = m.a + t * 0.15;
    const p = project(cam, [Math.cos(a) * m.rad, Math.sin(a) * m.rad, m.z + Math.sin(t * 2 + m.ph) * 10]);
    if (p[1] < -20 || p[1] > h + 20 || p[0] < -20 || p[0] > w + 20) continue;
    if (m.kind < 0.55) {
      ctx.fillStyle = SPOT.greyDark;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.kind < 0.8) {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = SPOT.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p[0] - 5, p[1]);
      ctx.lineTo(p[0] + 5, p[1]);
      ctx.moveTo(p[0], p[1] - 5);
      ctx.lineTo(p[0], p[1] + 5);
      ctx.stroke();
    } else {
      ctx.globalAlpha = 1;
      starGlint(ctx, p[0], p[1], 5 + 3 * Math.sin(t * 5 + m.ph), m.kind < 0.9 ? SPOT.astra : SPOT.qwen);
    }
  }
  ctx.restore();

  // blueprint: dashed helix where future steps will land (it is eaten as the stairs grow)
  const ptop = pillarTop(t);
  {
    const pts: P[] = [];
    const lastLanded = STEPS.reduce((acc, s) => (t >= s.land ? s.i : acc), 0);
    const s0 = STEPS[lastLanded];
    for (let k = 0; k <= 60; k++) {
      const u = k / 60;
      const phi = s0.phi + u * DPHI * 4;
      const zz = s0.z + STEP_H + u * 4 * (lastLanded < 7 ? RISE0 : RISE0 * Math.pow(GROW, lastLanded - 6));
      pts.push(toScreen(cam, [Math.cos(phi) * (STEP_OUT - 10), Math.sin(phi) * (STEP_OUT - 10), zz]));
    }
    ctx.save();
    ctx.setLineDash([4, 9]);
    ctx.lineDashOffset = -t * 60;
    ctx.strokeStyle = SPOT.greyDark;
    ctx.globalAlpha = 0.55 * (1 - seg(t, T_DAIS, 0.3));
    ctx.lineWidth = 1.6;
    ctx.stroke(path(pts, false));
    ctx.restore();
  }

  // heads (screen) for the trail and fx
  const heads = STEPS.map((s) => headAt(cam, s.i, t));
  // energy trail through the fixed heads: the path of evolution (it bends exponential)
  {
    const pts: P[] = [];
    for (const s of STEPS) {
      if (t < s.fix) break;
      const hh = heads[s.i];
      pts.push([hh.hx, hh.hy + 30 * hh.s]);
    }
    if (pts.length > 1) {
      glowStroke(ctx, pts, SPOT.qwen, 3.2, { alpha: 0.55 });
      glowStroke(ctx, pts, SPOT.astra, 1.6, { alpha: 0.6, hot: false });
    }
  }

  // hybrid anchor (dais top centre) — needed for the starburst behind
  const daisTop = project(cam, [0, 0, Z_TOP]);
  const hybridHead: P = [daisTop[0], daisTop[1] - 96 * HYB_S];
  starburst(ctx, c, hybridHead[0], hybridHead[1], t);
  if (t > T_POP - 0.04 && t < T_POP + 0.5) focusLines(ctx, c, hybridHead[0], hybridHead[1], 300, 760, 64, 33, 0.38 * (1 - seg(t, T_POP + 0.05, 0.45, "inCubic")));
  if (t > T_IAS - 0.02 && t < T_IAS + 0.45) focusLines(ctx, c, 845, 610, 190, 760, 56, 44, 0.4 * (1 - seg(t, T_IAS + 0.05, 0.4, "inCubic")));
  halo(ctx, c, hybridHead[0], hybridHead[1] - 6, t, false);

  // --- the 3D layer (painter's order)
  const dl = drawList();
  // pillar, in segments between steps
  {
    const levels = [-600, ...STEPS.map((s) => s.z), Z_TOP - 30];
    for (let j = 0; j < levels.length - 1; j++) {
      const z0 = levels[j], z1 = Math.min(levels[j + 1], ptop);
      if (z1 <= z0 + 0.5) continue;
      const mid: V3 = [0, 0, (z0 + z1) / 2];
      const sy0 = toScreen(cam, [0, 0, z0])[1], sy1 = toScreen(cam, [0, 0, z1])[1];
      if (sy1 > h + 40 || sy0 < -40) continue;
      dl.at(cam, mid, () => {
        cylinder3(ctx, c, cam, { x: 0, y: 0, z: z0, r: PILLAR_R, h: z1 - z0, n: 28, seed: 500 + j, edge: 3.2, inner: 1.4, gap: 5 });
        // a spot band where a step joins
        if (j > 0 && j <= N) {
          const band: P[] = [];
          for (let k = 0; k <= 24; k++) {
            const a = cam.yaw * -1 + (k / 24) * Math.PI; // front half only
            band.push(toScreen(cam, [Math.cos(a) * (PILLAR_R + 1), Math.sin(a) * (PILLAR_R + 1), z0 + 6]));
          }
          line(ctx, c, band, 520 + j, { w: 1.3, alpha: 0.7 });
        }
      });
    }
  }
  // steps + collars + heads
  for (const s of STEPS) {
    const d = dropOf(s, t);
    if (d.vis <= 0) continue;
    const hh = heads[s.i];
    if (hh.y > h + 160 || hh.y < -260) continue;
    const cen: V3 = [Math.cos(s.phi) * 115, Math.sin(s.phi) * 115, s.z + d.dz + STEP_H / 2];
    dl.at(cam, cen, () => {
      ctx.save();
      ctx.globalAlpha = d.vis;
      const sq = 1 - 0.3 * kick(t, s.land, { k: 700, damp: 0.3 });
      prism3(ctx, c, cam, wedge(s, d.dz, sq), [0, 0, STEP_H * sq], { seed: 100 + s.i * 7, spot: { face: "top", color: liteOf(s.kind), alpha: 0.95 }, edge: 3.4, inner: 1.5, gap: 5 });
      // generation number on the riser
      const fw = 64, fh = STEP_H * sq;
      const u: V3 = [Math.sin(s.phi), -Math.cos(s.phi), 0];
      const oc: V3 = [Math.cos(s.phi) * (STEP_OUT - 2), Math.sin(s.phi) * (STEP_OUT - 2), s.z + d.dz + fh];
      const f = faceOf([oc[0] - u[0] * fw / 2, oc[1] - u[1] * fw / 2, oc[2]], u, [0, 0, -1], fw, fh);
      if (faceVisible(cam, f) && cam.zoom > 0.5) isoText(ctx, cam, f, String(s.i + 1).padStart(2, "0"), fw / 2, fh * 0.78, { size: 17, weight: 900, align: "center", mono: true, color: colOf(s.kind) });
      // collar and the head rising out of it
      const hw = headWorld(s);
      collar(ctx, c, cam, hw, d.dz, s.kind, 700 + s.i);
      const fixedK = seg(t, s.fix, 0.2, "outCubic");
      const fixed = t >= s.fix;
      const blinkOn = Math.abs(((t + s.i * 0.37) % 1.7) - 1.1) < 0.05;
      let eyes: Eyes = !fixed ? "closed" : t < s.fix + 0.22 ? "wide" : t < s.fix + 0.55 ? "happy" : blinkOn ? "blink" : "focus";
      // "próprias": a wave of joy runs down the lineage, from the top
      const wave = T_PROP + (N - 1 - s.i) * 0.03;
      if (t > wave && t < wave + 0.3) eyes = "happy";
      if (t > T_IAS + 0.05 && t < T_IAS + 0.4) eyes = "wide";
      // gaze: the next generation up (or the courier)
      const next = heads[Math.min(N - 1, s.i + 1)];
      const lookX = s.i === N - 1 ? (hybridHead[0] - hh.hx) / 120 : (next.hx - hh.hx) / 90;
      const ant = 0.5 * kick(t, s.land + 0.08, { k: 140, damp: 0.25 }) + 0.45 * kick(t, s.fix, { k: 160, damp: 0.25 });
      const tilt = 0.14 * kick(t, s.land + 0.04, { k: 220, damp: 0.3 }) - 0.1 * kick(t, s.fix, { k: 260, damp: 0.3 });
      bust(ctx, c, hh, { kind: s.kind, paint: fixedK, eyes, lookX: Math.max(-1, Math.min(1, lookX)), seed: 10 + s.i, flip: s.kind === "qwen", antenna: ant, headTilt: tilt, led: fixed, lid: s.kind === "qwen" ? 0.25 * kick(t, s.fix, { k: 200, damp: 0.3 }) : 0 });
      ctx.restore();
    });
  }
  // the dais and the hybrid on top
  {
    const dk = seg(t, T_DAIS - 0.16, 0.16, "inCubic");
    if (dk > 0) {
      const dz = (1 - dk) * 420 - 10 * kick(t, T_DAIS, { k: 500, damp: 0.3 });
      dl.add(1e6, () => {
        ctx.save();
        ctx.globalAlpha = clamp01(dk * 3);
        cylinder3(ctx, c, cam, { x: 0, y: 0, z: Z_TOP - 30 + dz, r: 96, h: 30, n: 48, seed: 900, edge: 4, inner: 1.6, gap: 5, spot: { face: "top", color: mixHex(SPOT.astraLight, SPOT.qwenLight, 0.5), alpha: 1 } });
        // rim of light on the dais
        const rim: P[] = [];
        for (let k = 0; k <= 48; k++) {
          const a = (k / 48) * Math.PI * 2;
          rim.push(toScreen(cam, [Math.cos(a) * 80, Math.sin(a) * 80, Z_TOP + dz]));
        }
        line(ctx, c, rim, 905, { w: 1.4, closed: true, alpha: 0.7 });
        ctx.restore();
        const dt = project(cam, [0, 0, Z_TOP + dz]);
        hybrid(ctx, c, dt[0], dt[1], t);
      });
    }
  }
  dl.flush();
  halo(ctx, c, hybridHead[0], hybridHead[1] - 6, t, true);

  // --- fx: landing rings, fix bursts, zaps, the courier
  for (const s of STEPS) {
    const hh = heads[s.i];
    if (hh.y > h + 100 || hh.y < -200) continue;
    if (t > s.land && t < s.land + 0.35) {
      const u = seg(t, s.land, 0.35, "outCubic");
      const pts: P[] = [];
      for (let k = 0; k <= 30; k++) {
        const a = (k / 30) * Math.PI * 2;
        const R = STEP_OUT * (0.7 + 0.6 * u);
        pts.push(toScreen(cam, [Math.cos(a) * R, Math.sin(a) * R, s.z + 2]));
      }
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.globalAlpha = 0.6 * (1 - u);
      ctx.strokeStyle = SPOT.ink;
      ctx.lineWidth = 2;
      ctx.stroke(path(pts, true));
      ctx.restore();
    }
    if (t > s.fix - 0.01 && t < s.fix + 0.6 && s.i >= 3) {
      const e = eyePt(hh);
      glow(ctx, e[0], e[1], 70 * hh.s * 2, colOf(s.kind), 0.7 * (1 - seg(t, s.fix, 0.4, "outCubic")));
      burst(ctx, c, e[0] + 50 * hh.s, e[1] - 30 * hh.s, { t0: s.fix, color: colOf(s.kind), seed: 400 + s.i, n: s.i > 7 ? 10 : 18, speed: s.i > 7 ? 420 : 560, life: 0.5 });
    }
    // zaps race up in the fast phase
    if (s.i >= 8 && t > s.fix - 0.05 && t < s.fix + 0.12) {
      const a = eyePt(heads[s.i - 1]), b = eyePt(hh);
      tendril(ctx, c, a, b, { color: s.i % 2 ? SPOT.qwen : SPOT.astra, seed: 600 + s.i, k: seg(t, s.fix - 0.05, 0.05, "linear"), amp: 12, width: 2.4, forks: 1 });
    }
  }
  // the courier (wrench → comet)
  const cr = courier(cam, t);
  if (cr) {
    const sc = 1.25 * Math.pow(cam.zoom, 0.6);
    // ghost trail in flight
    drawWrench(ctx, c, cr.x, cr.y, sc, cr.rot, cr.kind, 0, 31);
  } else if (t >= T_ACC && t < T_POP + 0.02) {
    // comet: morphs from the wrench at head 7, then rides the fixes up to the dais
    const fixes = STEPS.filter((s) => s.i >= 7);
    let x = 0, y = 0;
    let idx = fixes.length - 1;
    for (let j = 0; j < fixes.length - 1; j++) if (t < fixes[j + 1].fix) { idx = j; break; }
    const sA = fixes[idx], sB = fixes[Math.min(idx + 1, fixes.length - 1)];
    const hA = heads[sA.i], hB = heads[sB.i];
    if (t >= fixes[fixes.length - 1].fix) {
      const u = seg(t, fixes[fixes.length - 1].fix, T_POP - fixes[fixes.length - 1].fix, "inCubic");
      x = lerp(hA.hx, hybridHead[0], u);
      y = lerp(hA.hy, hybridHead[1], u);
    } else {
      const u = E.inOutCubic((t - sA.fix) / Math.max(0.001, sB.fix - sA.fix));
      x = lerp(hA.hx, hB.hx, u);
      y = lerp(hA.hy, hB.hy, u) - Math.sin(Math.PI * u) * 30;
    }
    const morph = seg(t, T_ACC, 0.12, "inOutCubic");
    const sc = 1.25 * Math.pow(cam.zoom, 0.6) * (1 + 0.4 * morph);
    // comet tail: recent positions are the heads just fixed
    const tail: P[] = [];
    for (let j = Math.max(0, idx - 2); j <= idx; j++) tail.push(eyePt(heads[fixes[j].i]));
    tail.push([x, y]);
    if (tail.length > 1) glowStroke(ctx, tail, SPOT.astra, 5, { alpha: 0.8 * morph });
    drawWrench(ctx, c, x, y, sc, t * 9 * morph - 0.6, morph > 0.5 ? "qwen" : "astra", morph, 31);
    sparkle(ctx, x, y, 14 * morph, "#ffffff");
  }
  // hybrid arrival flash
  if (t > T_POP - 0.06 && t < T_POP + 0.5) {
    const u = seg(t, T_POP - 0.06, 0.5, "outCubic");
    glow(ctx, hybridHead[0], hybridHead[1], 160 + 220 * u, SPOT.astra, 0.9 * (1 - u));
    burst(ctx, c, hybridHead[0], hybridHead[1], { t0: T_POP, color: SPOT.qwen, seed: 808, n: 34, speed: 900, life: 0.7 });
    burst(ctx, c, hybridHead[0], hybridHead[1], { t0: T_POP + 0.03, color: SPOT.astra, seed: 809, n: 22, speed: 700, life: 0.6 });
  }
  // brand marks orbit the dais once it's settled (the two lineages joined)
  if (t > T_POP + 0.2) {
    const k = seg(t, T_POP + 0.2, 0.3, E.outBack);
    const a = t * 1.6;
    const R = 118;
    const ox = Math.cos(a) * R, oy = Math.sin(a) * R * 0.32;
    const mx = hybridHead[0], my = daisTop[1] - 6;
    openaiMark(ctx, mx + ox, my + oy, 12 * k, SPOT.astra);
    qwenMark(ctx, mx - ox, my - oy, 13 * k);
  }

  // --- the "?" stamp
  qStamp(ctx, c, 845, 610, t);
  ctx.restore();

  // --- whip smear (synth Cam2 from the crane speed)
  const dt = 1 / 60;
  const probe = (tt: number): P => {
    const sh = shotAt(tt);
    return toScreen(sh.cam, [0, 0, zFocus(t)]);
  };
  const a = probe(t - dt), b = probe(t + dt);
  const vx = (b[0] - a[0]) / (2 * dt), vy = (b[1] - a[1]) / (2 * dt);
  const sp = Math.hypot(vx, vy);
  const cm: Cam2 = { x: 0, y: 0, zoom: 1, rot: 0, vx, vy, vzoom: 0, speed: sp };
  if (t < T_IAS - 0.15) camSmear(ctx, cm, w, h, c, { threshold: 900, lines: 30, seed: 5, ghost: false });
  void rgba;
  void noise1;
}
