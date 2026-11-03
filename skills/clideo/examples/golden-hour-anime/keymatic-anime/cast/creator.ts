/**
 * The Keymatic creator in the anime style: brown skin, voluminous dark-brown curls to the shoulders, gold hoop
 * earrings, an oversized cream t-shirt, wide orange trousers and cream sneakers. Cute anime proportions (about five
 * heads tall), simple face: big dark-brown eyes with two highlights, thick upper lash line, small nose, small mouth.
 *
 * Units: the face is ~117 units tall; the pelvis is the origin of body space; `pose.s` maps units to pixels.
 * Head space has its origin at the face centre (eye line ≈ y −2).
 */
import {
  Ctx, Poly, P, path, smooth, cel, ink, capsule, ellipse, rotateAround, blob, curvePts,
  glow, rgba, mix, TAU, Rand, transform, resample,
} from "../../../lib/anime";

export const HER = {
  skin: "#a86a4b",
  skinShade: "#7d4834",
  skinCore: "#62372a",
  skinRim: "#f7b985",
  blush: "#d9796a",
  hair: "#34201a",
  hairShade: "#1f120c",
  hairRim: "#c27d48",
  hairHi: "#6e4329",
  hairLine: "#170c07",
  tee: "#efe3cf",
  teeShade: "#c7ada6",
  teeRim: "#fffaf0",
  pants: "#e0702f",
  pantsShade: "#b04d2b",
  pantsCore: "#8c3a24",
  pantsRim: "#ffb57c",
  shoe: "#f1e9de",
  shoeShade: "#c8b6ad",
  sole: "#ddd0c2",
  gold: "#f0c25a",
  goldShade: "#a8792a",
  ink: "#3b2216",
  sclera: "#fbf3e8",
  iris: "#2b170e",
  irisLow: "#8a5230",
  mouth: "#5b2620",
  tongue: "#c76a5f",
};

export interface Arm {
  /** upper-arm angle (0 = down, + towards screen right) and elbow bend */
  a: number;
  b: number;
  hand?: "open" | "grip";
  /** draw this arm in front of the torso */
  front?: boolean;
}

export interface Leg {
  a: number;
  b: number;
}

export type Mouth = "line" | "smile" | "open" | "o" | "wavy" | "grin" | "none";

export interface Face {
  /** eye openness: 0 closed … 1 open … 1.25 wide */
  lid?: number;
  /** iris scale (0.7 = shocked small irises) */
  iris?: number;
  lookX?: number;
  lookY?: number;
  /** brows: + raised, − lowered; worry knits them up in the middle */
  brow?: number;
  worry?: number;
  mouth?: Mouth;
  mouthOpen?: number;
  blush?: number;
  /** closed happy eyes (^ ^) */
  happy?: number;
  /** closed calm eyes (gentle downward arcs) */
  calm?: number;
}

export interface HerPose {
  x: number;
  y: number;
  s: number;
  lean?: number;
  headTilt?: number;
  /** −1 … 1: head turned towards screen left/right */
  turn?: number;
  /** look down (units the face drops/compresses) */
  nod?: number;
  armL?: Arm;
  armR?: Arm;
  legL?: Leg;
  legR?: Leg;
  sit?: number;
  noLegs?: boolean;
  face?: Face;
  light?: number;
  /** hair secondary motion, units */
  hairBounce?: number;
  /** draw only part of her: "body" leaves out the front arms, "arms" draws only the front arms (props in between) */
  layer?: "all" | "body" | "arms";
  /** a prop held in the hand: drawn in body space after the hand (hand centre, forearm angle) */
  holdR?: (ctx: Ctx, hand: P, ang: number) => void;
  holdL?: (ctx: Ctx, hand: P, ang: number) => void;
}

const dir = (a: number): P => [Math.sin(a), Math.cos(a)];
const add = (p: P, d: P, k: number): P => [p[0] + d[0] * k, p[1] + d[1] * k];

const J = {
  neckTop: [0, -200] as P,
  headC: [0, -252] as P,
  shL: [-50, -163] as P,
  shR: [50, -163] as P,
  hipL: [-25, 8] as P,
  hipR: [25, 8] as P,
};
const UPPER = 82;
const FORE = 74;
export const ARM_REST_L: Arm = { a: -0.12, b: 0.08 };
export const ARM_REST_R: Arm = { a: 0.12, b: -0.08 };

interface Pen {
  u: number;
  s: number;
  L: number;
  LW: number;
}
const line = (ctx: Ctx, pen: Pen, poly: Poly, k: number, seed: string, heavy = 0.8, closed = true) =>
  ink(ctx, poly, { width: pen.LW * k, color: HER.ink, light: pen.L, heavy, vary: 0.2, seed, step: 2.4 * pen.u, px: pen.s, closed });
const strokeLine = (ctx: Ctx, pen: Pen, pts: Poly, k: number, color: string, seed: string, alpha = 1) =>
  ink(ctx, pts, { width: pen.LW * k, color, closed: false, vary: 0.25, seed, step: 1.6 * pen.u, px: pen.s, alpha });

