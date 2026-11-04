/**
 * Scene "fonte" — "uma IA resolvendo os problemas de outra IA direto na fonte, cara." (4.36 s)
 *
 * Act 1 (0 – 2.3 s), isometric 3D room, camera orbiting: Astra (blue, big) and Qwen (purple, small, on a pedestal)
 * face each other on a round dais. "IA" lands on Astra (rim glow + label), Astra plugs a probe arc into Qwen's open
 * head hatch ("resolvendo"), knotted 3D wire tangles bubble out of Qwen's head ("problemas"), "outra IA" pops on Qwen.
 * Act 2 (2.3 – 3.9 s): the camera whizzes into the hatch; the hole morphs from the slot into a circle and opens onto
 * the dark paper inside the machine: Qwen's source, a purple energy cloud with its weight net and coiled wires. The
 * blue probe needle edits three weights (zaps), then the coils comb straight and the net goes from chaos to order on
 * "fonte" (flash + sparks) and the stamp "DIRETO NOS PESOS" slams.
 * Act 3 (3.9 – 4.36 s): whip back out of the head (the hole shrinks into the hatch), the hatch shuts, Qwen hops with
 * happy eyes and a check mark, Astra points at it.
 *
 * Panel canvas 1080 x 1000; t = 0 is the panel's first frame. Deterministic (seeded). Everything is drawn here with
 * the Spot Ink v2 kit; local helpers: 3D knot tangles, coil strands, probe needle, Akira stamp, iris portal.
 */
import { Ctx } from "../../../lib/anime/surface";
import { P, Poly, roundRect, path, ellipse } from "../../../lib/anime/geom";
import { Rand, noise1 } from "../../../lib/anime/random";
import { Clock, SPOT, robot, robotRig, RobotPose, label, openaiMark, qwenMark, focusLines, line, spot, setDark, starGlint, mixHex, clamp01 } from "../../../lib/spotink";
import { ISO, Cam3, camWith, deg, floorGrid, drawList, cylinder3, box3, billboard, line3, isoText, groundShadow, facePoly } from "../../../lib/spotink3d";
import { DARK, paperDark, energyCloud, glow, glowStroke, sparkle, tendril, burst, chalkLine, rgba } from "../../../lib/spotinkEnergy";
import { track, seg, spring, kick, E, lerp, morphPoly, camSmear, Cam2, SPRINGS, wiggle, blinking } from "../../../lib/spotinkMotion";
import { displayFonts, DISPLAY } from "../../../lib/displayFonts";

displayFonts();

export const DURATION = 4.36;
/** Word cues (seconds from the panel start), measured on the cut. */
export const CUES = {
  ia: 0.14,
  resolvendo: 0.38,
  problemas: 1.1,
  outra: 1.72,
  ia2: 1.88,
  jumpCut: 2.26,
  direto: 2.44,
  na: 3.24,
  fonte: 3.56,
  cara: 4.34,
};

const W = 1080, H = 1000;
const CEN: P = [W / 2, H / 2];
/** zoom of the exterior camera when the hatch fills the frame (the interior lives at 1/ZF around the hatch) */
const ZF = 11;
/** timing of the dive in and the pull back out */
const DIVE0 = 2.2, DIVE1 = 2.32, DIVE2 = 2.64;
const EXIT0 = 3.9, EXIT1 = 4.16;
const C = CUES;

// ================================================================= small helpers