/* -------- landmarks for props and effects -------- */

function armChain(sh: P, a: Arm) {
  const el = add(sh, dir(a.a), UPPER);
  const wr = add(el, dir(a.a + a.b), FORE);
  const hand = add(wr, dir(a.a + a.b), 11);
  return { el, wr, hand };
}

/** Screen position of a body-space point after the lean. */
export function herBody(pose: HerPose, p: P): P {
  const q = rotateAround(p, [0, 0], pose.lean ?? 0);
  return [pose.x + q[0] * pose.s, pose.y + q[1] * pose.s];
}

/** Screen position of a head-space point (face centre = [0, 0]). */
export function herHead(pose: HerPose, p: P): P {
  const tilt = pose.headTilt ?? 0;
  const q = rotateAround([J.headC[0] + p[0], J.headC[1] + p[1] + (pose.nod ?? 0) * 4], J.neckTop, tilt);
  return herBody(pose, q);
}

/** Screen position of a hand. */
export function herHand(pose: HerPose, side: -1 | 1): P {
  const a = side < 0 ? pose.armL ?? ARM_REST_L : pose.armR ?? ARM_REST_R;
  return herBody(pose, armChain(side < 0 ? J.shL : J.shR, a).hand);
}

/* -------- drawing -------- */

export function drawCreator(ctx: Ctx, pose: HerPose): void {
  const s = pose.s;
  const u = 1 / s;
  const light = pose.light ?? -0.75;
  const lean = pose.lean ?? 0;
  const LWpx = Math.min(4.2, Math.max(1.5, 0.6 + s * 0.85));
  const pen: Pen = { u, s, L: light, LW: LWpx * u };

  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.scale(s, s);

  if (!pose.noLegs && (pose.layer ?? "all") !== "arms") {
    if ((pose.sit ?? 0) >= 0.5) {
      drawSeatedShin(ctx, pen, -1, pose.legL ?? { a: 0.04, b: 0 });
      drawSeatedShin(ctx, pen, 1, pose.legR ?? { a: -0.04, b: 0 });
      drawLap(ctx, pen);
    } else {
      drawLeg(ctx, pen, J.hipL, pose.legL ?? { a: 0.04, b: -0.02 }, -1, pose.sit ?? 0);
      drawLeg(ctx, pen, J.hipR, pose.legR ?? { a: -0.04, b: 0.02 }, 1, pose.sit ?? 0);
    }
  }

  ctx.save();
  ctx.rotate(lean);
  const bp: Pen = { ...pen, L: light - lean };
  const hp: Pen = { ...bp, L: bp.L - (pose.headTilt ?? 0) };

  if ((pose.layer ?? "all") !== "arms") {
    ctx.save();
    headSpace(ctx, pose);
    drawHairBack(ctx, hp, pose);
    ctx.restore();
  }

  const armL = pose.armL ?? ARM_REST_L;
  const armR = pose.armR ?? ARM_REST_R;
  const layer = pose.layer ?? "all";
  if (layer !== "arms") {
    if (!armL.front) drawArm(ctx, bp, J.shL, armL, -1, pose.holdL);
    if (!armR.front) drawArm(ctx, bp, J.shR, armR, 1, pose.holdR);
    drawNeck(ctx, bp, pose);
    drawTee(ctx, bp);
    if (!armL.front) drawSleeve(ctx, bp, J.shL, armL, -1);
    if (!armR.front) drawSleeve(ctx, bp, J.shR, armR, 1);
  }
  if (layer !== "body") {
    if (armL.front) {
      drawArm(ctx, bp, J.shL, armL, -1, pose.holdL);
      drawSleeve(ctx, bp, J.shL, armL, -1);
    }
    if (armR.front) {
      drawArm(ctx, bp, J.shR, armR, 1, pose.holdR);
      drawSleeve(ctx, bp, J.shR, armR, 1);
    }
  }
  if (layer !== "arms") {
    ctx.save();
    headSpace(ctx, pose);
    drawHead(ctx, hp, pose);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Two-bone IK: the arm angles that put her hand on a screen point (elbow bent outwards). Use the result as
 * `armL`/`armR` of the same pose.
 */
export function herReach(pose: HerPose, side: -1 | 1, target: P, extra: Partial<Arm> = {}): Arm {
  const lean = pose.lean ?? 0;
  const local = rotateAround([(target[0] - pose.x) / pose.s, (target[1] - pose.y) / pose.s], [0, 0], -lean);
  const sh = side < 0 ? J.shL : J.shR;
  const L1 = UPPER;
  const L2 = FORE + 11;
  let dx = local[0] - sh[0];
  let dy = local[1] - sh[1];
  let d = Math.hypot(dx, dy);
  const maxD = L1 + L2 - 0.5;
  if (d > maxD) {
    dx *= maxD / d;
    dy *= maxD / d;
    d = maxD;
  }
  const phi = Math.atan2(dx, dy);
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const alpha = Math.acos(cosA);
  const pick = (a: number) => {
    const el = add(sh, dir(a), L1);
    const b = Math.atan2(sh[0] + dx - el[0], sh[1] + dy - el[1]) - a;
    return { a, b, ex: el[0] };
  };
  const c1 = pick(phi + alpha);
  const c2 = pick(phi - alpha);
  const best = c1.ex * side > c2.ex * side ? c1 : c2;
  return { a: best.a, b: best.b, hand: "open", front: true, ...extra };
}

function headSpace(ctx: Ctx, pose: HerPose): void {
  ctx.translate(J.neckTop[0], J.neckTop[1]);
  ctx.rotate(pose.headTilt ?? 0);
  ctx.translate(J.headC[0] - J.neckTop[0], J.headC[1] - J.neckTop[1] + (pose.nod ?? 0) * 4);
}

function drawNeck(ctx: Ctx, pen: Pen, pose: HerPose): void {
  const neck = capsule([0, -212], [0, -166], 14.5, 16, 8);
  const p = path(neck);
  cel(ctx, p, { base: HER.skin, shade: HER.skinShade, shadeDepth: 6, light: pen.L });
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = HER.skinShade;
  ctx.beginPath();
  ctx.ellipse(-2 + (pose.turn ?? 0) * 3, -204, 20, 14, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  line(ctx, pen, neck, 0.8, "neck");
}

function drawTee(ctx: Ctx, pen: Pen): void {
  const tee: Poly = [
    [-19, -178], [-44, -173], [-58, -162], [-61, -130], [-56, -84], [-57, -34], [-63, 2],
    [-30, 9], [0, 7], [30, 9], [63, 2], [57, -34], [56, -84], [61, -130], [58, -162], [44, -173], [19, -178],
    [10, -170], [0, -167], [-10, -170],
  ];
  cel(ctx, smooth(tee, true, 0.8), { base: HER.tee, shade: HER.teeShade, shadeDepth: 15, rim: HER.teeRim, rimWidth: 3, light: pen.L });
  // soft folds
  strokeLine(ctx, pen, curvePts([-36, -112], [-28, -74], [-40, -28]), 0.55, HER.teeShade, "tee-c1");
  strokeLine(ctx, pen, curvePts([28, -140], [34, -104], [24, -66]), 0.5, HER.teeShade, "tee-c2");
  strokeLine(ctx, pen, curvePts([-10, -20], [4, -10], [18, -18]), 0.45, HER.teeShade, "tee-c3");
  // collar band
  strokeLine(ctx, pen, curvePts([-20, -177], [0, -160], [20, -177]), 0.9, HER.ink, "collar");
  line(ctx, pen, tee, 1, "tee", 0.8);
}

function drawArm(ctx: Ctx, pen: Pen, sh: P, a: Arm, side: number, hold?: (ctx: Ctx, hand: P, ang: number) => void): void {
  const { el, wr, hand } = armChain(sh, a);
  const upper = capsule(add(sh, dir(a.a), 16), el, 11.2, 9.6, 6);
  cel(ctx, path(upper), { base: HER.skin, shade: HER.skinShade, shadeDepth: 4.5, rim: HER.skinRim, rimWidth: 1.6, light: pen.L });
  line(ctx, pen, upper, 0.75, `ua${side}`);
  const fore = capsule(el, wr, 9.6, 7.8, 6);
  cel(ctx, path(fore), { base: HER.skin, shade: HER.skinShade, shadeDepth: 4, rim: HER.skinRim, rimWidth: 1.5, light: pen.L });
  line(ctx, pen, fore, 0.75, `fa${side}`);
  const hd = dir(a.a + a.b);
  drawHand(ctx, pen, hand, Math.atan2(hd[1], hd[0]), side, a.hand ?? "open");
  if (hold) {
    ctx.save();
    hold(ctx, hand, Math.atan2(hd[1], hd[0]));
    ctx.restore();
  }
}

function drawSleeve(ctx: Ctx, pen: Pen, sh: P, a: Arm, side: number): void {
  const d = dir(a.a);
  const n: P = [d[1], -d[0]];
  const sleeve = capsule(add(sh, d, 4), add(sh, d, 42), 15.5, 15.5, 10);
  cel(ctx, smooth(sleeve, true, 0.8), { base: HER.tee, shade: HER.teeShade, shadeDepth: 7, rim: HER.teeRim, rimWidth: 2.5, light: pen.L });
  // the opening's inner edge and a fold
  const end = add(sh, d, 42);
  strokeLine(ctx, pen, curvePts(add(end, n, -14), add(add(end, d, -4), n, 0), add(end, n, 14)), 0.5, HER.teeShade, `so${side}`);
  strokeLine(ctx, pen, curvePts(add(add(sh, d, 14), n, side * 4), add(add(sh, d, 24), n, side * 7), add(add(sh, d, 33), n, side * 5)), 0.45, HER.teeShade, `sf${side}`);
  line(ctx, pen, sleeve, 0.9, `sl${side}`);
}

function drawHand(ctx: Ctx, pen: Pen, c: P, ang: number, side: number, kind: "open" | "grip"): void {
  const palm = transform(kind === "grip" ? ellipse(0, 0, 9.5, 8.5, 20) : ellipse(1.5, 0, 11.5, 8.5, 20), { x: c[0], y: c[1], rot: ang });
  const tAng = ang - side * 1.0;
  const t0: P = [c[0] - Math.cos(ang) * 3, c[1] - Math.sin(ang) * 3];
  const thumb = capsule(t0, [t0[0] + Math.cos(tAng) * 11, t0[1] + Math.sin(tAng) * 11], 3.8, 3.1, 5);
  for (const [part, k] of [[palm, "p"], [thumb, "t"]] as [Poly, string][]) {
    cel(ctx, smooth(part), { base: HER.skin, shade: HER.skinShade, shadeDepth: 3, rim: HER.skinRim, rimWidth: 1.3, light: pen.L });
    line(ctx, pen, part, 0.65, `hand${side}${k}`);
  }
  if (kind === "open") {
    for (const k of [-0.35, 0.3]) {
      const nx = Math.cos(ang + Math.PI / 2) * k * 8;
      const ny = Math.sin(ang + Math.PI / 2) * k * 8;
      const p0: P = [c[0] + Math.cos(ang) * 5 + nx, c[1] + Math.sin(ang) * 5 + ny];
      strokeLine(ctx, pen, [p0, [p0[0] + Math.cos(ang) * 5, p0[1] + Math.sin(ang) * 5]], 0.45, HER.skinCore, `fing${k}`);
    }
  }
}

/** Seated, seen from the front: the thighs come towards the camera, so the lap reads as one wide shape. */
function drawLap(ctx: Ctx, pen: Pen): void {
  const lap: Poly = [
    [-60, -10], [-70, 14], [-68, 38], [-54, 54], [-30, 56], [-10, 50], [0, 44], [10, 50], [30, 56], [54, 54], [68, 38], [70, 14], [60, -10],
  ];
  cel(ctx, smooth(lap, true, 0.8), { base: HER.pants, shade: HER.pantsShade, shadeDepth: 12, core: HER.pantsCore, coreDepth: 4, rim: HER.pantsRim, rimWidth: 3, light: pen.L });
  // light on the tops of the thighs
  ctx.save();
  ctx.clip(smooth(lap, true, 0.8));
  ctx.fillStyle = rgba(HER.pantsRim, 0.35);
  ctx.beginPath();
  ctx.ellipse(-30, 16, 26, 14, 0, 0, TAU);
  ctx.ellipse(32, 16, 26, 14, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  strokeLine(ctx, pen, curvePts([0, 10], [-1, 26], [0, 40]), 0.7, HER.pantsCore, "lap-c");
  strokeLine(ctx, pen, curvePts([-48, 30], [-36, 38], [-22, 40]), 0.5, HER.pantsShade, "lap-kl");
  strokeLine(ctx, pen, curvePts([48, 30], [36, 38], [22, 40]), 0.5, HER.pantsShade, "lap-kr");
  line(ctx, pen, lap, 1, "lap");
}

function drawSeatedShin(ctx: Ctx, pen: Pen, side: number, leg: Leg): void {
  const kn: P = [side * 34, 42];
  const d2 = dir(leg.a + leg.b);
  const n2: P = [d2[1], -d2[0]];
  const an = add(kn, d2, 98);
  const hem = add(an, d2, 4);
  const pant: Poly = [add(kn, n2, 27), add(hem, n2, 31), add(add(hem, n2, 9), d2, 3), add(add(hem, n2, -9), d2, 3), add(hem, n2, -31), add(kn, n2, -27)];
  const toe = side * 0.18;
  const sc: P = [an[0] + side * 4, an[1] + 12];
  const shoe = transform(ellipse(0, 0, 22, 12, 24), { x: sc[0], y: sc[1], rot: toe });
  cel(ctx, smooth(shoe), { base: HER.shoe, shade: HER.shoeShade, shadeDepth: 5, rim: "#ffffff", rimWidth: 1.5, light: pen.L });
  const sole = transform([[-23, 5], [23, 5], [21, 12], [-21, 12]] as Poly, { x: sc[0], y: sc[1], rot: toe });
  ctx.fillStyle = HER.sole;
  ctx.fill(smooth(sole));
  line(ctx, pen, shoe, 0.8, `sshoe${side}`);
  cel(ctx, smooth(pant, true, 0.6), { base: HER.pants, shade: HER.pantsShade, shadeDepth: 11, core: HER.pantsCore, coreDepth: 4, rim: HER.pantsRim, rimWidth: 2.5, light: pen.L });
  strokeLine(ctx, pen, curvePts(add(add(kn, d2, 20), n2, 8), add(add(kn, d2, 60), n2, 2), add(add(hem, d2, -14), n2, 12)), 0.5, HER.pantsShade, `spf${side}`);
  line(ctx, pen, pant, 1, `spant${side}`);
}

function drawLeg(ctx: Ctx, pen: Pen, hip: P, leg: Leg, side: number, sit: number): void {
  const thighLen = 120 * (1 - sit * 0.8);
  const kn = add(hip, dir(leg.a), thighLen);
  const an = add(kn, dir(leg.a + leg.b), 118);
  const d1 = dir(leg.a);
  const d2 = dir(leg.a + leg.b);
  const n1: P = [d1[1], -d1[0]];
  const n2: P = [d2[1], -d2[0]];
  const wHip = 31 + sit * 6;
  const wKnee = 27 + sit * 7;
  const wHem = 33;
  const hem = add(an, d2, 4);
  const pant: Poly = [
    add(add(hip, d1, -14), n1, wHip), add(kn, n1, wKnee), add(hem, n2, wHem),
    add(add(hem, n2, wHem * 0.3), d2, 3), add(add(hem, n2, -wHem * 0.3), d2, 3),
    add(hem, n2, -wHem), add(kn, n2, -wKnee), add(add(hip, d1, -14), n1, -wHip),
  ];
  const toe = side * 0.22;
  const sc: P = [an[0] + side * 5, an[1] + 12];
  const shoe = transform(ellipse(0, 0, 23, 12, 24), { x: sc[0], y: sc[1], rot: toe });
  cel(ctx, smooth(shoe), { base: HER.shoe, shade: HER.shoeShade, shadeDepth: 5, rim: "#ffffff", rimWidth: 1.5, light: pen.L });
  const sole = transform([[-24, 5], [24, 5], [22, 12], [-22, 12]] as Poly, { x: sc[0], y: sc[1], rot: toe });
  ctx.fillStyle = HER.sole;
  ctx.fill(smooth(sole));
  line(ctx, pen, shoe, 0.8, `shoe${side}`);
  cel(ctx, smooth(pant, true, 0.6), { base: HER.pants, shade: HER.pantsShade, shadeDepth: 12, core: HER.pantsCore, coreDepth: 4, rim: HER.pantsRim, rimWidth: 2.5, light: pen.L });
  strokeLine(ctx, pen, curvePts(add(kn, n1, wKnee * 0.35), add(add(kn, d2, 30), n2, wKnee * 0.1), add(add(hem, d2, -16), n2, wHem * 0.35)), 0.55, HER.pantsShade, `pf${side}`);
  if (sit > 0.3) strokeLine(ctx, pen, curvePts(add(kn, n2, -wKnee * 0.7), add(add(kn, d2, 4), n2, 0), add(kn, n2, wKnee * 0.7)), 0.55, HER.pantsShade, `pk${side}`);
  line(ctx, pen, pant, 1, `pant${side}`);
}

/* -------- hair -------- */

type Curl = [number, number, number];
interface HairGeo {
  outline: Poly;
  locks: Poly[];
  fringe: Curl[];
  sides: Curl[];
}
let HAIR: HairGeo | null = null;
function hair(): HairGeo {
  if (HAIR) return HAIR;
  const r = new Rand("her-hair");
  // silhouette of the curly mass (head space), with a scalloped edge of small curls
  const base: Poly = [
    [0, -94], [30, -91], [55, -78], [71, -54], [79, -22], [81, 12], [80, 44], [74, 72], [62, 90], [46, 84],
    [40, 60], [30, 48], [14, 44], [0, 44], [-14, 44], [-30, 48], [-40, 60], [-46, 84], [-62, 90], [-74, 72],
    [-80, 44], [-81, 12], [-79, -22], [-71, -54], [-55, -78], [-30, -91],
  ];
  const outline: Poly = [];
  let along = 0;
  const pts = resample(base, 4, true);
  pts.forEach(([x, y], i) => {
    if (i) along += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    const cx = 0;
    const cy = -10;
    const d = Math.hypot(x - cx, y - cy) || 1;
    const bump = 5.5 * Math.abs(Math.sin(along * 0.2)) + r.range(-0.8, 0.8);
    outline.push([x + ((x - cx) / d) * bump, y + ((y - cy) / d) * bump]);
  });
  // ringlets: springs flowing from the crown out and down to the edge
  const locks: Poly[] = [];
  const N = 20;
  for (let i = 0; i < N; i++) {
    const th = -Math.PI * (0.97 - (0.94 * i) / (N - 1)) + r.range(-0.05, 0.05);
    const c = Math.cos(th);
    const sn = Math.sin(th);
    const root: P = [c * 38, -34 + sn * 34];
    const side = Math.abs(c);
    const tip: P = [c * r.range(70, 78), (-30 + sn * 60) * (1 - side ** 2.2) + r.range(48, 82) * side ** 2.2];
    const ctrl: P = [root[0] + c * 34, root[1] + sn * 26];
    const raw: Poly = [];
    for (let k = 0; k <= 28; k++) {
      const t = k / 28;
      const u = 1 - t;
      raw.push([u * u * root[0] + 2 * u * t * ctrl[0] + t * t * tip[0], u * u * root[1] + 2 * u * t * ctrl[1] + t * t * tip[1]]);
    }
    const lam = r.range(12, 16);
    const amp = r.range(3.8, 5.2);
    const ph = r.range(0, 6);
    let s0 = 0;
    const lock: Poly = raw.map((p, k) => {
      if (k) s0 += Math.hypot(p[0] - raw[k - 1][0], p[1] - raw[k - 1][1]);
      const q = raw[Math.min(raw.length - 1, k + 1)];
      const o = raw[Math.max(0, k - 1)];
      const tx = q[0] - o[0];
      const ty = q[1] - o[1];
      const l = Math.hypot(tx, ty) || 1;
      const w = amp * Math.min(1, k / 6) * Math.sin((s0 / lam) * Math.PI * 2 + ph);
      return [p[0] - (ty / l) * w, p[1] + (tx / l) * w] as P;
    });
    locks.push(lock);
  }
  const fringe: Curl[] = [];
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const a = Math.PI * (1.04 + t * 0.92);
    fringe.push([Math.cos(a) * 45 + r.range(-2, 2), -48 + Math.sin(a) * 15 + r.range(-2, 2), r.range(8.5, 11)]);
  }
  const sides: Curl[] = [];
  for (const sd of [-1, 1]) {
    sides.push([sd * 46, -32, r.range(9, 10.5)]);
    sides.push([sd * 49, -16, r.range(8.5, 10)]);
    sides.push([sd * 50, 0, r.range(8, 9.5)]);
  }
  HAIR = { outline, locks, fringe, sides };
  return HAIR;
}

/** Ringlets: a dark spring with a lighter spring on top; warm glints on the sunny side. */
function drawLocks(ctx: Ctx, pen: Pen, locks: Poly[], dy: number): void {
  const lx = Math.cos(pen.L);
  const ly = Math.sin(pen.L);
  locks.forEach((lock, i) => {
    const pts = lock.map(([x, y]) => [x, y + dy] as P);
    const mid = pts[Math.floor(pts.length / 2)];
    const lit = (mid[0] * lx + mid[1] * ly) / 70;
    const dark = pts.map(([x, y]) => [x - lx * 1.4, y - ly * 1.4] as P);
    ink(ctx, dark, { width: pen.LW * 2.3, color: HER.hairLine, closed: false, vary: 0.25, seed: `lockd${i}`, step: 1.5 * pen.u, px: pen.s, alpha: 0.75 });
    ink(ctx, pts, { width: pen.LW * 1.35, color: lit > 0.25 ? HER.hairRim : HER.hairHi, closed: false, vary: 0.3, seed: `lockl${i}`, step: 1.5 * pen.u, px: pen.s, alpha: 0.55 + 0.35 * Math.max(0, Math.min(1, lit)) });
  });
}

function curlPath(list: Curl[], dy: number, seed: string, extra?: Poly): Path2D {
  const p = new Path2D();
  if (extra) p.addPath(smooth(extra));
  list.forEach(([x, y, rr], i) => p.addPath(smooth(blob(x, y + dy, rr, `${seed}-${i}`, 0.1, 14, 2))));
  return p;
}

/** One highlight arc on the sunny side of each curl and a dark arc tucked under it: the read of ringlets. */
function curlMarks(ctx: Ctx, pen: Pen, list: Curl[], dy: number, seed: string, k = 1): void {
  const lx = Math.cos(pen.L);
  const ly = Math.sin(pen.L);
  const la = Math.atan2(ly, lx);
  const r = new Rand(`marks-${seed}`);
  ctx.save();
  ctx.lineCap = "round";
  for (const [x, y, rr] of list) {
    const lit = (x * lx + y * ly) / 80;
    const cy = y + dy;
    if (r.chance(0.6)) {
      ctx.strokeStyle = HER.hairLine;
      ctx.globalAlpha = 0.5 * k;
      ctx.lineWidth = pen.LW * 0.5;
      ctx.beginPath();
      const d0 = la + Math.PI * r.range(0.75, 0.9);
      ctx.arc(x, cy, rr * 0.85, d0, d0 + r.range(0.7, 1.0));
      ctx.stroke();
    }
    if (lit > 0.05) {
      ctx.strokeStyle = lit > 0.35 ? HER.hairRim : HER.hairHi;
      ctx.globalAlpha = (0.4 + 0.45 * Math.min(1, lit)) * k;
      ctx.lineWidth = pen.LW * r.range(0.55, 0.8);
      ctx.beginPath();
      const a0 = la - r.range(0.4, 0.6);
      ctx.arc(x - lx * rr * 0.1, cy - ly * rr * 0.1, rr * 0.55, a0, a0 + r.range(0.7, 1.0));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function hairFill(ctx: Ctx, pen: Pen, p: Path2D, depth: number): void {
  ctx.save();
  ctx.lineWidth = pen.LW * 2;
  ctx.strokeStyle = HER.ink;
  ctx.lineJoin = "round";
  ctx.stroke(p);
  ctx.restore();
  cel(ctx, p, { base: HER.hair, shade: HER.hairShade, shadeDepth: depth, rim: HER.hairRim, rimWidth: 3, light: pen.L });
}

function drawHairBack(ctx: Ctx, pen: Pen, pose: HerPose): void {
  const h = hair();
  const b = (pose.hairBounce ?? 0) * 0.6;
  const mass = smooth(h.outline.map(([x, y]) => [x, y + b * Math.max(0, (y + 40) / 120)] as P));
  hairFill(ctx, pen, mass, 14);
  ctx.save();
  ctx.clip(mass);
  drawLocks(ctx, pen, h.locks, b * 0.5);
  ctx.restore();
}

function drawHead(ctx: Ctx, pen: Pen, pose: HerPose): void {
  const f = pose.face ?? {};
  const turn = pose.turn ?? 0;
  const tx = turn * 9;
  const face: Poly = [
    [-41, -44], [-43, -14], [-41, 8], [-35, 28], [-22, 43], [-7 + tx * 0.6, 53], [6 + tx * 0.6, 53], [22 + tx * 0.2, 43],
    [35, 28], [41, 8], [43, -14], [41, -44], [26, -60], [0, -64], [-26, -60],
  ];
  const fp = smooth(face);
  cel(ctx, fp, { base: HER.skin, shade: HER.skinShade, shadeDepth: 8, rim: HER.skinRim, rimWidth: 2.2, light: pen.L });
  // the fringe's shadow on the forehead
  ctx.save();
  ctx.clip(fp);
  ctx.fillStyle = rgba(HER.skinShade, 0.9);
  ctx.beginPath();
  ctx.moveTo(-50, -70);
  for (let x = -50; x <= 50; x += 5) ctx.lineTo(x, -30 + Math.sin(x * 0.3) * 3 - (1 - Math.cos((x / 50) * Math.PI / 2)) * -6);
  ctx.lineTo(50, -70);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  line(ctx, pen, face, 1, "face", 0.7);
  const blush = f.blush ?? 0.4;
  if (blush > 0) {
    ctx.fillStyle = rgba(HER.blush, 0.38 * blush);
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sd * 25 + tx, 17, 10, 5, 0, 0, TAU);
      ctx.fill();
    }
  }
  for (const sd of [-1, 1]) drawEye(ctx, pen, sd * 19 + tx, -2, sd, turn, f);
  // brows
  const brow = f.brow ?? 0;
  const worry = f.worry ?? 0;
  for (const sd of [-1, 1]) {
    const x0 = sd * 9 + tx;
    const x1 = sd * 29 + tx;
    const y = -24 - brow * 6;
    strokeLine(ctx, pen, curvePts([x0, y - worry * 5], [(x0 + x1) / 2, y - 3.5 + worry * 1.5], [x1, y + worry * 3]), 1.1, HER.hairShade, `brow${sd}`);
  }
  // nose
  const nx = 2 + tx * 1.25;
  strokeLine(ctx, pen, curvePts([nx - 1, 11], [nx + 2.5, 17], [nx - 1.5, 20]), 0.75, HER.skinCore, "nose", 0.9);
  drawMouth(ctx, pen, tx, f);
  // hoops hang below the ear line
  for (const sd of [-1, 1]) {
    const hx = sd * 43 + tx * 0.2;
    ctx.save();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = HER.goldShade;
    ctx.beginPath();
    ctx.ellipse(hx, 30, 7.5, 9.5, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = HER.gold;
    ctx.beginPath();
    ctx.ellipse(hx, 30, 7.5, 9.5, 0, -2.4, 0.9);
    ctx.stroke();
    ctx.restore();
  }
  glow(ctx, 47 + tx * 0.2, 25, 7, "#fff2c0", 0.6);
  // front hair: side curls framing the face, then the fringe
  const h = hair();
  const b = pose.hairBounce ?? 0;
  const sides = curlPath(h.sides, b * 0.8, "side");
  hairFill(ctx, pen, sides, 6);
  curlMarks(ctx, pen, h.sides, b * 0.8, "side");
  const fr = curlPath(h.fringe, b, "fringe");
  hairFill(ctx, pen, fr, 7);
  curlMarks(ctx, pen, h.fringe, b, "fringe");
}

function drawEye(ctx: Ctx, pen: Pen, x: number, y: number, side: number, turn: number, f: Face): void {
  const far = turn * side > 0;
  const wk = far ? 1 - Math.abs(turn) * 0.25 : 1 + Math.abs(turn) * 0.05;
  const w = 21 * wk;
  const h = 24;
  const happy = f.happy ?? 0;
  const calm = f.calm ?? 0;
  if (happy > 0.5 || calm > 0.5) {
    const up = happy > 0.5 ? -1 : 1;
    strokeLine(ctx, pen, curvePts([x - w * 0.55, y + 3], [x, y + 3 + up * 9], [x + w * 0.55, y + 3]), 1.5, HER.ink, `closed${side}`);
    strokeLine(ctx, pen, curvePts([x + side * w * 0.5, y + 2], [x + side * w * 0.65, y], [x + side * w * 0.75, y - 3]), 0.9, HER.ink, `lf${side}`);
    return;
  }
  const lid = f.lid ?? 1;
  const irisK = f.iris ?? 1;
  const top = y - h * 0.5 * Math.min(1.25, lid);
  const bot = y + h * 0.48;
  const inner = x - side * w * 0.5;
  const outer = x + side * w * 0.52;
  const upper = curvePts([inner, y + 1], [x - side * w * 0.08, top - h * 0.2], [outer, y - h * 0.1], 12);
  const lower = curvePts([outer, y - h * 0.1], [x + side * w * 0.05, bot + h * 0.12], [inner, y + 1], 12);
  const sp = smooth([...upper, ...lower], true, 0.5);
  ctx.save();
  ctx.fillStyle = HER.sclera;
  ctx.fill(sp);
  ctx.clip(sp);
  const ix = x + (f.lookX ?? 0) * w * 0.22 - (far ? side * 1.5 : 0);
  const iy = y + 2.5 + (f.lookY ?? 0) * h * 0.18;
  const irx = w * 0.4 * irisK;
  const iry = h * 0.48 * irisK;
  const g = ctx.createLinearGradient(0, iy - iry, 0, iy + iry);
  g.addColorStop(0, HER.iris);
  g.addColorStop(0.5, mix(HER.iris, HER.irisLow, 0.45));
  g.addColorStop(1, HER.irisLow);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(ix, iy, irx, iry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#140a05";
  ctx.beginPath();
  ctx.ellipse(ix, iy - 1, irx * 0.5, iry * 0.52, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba("#6b4a44", 0.35);
  ctx.beginPath();
  ctx.ellipse(x, top - 1, w * 0.85, h * 0.28, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(ix + irx * (0.3 + Math.cos(pen.L) * 0.25), iy - iry * 0.42, irx * 0.38, iry * 0.27, -0.4, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix - irx * 0.35, iy + iry * 0.45, irx * 0.15, 0, TAU);
  ctx.fill();
  ctx.restore();
  ink(ctx, upper, { width: pen.LW * 2.1, closed: false, color: HER.ink, seed: `lash${side}`, vary: 0.15, step: 1.2 * pen.u, px: pen.s });
  strokeLine(ctx, pen, curvePts([outer - side * 1, y - h * 0.12], [outer + side * 3, y - h * 0.24], [outer + side * 5.5, y - h * 0.42]), 1.1, HER.ink, `flick${side}`);
  strokeLine(ctx, pen, lower.slice(2, 9), 0.55, "#5a3a28", `low${side}`, 0.8);
}

function drawMouth(ctx: Ctx, pen: Pen, tx: number, f: Face): void {
  const m = f.mouth ?? "line";
  const mx = tx * 0.9;
  const my = 33;
  const open = f.mouthOpen ?? 0.5;
  const lipColor = "#4b241a";
  switch (m) {
    case "none":
      return;
    case "line":
      strokeLine(ctx, pen, curvePts([mx - 6, my], [mx, my + 1], [mx + 6, my - 0.5]), 0.9, lipColor, "m-line");
      return;
    case "smile":
      strokeLine(ctx, pen, curvePts([mx - 9, my - 2], [mx, my + 5], [mx + 9, my - 2.5]), 1, lipColor, "m-smile");
      return;
    case "wavy": {
      const pts: Poly = [];
      for (let i = 0; i <= 12; i++) pts.push([mx - 9 + i * 1.5, my + Math.sin(i * 1.3) * 1.8]);
      strokeLine(ctx, pen, pts, 0.95, lipColor, "m-wavy");
      return;
    }
    case "o": {
      const o = ellipse(mx, my + 1, 3.6 * (0.6 + open), 4.8 * (0.6 + open), 18);
      ctx.fillStyle = HER.mouth;
      ctx.fill(smooth(o));
      line(ctx, pen, o, 0.7, "m-o", 0);
      return;
    }
    case "open":
    case "grin": {
      const wdt = m === "grin" ? 11 : 8;
      const hgt = (m === "grin" ? 7 : 9) * (0.4 + open);
      const shape: Poly = [[mx - wdt, my - 1.5], [mx, my - 0.5], [mx + wdt, my - 2], [mx + wdt * 0.6, my + hgt * 0.7], [mx, my + hgt], [mx - wdt * 0.6, my + hgt * 0.7]];
      const sp = smooth(shape, true, 0.7);
      ctx.save();
      ctx.fillStyle = HER.mouth;
      ctx.fill(sp);
      ctx.clip(sp);
      ctx.fillStyle = HER.tongue;
      ctx.beginPath();
      ctx.ellipse(mx, my + hgt, wdt * 0.6, hgt * 0.45, 0, 0, TAU);
      ctx.fill();
      if (m === "grin") {
        ctx.fillStyle = "#fff8ef";
        ctx.fillRect(mx - wdt, my - 3, wdt * 2, 3);
      }
      ctx.restore();
      line(ctx, pen, shape, 0.8, "m-open", 0);
      return;
    }
  }
}