const c01 = clamp01;
const sm = (a: number, b: number, x: number) => {
  const u = c01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const lerpP = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// ================================================================= exterior: the iso room

/** Orbit: always moving; a whizz swing towards Qwen on "outra IA"; frozen while we are inside; new angle on exit. */
function yawAt(t: number): number {
  if (t >= EXIT0) return ISO.yaw + deg(track(t, [{ t: EXIT0, v: -34 }, { t: EXIT1 + 0.12, v: -12, ease: "outExpo" }, { t: 4.36, v: -10, ease: "linear" }]));
  const tt = Math.min(t, DIVE2);
  return ISO.yaw + deg(track(tt, [{ t: 0, v: -20 }, { t: 1.0, v: -9, ease: "outCubic" }, { t: 1.62, v: -5, ease: "inOutCubic" }, { t: 2.0, v: 13, ease: "whizz" }, { t: DIVE2, v: 17, ease: "outCubic" }]));
}
function pitchAt(t: number): number {
  if (t >= EXIT0) return ISO.pitch + deg(track(t, [{ t: EXIT0, v: 14 }, { t: EXIT1 + 0.1, v: 1, ease: "outExpo" }]));
  const tt = Math.min(t, DIVE2);
  return ISO.pitch + deg(3 * Math.sin(tt * 1.6) - 2);
}
const cam3At = (t: number): Cam3 => camWith(ISO, { yaw: yawAt(t), pitch: pitchAt(t), zoom: 1.45, cx: 540, cy: 800 });

const A_POS: [number, number, number] = [-128, 128, 0];
const Q_POS: [number, number, number] = [122, -122, 30];
const KA = 0.5, KQ = 0.36;

interface Cast {
  astra: RobotPose;
  qwen: RobotPose;
  slot: P;
  cm: Cam3;
}

/** Both robots' poses at time t (drawn into the camera `cm`). */
function castAt(t: number, cm: Cam3): Cast {
  const ba = billboard(cm, A_POS), bq = billboard(cm, Q_POS);
  const after = t >= EXIT0;
  // ---- Astra: anticipation squash, stretch on "IA", raises the probe on "resolvendo", points on the exit
  const sA = KA * ba.s;
  const squashA = after ? 1 - 0.05 * kick(t, EXIT1 - 0.06, SPRINGS.playful) : t < C.ia ? 1 - 0.07 * sm(0, C.ia, t) : 0.93 + 0.07 * spring(t, C.ia, { k: 300, damp: 0.32 });
  const raise = after ? 0 : spring(t, C.resolvendo - 0.06, { k: 240, damp: 0.5 });
  const aimWob = wiggle(t, 2.2, 3) * 0.05;
  const point = after ? spring(t, EXIT0 + 0.1, { k: 280, damp: 0.45 }) : 0;
  const armRest: [number, number] = [Math.PI - 0.75, Math.PI + 0.25];
  const armProbe: [number, number] = [Math.PI - 0.35 + aimWob, Math.PI + 1.02 + aimWob];
  const armPoint: [number, number] = [Math.PI - 0.32, Math.PI - 0.2];
  const armF: [number, number] = after ? [lerp(armRest[0], armPoint[0], point), lerp(armRest[1], armPoint[1], point)] : [lerp(armRest[0], armProbe[0], raise), lerp(armRest[1], armProbe[1], raise)];
  const astra: RobotPose = {
    x: ba.x,
    y: ba.y - 108 * sA,
    s: sA,
    kind: "astra",
    paint: 1,
    flip: true,
    eyes: after ? (t > EXIT1 ? "happy" : "open") : blinking(t, 1.9, 0.1, 4) ? "blink" : "focus",
    lookX: -1,
    seed: 61,
    armF,
    hold: after ? null : "probe",
    handF: after ? "point" : "grip",
    armB: [Math.PI - 0.15 + wiggle(t, 1.4, 9) * 0.08, Math.PI + 0.55],
    handB: after ? "fist" : "open",
    legs: [0.16, -0.12],
    lean: after ? 0.06 * point : 0.1 * raise + 0.04 * kick(t, C.ia, SPRINGS.playful),
    squash: squashA,
    antenna: -0.4 * kick(t, C.ia, SPRINGS.wobbly) + 0.25 * kick(t, C.resolvendo, SPRINGS.wobbly) + 0.04 * Math.sin(t * 5),
    headTilt: -0.05 * raise,
    led: true,
  };
  // ---- Qwen: dizzy, jolts when the probe lands, shakes with problems, happy hop at the end
  const sQ = KQ * bq.s;
  const lid = after ? 1 - spring(t, EXIT0 + 0.1, { k: 420, damp: 0.5 }) : spring(t, 0.26, { k: 300, damp: 0.38 });
  const contact = C.resolvendo + 0.2;
  const shake = t > C.problemas && t < DIVE1 ? wiggle(t, 14, 5) * 0.06 * (1 - sm(1.6, 2.2, t) * 0.6) : 0;
  const hop = after ? kick(t, EXIT1 - 0.04, { k: 300, damp: 0.35 }) : 0;
  const joy = after ? spring(t, EXIT0 + 0.08, { k: 260, damp: 0.42 }) : 0;
  const distress = after ? 0 : sm(C.problemas - 0.05, C.problemas + 0.2, t);
  const qArmRest: [number, number] = [1.85, 1.55];
  const qArmHead: [number, number] = [Math.PI + 1.25, -0.25];
  const qArmJoy: [number, number] = [Math.PI + 1.0, Math.PI + 1.35];
  const armFQ: [number, number] = after ? [lerp(qArmRest[0], qArmJoy[0], joy), lerp(qArmRest[1], qArmJoy[1], joy)] : [lerp(qArmRest[0], qArmHead[0], distress), lerp(qArmRest[1], qArmHead[1], distress)];
  const qwen: RobotPose = {
    x: bq.x,
    y: bq.y - 108 * sQ - Math.max(0, hop) * 70 * sQ,
    s: sQ,
    kind: "qwen",
    paint: 1,
    eyes: after ? "happy" : t < contact ? (blinking(t, 1.3, 0.1, 2) ? "blink" : "spiral") : t < C.problemas ? "wide" : "spiral",
    lookX: t < contact ? 0.3 : 0.6,
    seed: 47,
    lid: Math.max(0, lid),
    armF: armFQ,
    handF: after ? "fist" : "open",
    armB: after ? [-0.9 * joy + 1.4 * (1 - joy), -1.3 * joy + 1.5 * (1 - joy)] : [1.4, 1.55],
    legs: [0.12, -0.1],
    squash: 1 - 0.12 * kick(t, contact, { k: 420, damp: 0.3 }) - 0.1 * kick(t, C.problemas, { k: 420, damp: 0.3 }) + (after ? -0.14 * kick(t, EXIT1 - 0.12, { k: 500, damp: 0.4 }) + 0.12 * hop : 0),
    lean: -0.1 * kick(t, contact, SPRINGS.playful) + shake,
    headTilt: shake * 1.4 + (after ? 0.1 * Math.sin(t * 9) * joy : 0),
    antenna: 0.5 * kick(t, contact, SPRINGS.wobbly) + 0.4 * kick(t, C.problemas, SPRINGS.wobbly) + (after ? 0.4 * kick(t, EXIT1 - 0.04, SPRINGS.wobbly) : 0),
    led: true,
  };
  const rq = robotRig(qwen);
  const slot: P = [rq.head[0], rq.head[1] - 66 * sQ];
  return { astra, qwen, slot, cm };
}

/** A point of a slot-shaped outline, for the portal morph (unit: hatch half-width = 1). */
const SLOT_U: Poly = roundRect(-1, -0.12, 2, 0.24, 0.1, 4);
const CIRC_U: Poly = ellipse(0, 0, 1, 1, 64);

// ---- 3D tangles: knotted wires with over/under crossings

interface Knot {
  pts: [number, number, number][];
}
const KNOTS = new Map<number, Knot>();
function knotOf(seed: number): Knot {
  const hit = KNOTS.get(seed);
  if (hit) return hit;
  const r = new Rand(seed * 31 + 7);
  const p = r.int(2, 3), q = r.pick([3, 5]);
  const a = r.range(0.25, 0.5), ph = r.next() * 6;
  const pts: [number, number, number][] = [];
  const n = 140;
  for (let i = 0; i < n; i++) {
    const u = (i / n) * Math.PI * 2;
    // torus knot + a wobble so each tangle is its own mess
    const rr = 2 + Math.cos(q * u) + a * Math.sin(5 * u + ph);
    pts.push([rr * Math.cos(p * u) * 0.34, rr * Math.sin(p * u) * 0.34, -Math.sin(q * u) * 0.5 + a * 0.4 * Math.cos(3 * u + ph)]);
  }
  const k = { pts };
  KNOTS.set(seed, k);
  return k;
}
function drawKnot(ctx: Ctx, c: Clock, cx: number, cy: number, size: number, rx: number, ry: number, seed: number, color: string, k: number) {
  if (k <= 0.01) return;
  const kn = knotOf(seed);
  const cxr = Math.cos(rx), sxr = Math.sin(rx), cyr = Math.cos(ry), syr = Math.sin(ry);
  const tick = Math.floor(c.frame / 2);
  const pr: [number, number, number][] = kn.pts.map(([x, y, z], i) => {
    const x1 = x * cyr + z * syr, z1 = -x * syr + z * cyr;
    const y2 = y * cxr - z1 * sxr, z2 = y * sxr + z1 * cxr;
    const j = (noise1(i * 0.37 + tick * 0.7, seed) - 0.5) * 0.06;
    return [cx + (x1 + j) * size * k, cy + (y2 + j) * size * k, z2];
  });
  const n = pr.length;
  const runs = (front: boolean) => {
    const out: Poly[] = [];
    let cur: Poly = [];
    for (let i = 0; i <= n; i++) {
      const a = pr[i % n];
      if (a[2] >= 0 === front) cur.push([a[0], a[1]]);
      else if (cur.length) {
        cur.push([a[0], a[1]]);
        out.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) out.push(cur);
    return out;
  };
  const lw = Math.max(1.2, size * 0.075) * Math.min(1, k * 1.3);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const strokeRuns = (rs: Poly[], width: number, col: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const r of rs) {
      ctx.moveTo(r[0][0], r[0][1]);
      for (let i = 1; i < r.length; i++) ctx.lineTo(r[i][0], r[i][1]);
    }
    ctx.stroke();
  };
  const back = runs(false), front = runs(true);
  strokeRuns(back, lw * 2.1, SPOT.ink, 0.75);
  strokeRuns(back, lw * 0.95, mixHex(color, "#ffffff", 0.35), 0.9);
  strokeRuns(front, lw * 3.6, "#ffffff", 1);
  strokeRuns(front, lw * 2.3, SPOT.ink, 1);
  strokeRuns(front, lw * 1.1, color, 1);
  strokeRuns(front, lw * 0.35, "#ffffff", 0.7);
  ctx.restore();
}

interface Tangle {
  t0: number;
  ang: number;
  dist: number;
  size: number;
  seed: number;
}
const TANGLES: Tangle[] = [
  { t0: C.problemas, ang: -1.55, dist: 92, size: 34, seed: 3 },
  { t0: C.problemas + 0.07, ang: -2.35, dist: 84, size: 28, seed: 8 },
  { t0: C.problemas + 0.14, ang: -0.75, dist: 88, size: 30, seed: 12 },
  { t0: C.problemas + 0.24, ang: -2.0, dist: 128, size: 24, seed: 17 },
  { t0: C.problemas + 0.32, ang: -1.1, dist: 132, size: 26, seed: 22 },
  { t0: C.problemas + 0.44, ang: -2.75, dist: 112, size: 20, seed: 27 },
  { t0: C.problemas + 0.52, ang: -0.35, dist: 104, size: 21, seed: 31 },
];

function drawTangles(ctx: Ctx, c: Clock, t: number, slot: P, sQ: number) {
  if (t < C.problemas - 0.02 || t >= EXIT0) return;
  const sc = sQ / 0.48;
  for (const tg of TANGLES) {
    const k = spring(t, tg.t0, { k: 230, damp: 0.42 });
    if (k <= 0) continue;
    const life = t - tg.t0;
    const d = tg.dist * 0.7 * sc * Math.min(1.05, k) + life * 8;
    const a = tg.ang + wiggle(t, 1.2, tg.seed) * 0.12;
    const cx = slot[0] + Math.cos(a) * d * 1.3, cy = slot[1] + Math.sin(a) * d * 0.72 - life * 5;
    // the wire from the hatch to the knot (a squiggle)
    const wire: Poly = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const bx = slot[0] + (cx - slot[0]) * u, by = slot[1] + (cy - slot[1]) * u - Math.sin(u * Math.PI) * 18 * sc;
      const wv = Math.sin(u * 18 + t * 9 + tg.seed) * 5 * sc * Math.sin(u * Math.PI);
      wire.push([bx + wv, by + wv * 0.6]);
    }
    line(ctx, c, wire, 900 + tg.seed, { w: 4.6 * sc, color: SPOT.ink });
    line(ctx, c, wire, 950 + tg.seed, { w: 2 * sc, color: SPOT.qwen });
    drawKnot(ctx, c, cx, cy, tg.size * sc * 1.25, t * 2.1 + tg.seed, t * 1.6 + tg.seed * 0.5, tg.seed, SPOT.qwen, Math.min(1.12, k));
    // a pop on birth
    if (life < 0.18) {
      ctx.save();
      ctx.globalAlpha = 1 - life / 0.18;
      ctx.strokeStyle = SPOT.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, tg.size * sc * (0.8 + life * 6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawExterior(ctx: Ctx, c: Clock, t: number, cast: Cast) {
  const { cm, astra, qwen, slot } = cast;
  const after = t >= EXIT0;
  // floor: dotted grid that drifts with the orbit, the dais, a console with a cable to Astra, Qwen's pedestal
  floorGrid(ctx, cm, { x0: -560, y0: -560, x1: 560, y1: 560, step: 44, alpha: 0.55 });
  const dl = drawList();
  dl.add(-1e6, () => {
    groundShadow(ctx, cm, 0, 0, 270, 270, { alpha: 0.35, gap: 7 });
    cylinder3(ctx, c, cm, { x: 0, y: 0, z: 0, r: 255, h: 16, n: 48, seed: 301, gap: 7 });
    // dais rim marks and a ring that spins with time (the room is "on")
    const ring: Poly = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      ring.push([Math.cos(a) * 222, Math.sin(a) * 222] as P);
    }
    line3(ctx, c, cm, ring.map(([x, y]) => [x, y, 16] as [number, number, number]), 302, { w: 1.6, alpha: 0.7 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + t * 0.35;
      const r0 = 232, r1 = 246;
      line3(ctx, c, cm, [[Math.cos(a) * r0, Math.sin(a) * r0, 16], [Math.cos(a) * r1, Math.sin(a) * r1, 16]], 310 + i, { w: i % 6 === 0 ? 3 : 1.4 });
    }
    // floor cable from the console to Astra's feet
    const cab: [number, number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      cab.push([lerp(-340, A_POS[0] + 20, u) + Math.sin(u * 7) * 14, lerp(10, A_POS[1] - 30, u) + Math.cos(u * 5) * 18, 17]);
    }
    line3(ctx, c, cm, cab, 330, { w: 6 });
    line3(ctx, c, cm, cab, 331, { w: 2.6, color: SPOT.astraLight });
  });
  // the GPT-6 console (back left)
  dl.at(cm, [-345, 45, 45], () => {
    const b = box3(ctx, c, cm, { x: -385, y: 5, z: 0, w: 80, d: 80, h: 96, r: 6, seed: 320, spot: { face: "+y", color: SPOT.astra, alpha: 0.95 } });
    const f = b.faces["+y"];
    if (f) {
      line(ctx, c, facePoly(cm, f, [[10, 10], [70, 10], [70, 62], [10, 62]]), 321, { w: 1.6, closed: true, color: "#fff" });
      isoText(ctx, cm, f, "GPT-6", 40, 30, { size: 15, color: "#fff", align: "center", mono: true });
      // a live bar meter on the console
      const bars = 5;
      for (let i = 0; i < bars; i++) {
        const hgt = 8 + 14 * (0.5 + 0.5 * Math.sin(t * 7 + i * 1.3));
        line(ctx, c, facePoly(cm, f, [[18 + i * 11, 56], [18 + i * 11, 56 - hgt]]), 322 + i, { w: 3, color: "#fff" });
      }
    }
  });
  // Qwen's pedestal (front right)
  dl.at(cm, [Q_POS[0], Q_POS[1], 0], () => {
    box3(ctx, c, cm, { x: Q_POS[0] - 62, y: Q_POS[1] - 62, z: 0, w: 124, d: 124, h: Q_POS[2], r: 10, seed: 340, spot: { face: "top", color: SPOT.qwenLight, alpha: 0.7 } });
  });
  // robots (billboards) at their depth
  const ba = billboard(cm, A_POS), bq = billboard(cm, Q_POS);
  const rgA = robotRig(astra);
  // Astra rim glow on "IA" (behind the robot)
  const rim = after ? 0 : seg(t, C.ia - 0.03, 0.18, "outExpo") * (1 - 0.55 * sm(0.7, 1.4, t));
  dl.add(ba.depth - 0.5, () => {
    if (rim > 0) {
      const hc = rgA.head, ch = rgA.chest;
      glow(ctx, ch[0], ch[1] - 20 * astra.s, 300 * astra.s * (0.9 + 0.1 * Math.sin(t * 12)), SPOT.astra, 0.75 * rim, { sy: 1.5 });
      glow(ctx, hc[0], hc[1], 200 * astra.s, SPOT.astraLight, 0.9 * rim);
      if (t < C.ia + 0.45) focusLines(ctx, c, hc[0], hc[1] + 80 * astra.s, 150 * astra.s, 520, 46, 77, 0.32 * (1 - seg(t, C.ia + 0.12, 0.33, "inCubic")));
    }
  });
  dl.add(ba.depth, () => robot(ctx, c, astra));
  dl.add(bq.depth, () => robot(ctx, c, qwen));
  dl.flush();

  // the probe arc from Astra's probe into Qwen's hatch
  if (!after && t > C.resolvendo) {
    const tip = rgA.toolTipF ?? rgA.fingerF;
    const k = seg(t, C.resolvendo, 0.2, "inOutCubic");
    const pts = tendril(ctx, c, tip, slot, { color: SPOT.astra, seed: 81, k, amp: 9, bow: -38, width: 3, forks: 2 });
    // data pulses travelling along the arc
    if (k >= 1 && pts.length > 4) {
      for (let j = 0; j < 3; j++) {
        const u = ((t - C.resolvendo) * 1.8 + j / 3) % 1;
        const p = pts[Math.min(pts.length - 1, Math.floor(u * (pts.length - 1)))];
        sparkle(ctx, p[0], p[1], 8, SPOT.astra);
      }
    }
    burst(ctx, c, slot[0], slot[1], { t0: C.resolvendo + 0.2, color: SPOT.astra, seed: 82, n: 22, speed: 520, life: 0.5 });
    glow(ctx, slot[0], slot[1], 60 * (qwen.s / 0.48), SPOT.qwen, 0.6 * k);
  }
  drawTangles(ctx, c, t, slot, qwen.s);
  if (!after) burst(ctx, c, slot[0], slot[1] - 10, { t0: C.problemas, color: SPOT.qwen, seed: 91, n: 18, speed: 600, life: 0.45, dir: -Math.PI / 2, spread: 2.4 });

  // labels: "IA" on Astra, "outra IA" on Qwen
  if (!after) {
    const hA = rgA.head;
    const kA = spring(t, C.ia, { k: 320, damp: 0.42 }) * (1 - seg(t, DIVE0 - 0.05, 0.18, "inBack"));
    if (kA > 0 && !(t > DIVE0 && kA < 0.3)) {
      const lx = hA[0] + 150 * (astra.s / 0.66) + wiggle(t, 0.8, 2) * 4, ly = hA[1] - 62 + wiggle(t, 0.7, 5) * 3;
      line(ctx, c, [[lx - 50, ly + 22], [lx - 70, ly + 44], [hA[0] + 70 * astra.s, hA[1] - 10]], 401, { w: 2.6, alpha: Math.min(1, kA) });
      label(ctx, c, "IA", lx, ly, { k: kA, size: 40, emblem: (g, x, y, r) => openaiMark(g, x, y, r * 0.95, SPOT.ink), accent: SPOT.astra, seed: 402, rot: -0.06 });
    }
    const kQ = spring(t, C.outra, { k: 320, damp: 0.42 }) * (1 + 0.14 * kick(t, C.ia2, { k: 400, damp: 0.3 })) * (1 - seg(t, DIVE0 - 0.02, 0.16, "inBack"));
    if (kQ > 0 && !(t > DIVE0 && kQ < 0.3)) {
      const rq = robotRig(qwen);
      const lx = rq.head[0] - 190 + wiggle(t, 0.9, 7) * 4, ly = rq.head[1] + 118 + wiggle(t, 0.8, 9) * 3;
      line(ctx, c, [[lx + 80, ly - 24], [lx + 105, ly - 60], [rq.head[0] - 60 * qwen.s, rq.head[1] + 30]], 403, { w: 2.6, alpha: Math.min(1, kQ) });
      label(ctx, c, "outra IA", lx, ly, { k: kQ, size: 36, emblem: (g, x, y, r) => qwenMark(g, x, y, r * 0.95), accent: SPOT.qwen, seed: 404, rot: 0.05 });
      if (t > C.ia2 && t < C.ia2 + 0.4) sparkle(ctx, lx + 92, ly - 28, 16 * (1 - (t - C.ia2) / 0.4), SPOT.qwen);
    }
  }
  // the payoff: a check mark pops over happy Qwen, glints around
  if (after) {
    const rq = robotRig(qwen);
    const kc = spring(t, EXIT1 - 0.08, { k: 320, damp: 0.42 });
    if (kc > 0) {
      const x = rq.head[0] + 105, y = rq.head[1] - 75;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.1);
      ctx.scale(kc, kc);
      const disc = ellipse(0, 0, 34, 34, 28);
      spot(ctx, c, disc, SPOT.qwen, 501, { off: [5, 5] });
      ctx.fillStyle = "#fff";
      ctx.fill(path(disc));
      line(ctx, c, disc, 502, { w: 3.4, closed: true });
      line(ctx, c, [[-15, 1], [-4, 13], [17, -13]], 503, { w: 7, color: SPOT.qwen });
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const a = -2.6 + i * 0.7, u = c01((t - EXIT1 + 0.1 - i * 0.03) / 0.3);
        if (u <= 0 || u >= 1) continue;
        sparkle(ctx, rq.head[0] + Math.cos(a) * (60 + 60 * u), rq.head[1] + Math.sin(a) * (50 + 50 * u), 12 * (1 - u) + 3, i % 2 ? SPOT.astra : SPOT.qwen);
      }
    }
    burst(ctx, c, rq.head[0], rq.head[1] - 40, { t0: EXIT1 - 0.06, color: SPOT.qwen, seed: 93, n: 16, speed: 520, life: 0.4, dir: -Math.PI / 2, spread: 2.6 });
  }
}

// ================================================================= interior: the source

const CLOUD = { cx: 545, cy: 600, rx: 365, ry: 168 };
const HOT = [6, 14, 23];

/** order of the net and coils: a nudge per probe touch, then combed straight on "na" → "fonte". */
const orderAt = (t: number) => 0.08 * seg(t, 2.78, 0.2) + 0.08 * seg(t, 3.02, 0.2) + 0.12 * seg(t, C.na, 0.2) + 0.72 * seg(t, C.na + 0.06, C.fonte - C.na - 0.02, "inOutCubic");

/** The probe needle (Astra's tool, seen huge): tapered shaft with collars, white-hot tip. */
function drawNeedle(ctx: Ctx, c: Clock, base: P, tip: P, press: number) {
  const dx = tip[0] - base[0], dy = tip[1] - base[1], L = Math.hypot(dx, dy) || 1;
  const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const at = (u: number, w: number): P => [base[0] + dx * u + nx * w, base[1] + dy * u + ny * w];
  const prof: [number, number][] = [[0, 30], [0.55, 26], [0.6, 20], [0.82, 12], [0.97, 3.5], [1, 0]];
  const shape: Poly = [...prof.map(([u, w]) => at(u, w)), ...prof.slice().reverse().map(([u, w]) => at(u, -w))];
  glowStroke(ctx, [at(0.7, 0), tip], SPOT.astra, 5, { alpha: 0.6 + 0.4 * press, dark: true });
  ctx.save();
  ctx.fillStyle = SPOT.astra;
  ctx.fill(path(shape));
  // highlight band + shading hatch in chalk
  ctx.clip(path(shape));
  ctx.fillStyle = rgba("#ffffff", 0.35);
  ctx.fill(path([at(0, 6), at(0.85, 3), at(0.85, 8), at(0, 18)]));
  ctx.fillStyle = rgba("#000000", 0.28);
  ctx.fill(path([at(0, -30), at(1, 0), at(0, -12)]));
  ctx.restore();
  chalkLine(ctx, c, shape, 701, { w: 2.6, closed: true });
  for (const u of [0.18, 0.3, 0.42, 0.58]) chalkLine(ctx, c, [at(u, -27), at(u, 27)], 710 + u * 100, { w: u === 0.58 ? 3 : 1.6 });
  glow(ctx, tip[0], tip[1], 40 + 50 * press, SPOT.astra, 0.9, { dark: true });
  sparkle(ctx, tip[0], tip[1], 10 + 12 * press, DARK.astraGlow, { dark: true });
}

/** Coiled wires that comb straight with `order` (left to right, the way the probe sweeps). */
function drawCoils(ctx: Ctx, c: Clock, t: number, order: number) {
  const n = 6;
  for (let i = 0; i < n; i++) {
    const y0 = CLOUD.cy - 105 + i * 42;
    const x0 = CLOUD.cx - 300 + (i % 2) * 20, x1 = CLOUD.cx + 300 - (i % 3) * 16;
    const pts: Poly = [];
    const N = 110;
    for (let j = 0; j <= N; j++) {
      const s = j / N;
      const kk = c01(order * 1.7 - s * 0.7);
      const ke = 1 - kk;
      const ph = s * Math.PI * 2 * (5 + (i % 3)) + t * (3 + i * 0.4) + i;
      const amp = (16 + 10 * noise1(s * 3 + i, 40 + i)) * ke * Math.sin(Math.PI * Math.min(1, s * 1.1));
      const drift = (noise1(s * 2.2 + t * 0.6, 60 + i) - 0.5) * 50 * ke;
      pts.push([x0 + (x1 - x0) * s + Math.cos(ph) * amp * 1.3, y0 + Math.sin(ph) * amp + drift + Math.sin(s * 9 + t * 4 + i) * 2.5 * kk]);
    }
    const col = mixHex(SPOT.qwen, "#B9A6FF", order);
    glowStroke(ctx, pts, col, 2.4, { alpha: 0.75 - 0.25 * order, dark: true });
  }
}

/** Faint background of the inside: the head's inner shell arcs and floating weight values. */
function drawShell(ctx: Ctx, c: Clock, t: number) {
  for (let i = 0; i < 4; i++) {
    const r = 420 + i * 70;
    const a0 = -2.7 + t * (0.12 + i * 0.03) * (i % 2 ? -1 : 1), a1 = a0 + 1.6;
    const arc: Poly = [];
    for (let j = 0; j <= 24; j++) {
      const a = a0 + ((a1 - a0) * j) / 24;
      arc.push([CLOUD.cx + Math.cos(a) * r, CLOUD.cy + Math.sin(a) * r * 0.62]);
    }
    chalkLine(ctx, c, arc, 600 + i, { w: 1.6, alpha: 0.28, color: DARK.chalkDim });
  }
  const r = new Rand(611);
  ctx.save();
  ctx.font = `600 15px 'Helvetica Neue', Helvetica, monospace`;
  ctx.textAlign = "center";
  for (let i = 0; i < 26; i++) {
    const x = r.range(80, 1000), y0 = r.range(440, 860), sp = r.range(10, 30);
    const y = 440 + ((y0 - 440 - t * sp) % 420 + 420) % 420;
    const v = (r.next() * 4 - 2).toFixed(2).replace(".", ",");
    ctx.globalAlpha = 0.18 + 0.12 * Math.sin(t * 3 + i);
    ctx.fillStyle = i % 5 === 0 ? DARK.qwenGlow : DARK.chalkDim;
    ctx.fillText(v, x, y);
  }
  ctx.restore();
}

function drawInterior(ctx: Ctx, c: Clock, t: number) {
  paperDark(ctx, W, H, 9);
  drawShell(ctx, c, t);
  const order = orderAt(t);
  const fonte = seg(t, C.fonte, 0.25, "outExpo");
  const hotK = Math.max(seg(t, 2.78, 0.12) * 0.34, seg(t, 3.02, 0.12) * 0.67, seg(t, C.na, 0.12));
  const hotN = t < 3.02 ? 1 : t < C.na ? 2 : 3;
  const st = energyCloud(ctx, c, {
    ...CLOUD,
    color: SPOT.qwen,
    seed: 23,
    k: 0.75 + 0.25 * seg(t, DIVE1, 0.5, "outExpo"),
    intensity: 0.95 + 0.22 * fonte * (1 - seg(t, C.fonte + 0.2, 0.4, "inOutCubic") * 0.6),
    order,
    hot: t > 2.76 ? HOT.slice(0, hotN) : [],
    hotColor: SPOT.astra,
    hotK: Math.min(1, hotK * 1.6),
    speed: 1.3 - 0.5 * order,
    dark: true,
  });
  drawCoils(ctx, c, t, order);

  // the probe needle enters from the upper left (Astra's side) and touches three weights, then the core
  const targets: [number, P][] = [
    [2.56, [-140, 300]],
    [2.76, st.nodes[HOT[0]]],
    [3.0, st.nodes[HOT[1]]],
    [C.na, st.nodes[HOT[2]]],
    [C.fonte - 0.04, [CLOUD.cx, CLOUD.cy]],
    [EXIT0 + 0.2, [CLOUD.cx - 80, CLOUD.cy - 40]],
  ];
  let tip: P = targets[0][1];
  for (let i = 1; i < targets.length; i++) {
    const [ta, pa] = targets[i - 1], [tb, pb] = targets[i];
    if (t >= ta) {
      const u = (t - ta) / (tb - ta - 0.04);
      tip = lerpP(pa, pb, E.outBack(c01(u)));
    }
  }
  const press = Math.max(...[2.76, 3.0, C.na, C.fonte - 0.04].map((tt) => (t >= tt - 0.02 ? Math.exp(-(t - tt) * 9) : 0)));
  const base: P = [tip[0] - 330, tip[1] - 360 + Math.sin(t * 3) * 12];
  // the arc between needle and the weight being edited
  for (const [tt, idx] of [[2.76, HOT[0]], [3.0, HOT[1]], [C.na, HOT[2]]] as [number, number][]) {
    if (t > tt - 0.03 && t < tt + 0.32) tendril(ctx, c, tip, st.nodes[idx], { color: SPOT.astra, seed: 120 + idx, amp: 8, width: 2.6, forks: 1, dark: true, intensity: 1 - (t - tt) / 0.32 });
    burst(ctx, c, st.nodes[idx][0], st.nodes[idx][1], { t0: tt, color: DARK.astraGlow, seed: 130 + idx, n: 18, speed: 460, life: 0.45, dark: true });
  }
  drawNeedle(ctx, c, base, tip, press);

  // "fonte": the whole source snaps into order: flash, ring, sparks in both spot colours
  if (t >= C.fonte - 0.02) {
    const u = t - C.fonte;
    burst(ctx, c, CLOUD.cx, CLOUD.cy, { t0: C.fonte, color: DARK.qwenGlow, seed: 141, n: 40, speed: 1100, life: 0.6, dark: true });
    burst(ctx, c, CLOUD.cx, CLOUD.cy, { t0: C.fonte + 0.03, color: DARK.astraGlow, seed: 142, n: 24, speed: 800, life: 0.5, dark: true });
    if (u < 0.5) {
      const k = c01(u / 0.5);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = rgba(DARK.qwenGlow, 0.8 * (1 - k));
      ctx.lineWidth = 10 * (1 - k) + 1;
      ctx.beginPath();
      ctx.ellipse(CLOUD.cx, CLOUD.cy, 40 + 520 * E.outExpo(k), 30 + 300 * E.outExpo(k), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      glow(ctx, CLOUD.cx, CLOUD.cy, 260 + 300 * k, "#ffffff", 0.3 * (1 - k), { dark: true });
    }
    // orderly layers twinkle once settled
    for (let i = 0; i < 8; i++) {
      const v = c01((u - 0.08 - i * 0.04) / 0.35);
      if (v <= 0 || v >= 1) continue;
      const nd = st.nodes[(i * 5 + 3) % st.nodes.length];
      sparkle(ctx, nd[0], nd[1], 12 * Math.sin(Math.PI * v), "#ffffff", { dark: true });
    }
  }
}

// ================================================================= the stamp (Akira, slams on "fonte")

function drawStamp(ctx: Ctx, c: Clock, t: number) {
  const t0 = C.fonte + 0.02;
  if (t < t0) return;
  const out = seg(t, EXIT0 - 0.02, 0.15, "inBack");
  if (out >= 1) return;
  const u = t - t0;
  const slam = u < 0.1 ? 2.6 - 1.6 * E.inCubic(u / 0.1) : 1 + 0.06 * kick(t, t0 + 0.1, { k: 500, damp: 0.35 });
  const sc = slam * (1 - 0.6 * out);
  const x = 540, y = 772 - out * 40;
  const str = "DIRETO NOS PESOS";
  ctx.save();
  ctx.font = `400 46px ${DISPLAY.impact}`;
  if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = "1px";
  const tw = ctx.measureText(str).width;
  const bw = Math.min(980, tw + 64), bh = 92;
  ctx.translate(x, y);
  ctx.rotate(-0.045 + 0.03 * kick(t, t0 + 0.1, { k: 400, damp: 0.4 }));
  ctx.scale(sc, sc);
  ctx.globalAlpha = c01(u / 0.06) * (1 - out);
  const box = roundRect(-bw / 2, -bh / 2, bw, bh, 12, 4);
  spot(ctx, c, box, SPOT.astra, 801, { off: [9, 9] });
  ctx.fillStyle = "#FBFAF6";
  ctx.fill(path(box));
  line(ctx, c, box, 802, { w: 5.5, closed: true, color: SPOT.ink });
  line(ctx, c, roundRect(-bw / 2 + 9, -bh / 2 + 9, bw - 18, bh - 18, 7, 4), 803, { w: 2.2, closed: true, color: SPOT.astra });
  ctx.fillStyle = SPOT.astra;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(str, 0, 3);
  // ink grit knocked out of the print
  const r = new Rand(805);
  ctx.fillStyle = "#FBFAF6";
  for (let i = 0; i < 70; i++) ctx.fillRect(r.range(-bw / 2, bw / 2), r.range(-bh / 2, bh / 2), r.range(1, 3), r.range(1, 3));
  ctx.restore();
  // ink splats on impact
  if (u > 0.09 && u < 0.4) {
    const r2 = new Rand(806);
    ctx.save();
    ctx.fillStyle = SPOT.astra;
    ctx.globalAlpha = 1 - (u - 0.09) / 0.31;
    for (let i = 0; i < 12; i++) {
      const a = r2.next() * Math.PI * 2, d = 480 * (0.6 + r2.next() * 0.5) * E.outExpo((u - 0.09) / 0.2);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d * 0.95, y + Math.sin(a) * d * 0.16, 3 + r2.next() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ================================================================= cameras

interface ECam {
  x: number;
  y: number;
  zoom: number;
  rot: number;
}
/** Anchor camera: world point `a` lands on screen point `s` at zoom z. */
const anchor = (a: P, s: P, z: number, rot = 0): ECam => ({ x: a[0] - (s[0] - CEN[0]) / z, y: a[1] - (s[1] - CEN[1]) / z, zoom: z, rot });

/** The exterior camera in canvas space (applied over the iso room). */
function extCam(t: number, slot: P): ECam {
  const F: P = [540, 570];
  if (t < DIVE0) {
    const ax = track(t, [{ t: 0, v: 540 }, { t: 1.0, v: 528, ease: "inOutCubic" }, { t: 1.62, v: 545, ease: "inOutCubic" }, { t: 2.0, v: 640, ease: "whizz" }, { t: DIVE0, v: 650, ease: "outCubic" }]);
    const z = track(t, [{ t: 0, v: 1.0 }, { t: 1.0, v: 1.05, ease: "inOutCubic" }, { t: 1.62, v: 1.07, ease: "inOutCubic" }, { t: 2.0, v: 1.2, ease: "whizz" }, { t: DIVE0, v: 1.22, ease: "outCubic" }]);
    const sx = lerp(540, 600, seg(t, 1.62, 0.4, "whizz"));
    const shake = 7 * kick(t, C.problemas, { k: 900, damp: 0.25 }) + 4 * kick(t, C.resolvendo + 0.2, { k: 900, damp: 0.25 });
    return anchor([ax, F[1]], [sx + shake, F[1] + shake * 0.5], z, 0.012 * Math.sin(t * 1.3));
  }
  if (t < EXIT0) {
    // anticipation: ease back a touch, then the whizz into the hatch (fastest around "direto")
    const pre = anchor([650, F[1]], [600, F[1]], 1.22);
    const zAnt = track(t, [{ t: DIVE0, v: 1.22 }, { t: DIVE1, v: 1.12, ease: "outCubic" }]);
    const kd = E.whizz(c01((t - DIVE1) / (DIVE2 - DIVE1)));
    const ka = E.inOutCubic(c01((t - DIVE1 + 0.04) / (DIVE2 - DIVE1)));
    const z = t < DIVE1 ? zAnt : Math.exp(lerp(Math.log(1.12), Math.log(ZF), kd));
    const preScreen: P = [(slot[0] - pre.x) * 1.12 + CEN[0], (slot[1] - pre.y) * 1.12 + CEN[1]];
    const sScreen = lerpP(preScreen, CEN, ka);
    const c0 = t < DIVE1 ? anchor([650, F[1]], [600, F[1]], zAnt) : anchor(slot, sScreen, z, 0.25 * kd * (1 - kd) * 2);
    return c0;
  }
  // whip back out: zoom from the hatch to the room with a fast start and a long settle, a roll that unwinds
  const k = E.outExpo(c01((t - EXIT0) / (EXIT1 - EXIT0)));
  const z = Math.exp(lerp(Math.log(ZF), Math.log(1.0), k));
  const s = lerpP(CEN, [540, 620], k);
  const a = lerpP(slot, [540, 620], Math.pow(k, 3));
  return anchor(a, s, z, 0.38 * (1 - E.outBack(c01((t - EXIT0) / (EXIT1 - EXIT0 + 0.08)))));
}

/** The interior camera (inside the head): push-in settle after the dive, punches on the zaps and on "fonte". */
function intCam(t: number): ECam {
  const z = track(t, [{ t: DIVE1, v: 1.9 }, { t: 2.95, v: 1.0, ease: "outExpo" }, { t: C.fonte - 0.05, v: 1.07, ease: "inOutCubic" }, { t: C.fonte + 0.1, v: 1.16, ease: "outExpo" }, { t: EXIT0, v: 1.1, ease: "inOutCubic" }, { t: EXIT1, v: 0.9, ease: "inCubic" }]);
  const punch = 0.03 * (kick(t, 2.76, { k: 700, damp: 0.3 }) + kick(t, 3.0, { k: 700, damp: 0.3 }) + kick(t, C.na, { k: 700, damp: 0.3 }));
  const sh = 9 * kick(t, C.fonte, { k: 1000, damp: 0.22 });
  const rot = track(t, [{ t: DIVE1, v: -0.32 }, { t: 2.95, v: 0, ease: "outExpo" }, { t: EXIT0, v: 0.02, ease: "linear" }]);
  const ax = 545 + wiggle(t, 0.5, 4) * 10;
  return anchor([ax, 620], [540 + sh, 620 - sh * 0.6], z * (1 + punch), rot);
}

const applyE = (ctx: Ctx, e: ECam) => {
  ctx.translate(CEN[0], CEN[1]);
  if (e.rot) ctx.rotate(e.rot);
  ctx.scale(e.zoom, e.zoom);
  ctx.translate(-e.x, -e.y);
};

/** Portal radius in exterior px (0 = closed) and the slot→circle morph amount. */
function portalAt(t: number): { r: number; m: number } {
  if (t < DIVE1 + 0.02) return { r: 0, m: 0 };
  if (t < EXIT0) {
    const k = seg(t, DIVE1 + 0.02, DIVE2 - DIVE1 - 0.02, "inCubic");
    return { r: lerp(19, 120, k), m: seg(t, DIVE1 + 0.02, 0.18, "inOutCubic") };
  }
  const k = c01((t - EXIT0) / (EXIT1 - EXIT0 - 0.08));
  return { r: lerp(120, 0, E.outCubic(k)), m: 1 - seg(t, EXIT0 + 0.1, 0.14, "inOutCubic") };
}

// ================================================================= paint

export function paint(ctx: Ctx, c: Clock, w: number, h: number): void {
  const t = c.t;
  const cm = cam3At(t);
  const cast = castAt(t, cm);
  // the slot used by the cameras: frozen at the dive while inside, the exit angle after
  const slot = cast.slot;
  const ec = extCam(t, slot);
  const po = portalAt(t);
  const covered = po.r * ec.zoom > Math.hypot(w, h) * 0.75 && po.m > 0.98;

  setDark(ctx, false);
  if (!covered) {
    ctx.save();
    applyE(ctx, ec);
    drawExterior(ctx, c, t, cast);
    ctx.restore();
  }
  if (po.r > 0.5) {
    // the portal: slot outline morphing into a circle around the hatch, opening onto the inside
    const shape = morphPoly(SLOT_U, CIRC_U, po.m, 64).map(([x, y]) => [slot[0] + x * po.r, slot[1] + y * po.r] as P);
    ctx.save();
    applyE(ctx, ec);
    ctx.save();
    ctx.clip(path(shape));
    ctx.translate(slot[0], slot[1]);
    ctx.scale(1 / ZF, 1 / ZF);
    ctx.translate(-CEN[0], -CEN[1]);
    ctx.fillStyle = DARK.paper;
    ctx.fillRect(-2000, -2000, w + 4000, h + 4000);
    applyE(ctx, intCam(t));
    drawInterior(ctx, c, t);
    ctx.restore();
    setDark(ctx, false);
    if (!covered) {
      // portal rim: glow + boiling ink
      const z = ec.zoom;
      glowStroke(ctx, shape, SPOT.qwen, 3 / z, { closed: true, dark: false, alpha: 0.9 });
      line(ctx, c, shape, 901, { w: 4 / z, closed: true, step: 4 / z });
    }
    ctx.restore();
  }
  // camera smear: radial streaks while diving / pulling out, chalk-coloured when the inside dominates
  const dt = 1 / 120;
  const ea = extCam(t - dt, castAt(t - dt, cam3At(t - dt)).slot), eb = extCam(t + dt, castAt(t + dt, cam3At(t + dt)).slot);
  const vx = -((eb.x - ea.x) / (2 * dt)) * ec.zoom, vy = -((eb.y - ea.y) / (2 * dt)) * ec.zoom;
  const cm2: Cam2 = { x: ec.x, y: ec.y, zoom: ec.zoom, rot: ec.rot, vx, vy, vzoom: (Math.log(eb.zoom) - Math.log(ea.zoom)) / (2 * dt), speed: Math.hypot(vx, vy) };
  const inside = t >= DIVE2 - 0.1 && t < EXIT0 + 0.12;
  camSmear(ctx, cm2, w, h, c, { color: inside ? DARK.chalk : SPOT.ink, seed: 33, ghost: !inside, threshold: 2600 });
  drawStamp(ctx, c, t);
  setDark(ctx, false);
}
