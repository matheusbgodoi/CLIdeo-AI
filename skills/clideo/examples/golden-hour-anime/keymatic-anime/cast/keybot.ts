/**
 * The Keymatic robot in the anime style. The head is traced from the official vector (marca/robo-oficial.svg):
 * speech-bubble frame with its tail, the lightning-bolt crack at the top, the triangular notch on the right, the
 * antenna ball, the side discs and the two vertical pill eyes. The brand mark is never mirrored — the rig turns the
 * gaze, not the head. The body follows the approved 3D character: cream torso with an orange chest disc, orange hips,
 * dark joints, cream limbs, orange mitten hands and chunky orange shoes.
 *
 * Everything is drawn in the SVG's own units (the head is 1766 units wide); `pose.s` maps units to pixels.
 */
import {
  Ctx, Poly, P, svgPolys, path, smooth, cel, ink, capsule, ellipse, roundRect, rotateAround, transform,
  glow, BRAND, mix, rgba, ivy, leafDab, Rand, TAU, curvePts,
} from "../../../lib/anime";

// Official vector paths (Keymatic brand asset), used as geometry.
const D_FRAME =
  "M1394.13,1102.31l131.61-86.61.29-271.01.31-86.02c.44-123.25-95.47-232.37-220.15-239.51l-247.92-.02-128.71,197.1-.3-385.1c13.23-4.61,21.65-10.69,30.83-18.6,50.15-43.18,58.16-114.06,17.14-166.86-25.28-32.53-65.13-49.82-107.5-44.84-54.65,6.42-96.09,50.32-103.41,101.65-7.79,54.62,20.48,105.95,71.87,129.48l.09,187.26-245.6.1-20.38-.38-93.57,1.34c-54.28.78-105.21,25.6-146.23,59.33l-28.95,28.48c-34.41,40.57-58.96,89.82-61.02,144.73-2.28,60.88-.24,120.44-.14,181.17l.15,101.23-.23,49.44.85,140.51.17,34.2.25,311.73c8.82,70.09,48.98,129.47,109,165.97,30.34,18.15,64.61,29.83,100.86,29.99l124.5.58-36.45,264.11,233.13-171.99,124.32-92.41,412.88-.37c115.99-.1,217.36-106.48,213.88-224.64l.73-257.73-132.32-82.32ZM1370.37,1306.37c-.14,66.08-70.03,143.31-141.86,143.33l-683.8.2c-77.51.02-147.04-75.31-147.17-149.09l-.79-444.44c-.04-20.4,8.7-36.35,24.76-46.52l52.78-33.41-.09-108.05,315.9-68.75.85,233.01,110.57-169.36,324.41.2c28.41,6.25,54.55,14.26,75.32,33.03,38.63,32.72,63.21,75.04,70.12,125.91l-.99,483.95Z";
const D_EAR_L =
  "M.73,973.17c.94,62.25-2.87,122.71,1.18,184.65,6.09,93.3,74.02,168.48,166.98,186.95l2.23-72.7-.49-484.59C77.42,804.88,10.7,879.83.73,973.17Z";
const D_EAR_R =
  "M1766.17,975.96c-4.63-94.59-76.32-170.3-167.63-188.68l-.52,55.14.28,502.01c92.14-16.86,163.8-94.49,167.99-190.1l-.12-178.37Z";
const D_EYE_L =
  "M652.93,934.5c-31.51.73-65.27,25.27-65.54,60.4l-1.18,155.82c-.29,38.74,26.18,69.73,64.35,71.58,35.02,1.69,70.89-25.03,71-65.06l.44-163.89c-7.54-34.58-34.81-59.64-69.07-58.85Z";
const D_EYE_R =
  "M1117.59,934.69c-32.97-2.05-70.44,23.55-70.6,60.33l-.77,168.47c7.34,35,34.87,59.55,68.9,58.86,33.46-.68,61.37-26.09,66.46-62.14l.28-154.23c.07-37.38-26.63-68.96-64.27-71.3Z";

interface HeadGeo {
  frame: Poly;
  screen: Poly;
  earL: Poly;
  earR: Poly;
  eyeL: Poly;
  eyeR: Poly;
}

let GEO: HeadGeo | null = null;
function geo(): HeadGeo {
  if (!GEO) {
    const [frame, screen] = svgPolys(D_FRAME, 10);
    GEO = {
      frame,
      screen,
      earL: svgPolys(D_EAR_L, 10)[0],
      earR: svgPolys(D_EAR_R, 10)[0],
      eyeL: svgPolys(D_EYE_L, 8)[0],
      eyeR: svgPolys(D_EYE_R, 8)[0],
    };
  }
  return GEO;
}

/** Landmarks in SVG units (head measured from the official vector; body proportioned after the 3D character). */
export const BOT = {
  headCenter: [884, 1043] as P,
  antennaBall: [872, 118] as P,
  antennaR: 108,
  eyeL: [654, 1078] as P,
  eyeR: [1114, 1078] as P,
  screenCenter: [884, 1025] as P,
  neck: [905, 1660] as P,
  hip: [905, 2300] as P,
  ground: [905, 2850] as P,
  shoulderL: [548, 1860] as P,
  shoulderR: [1262, 1860] as P,
  hipL: [765, 2370] as P,
  hipR: [1045, 2370] as P,
  headTop: 419,
};

export const BOT_COLORS = {
  orange: BRAND.orange,
  orangeShade: "#b94b2b",
  orangeCore: "#963a26",
  orangeRim: "#ffc994",
  orangeSide: "#c4561f",
  cream: "#f3e9dc",
  creamShade: "#c9b2ae",
  creamRim: "#fffaf0",
  dark: "#3d2b23",
  darkShade: "#24170f",
  screen: "#1f1610",
  screenLit: "#2c1f17",
  eye: BRAND.orangeLight,
  eyeHot: "#ffe1b8",
  ink: "#3a2014",
};

export interface Limb {
  /** upper segment angle (0 = straight down, + = towards screen right) */
  a: number;
  /** bend of the lower segment relative to the upper */
  b: number;
}

export interface BotPose {
  /** screen position of the ground point between the feet */
  x: number;
  y: number;
  /** px per SVG unit */
  s: number;
  /** body lean around the hips (radians) */
  lean?: number;
  /** head tilt around the neck */
  headTilt?: number;
  /** head drop (units) — the slump while asleep */
  headDrop?: number;
  /** vertical squash/stretch about the ground point (1 = rest) */
  squash?: number;
  armL?: Limb;
  armR?: Limb;
  /** draw the left/right arm in front of the body (for a sweep across) */
  armLFront?: boolean;
  armRFront?: boolean;
  legL?: Limb;
  legR?: Limb;
  /** eyes */
  eyeOpen?: number;
  lookX?: number;
  lookY?: number;
  happy?: number;
  /** 0 = screen off (asleep), 1 = powered */
  power?: number;
  /** boot flicker 0..1 (a scan band crossing the screen) */
  boot?: number;
  /** ivy overgrowth 0..1 */
  ivy?: number;
  /** a sprout on the head, 0..1 grown */
  sprout?: number;
  /** direction towards the sun */
  light?: number;
  /** hide legs (when cropped/sitting behind something) */
  noLegs?: boolean;
  /** sitting: thighs point at the camera (foreshortened) */
  sit?: number;
}

export const ARM_REST_L: Limb = { a: -0.32, b: 0.22 };
export const ARM_REST_R: Limb = { a: 0.32, b: -0.22 };
const LEG_REST_L: Limb = { a: 0.06, b: -0.04 };
const LEG_REST_R: Limb = { a: -0.06, b: 0.04 };

const dir = (a: number): P => [Math.sin(a), Math.cos(a)];
const add = (p: P, d: P, k: number): P => [p[0] + d[0] * k, p[1] + d[1] * k];

/** Drawing context for one robot: scale, light and line weight. */
interface Pen {
  u: number;
  s: number;
  L: number;
  LW: number;
}

const line = (ctx: Ctx, pen: Pen, poly: Poly, k: number, seed: string, heavy = 0.7) =>
  ink(ctx, poly, { width: pen.LW * k, color: BOT_COLORS.ink, light: pen.L, heavy, vary: 0.18, seed, step: 5 * pen.u, px: pen.s });

/** Draw the robot. */
export function drawKeybot(ctx: Ctx, pose: BotPose): void {
  const g = geo();
  const s = pose.s;
  const u = 1 / s;
  const light = pose.light ?? -0.75;
  const lean = pose.lean ?? 0;
  const C = BOT_COLORS;
  const LWpx = Math.min(4, Math.max(1.6, 0.9 + s * 10));
  const pen: Pen = { u, s, L: light, LW: LWpx * u };

  ctx.save();
  ctx.translate(pose.x, pose.y);
  const sq = pose.squash ?? 1;
  ctx.scale(s / Math.sqrt(sq), s * sq);
  ctx.translate(-BOT.ground[0], -BOT.ground[1]);

  if (!pose.noLegs) {
    drawLeg(ctx, pen, BOT.hipL, pose.legL ?? LEG_REST_L, -1, pose.sit ?? 0);
    drawLeg(ctx, pen, BOT.hipR, pose.legR ?? LEG_REST_R, 1, pose.sit ?? 0);
  }

  ctx.save();
  ctx.translate(BOT.hip[0], BOT.hip[1]);
  ctx.rotate(lean);
  ctx.translate(-BOT.hip[0], -BOT.hip[1]);
  const bp: Pen = { ...pen, L: light - lean };

  if (!pose.armLFront) drawArm(ctx, bp, BOT.shoulderL, pose.armL ?? ARM_REST_L, -1);
  if (!pose.armRFront) drawArm(ctx, bp, BOT.shoulderR, pose.armR ?? ARM_REST_R, 1);

  const neck = capsule([BOT.neck[0], BOT.neck[1] - 40], [BOT.neck[0], BOT.neck[1] + 150], 92, 92, 8);
  cel(ctx, path(neck), { base: C.dark, shade: C.darkShade, shadeDepth: 40, light: bp.L });

  const hips = roundRect(585, 2110, 640, 280, 140, 8);
  cel(ctx, smooth(hips), { base: C.orange, shade: C.orangeShade, shadeDepth: 80, rim: C.orangeRim, rimWidth: 16, light: bp.L });
  line(ctx, bp, hips, 1, "bot-hips");
  const chest = roundRect(520, 1745, 770, 445, 210, 10);
  cel(ctx, smooth(chest), { base: C.cream, shade: C.creamShade, shadeDepth: 95, rim: C.creamRim, rimWidth: 16, light: bp.L });
  line(ctx, bp, chest, 1, "bot-chest");
  ctx.strokeStyle = C.dark;
  ctx.lineWidth = bp.LW * 1.4;
  ctx.beginPath();
  ctx.moveTo(600, 2160);
  ctx.quadraticCurveTo(905, 2215, 1210, 2160);
  ctx.stroke();
  const disc = ellipse(905, 1960, 104, 104, 40);
  cel(ctx, path(disc), { base: C.orange, shade: C.orangeShade, shadeDepth: 30, rim: C.orangeRim, rimWidth: 10, light: bp.L });
  ctx.strokeStyle = C.dark;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(905, 1960, 64, 0, TAU);
  ctx.stroke();
  line(ctx, bp, disc, 0.85, "bot-disc");

  if (pose.armLFront) drawArm(ctx, bp, BOT.shoulderL, pose.armL ?? ARM_REST_L, -1);
  if (pose.armRFront) drawArm(ctx, bp, BOT.shoulderR, pose.armR ?? ARM_REST_R, 1);

  ctx.save();
  ctx.translate(0, pose.headDrop ?? 0);
  ctx.translate(BOT.neck[0], BOT.neck[1]);
  ctx.rotate(pose.headTilt ?? 0);
  ctx.translate(-BOT.neck[0], -BOT.neck[1]);
  drawHead(ctx, g, pose, { ...bp, L: bp.L - (pose.headTilt ?? 0) });
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

/**
 * Rig v2 arm: one continuous cream limb (upper arm and forearm share ONE outline — stroke the ink first, fill the
 * union on top), the dark shoulder socket, a dark band at the elbow instead of a separate ball, and the orange
 * mitten growing out of a dark cuff with the thumb on the side towards the body.
 */
function drawArm(ctx: Ctx, pen: Pen, sh: P, limb: Limb, side: number): void {
  const C = BOT_COLORS;
  const L = pen.L;
  const el = add(sh, dir(limb.a), 220);
  const wr = add(el, dir(limb.a + limb.b), 165);
  const upper = capsule(sh, el, 64, 60, 10);
  const fore = capsule(el, wr, 60, 56, 10);
  const elbow = ellipse(el[0], el[1], 61, 61, 24);
  const parts = [upper, fore, elbow];
  parts.forEach((p, i) => ink(ctx, p, { width: pen.LW * 1.8, color: C.ink, light: L, heavy: 0.7, vary: 0.18, seed: `arm${side}${i}`, step: 5 * pen.u, px: pen.s }));
  const u = new Path2D();
  for (const p of parts) u.addPath(path(p));
  cel(ctx, u, { base: C.cream, shade: C.creamShade, shadeDepth: 38, rim: C.creamRim, rimWidth: 10, light: L });
  // the elbow band, clipped to the limb
  ctx.save();
  ctx.clip(u);
  const bd = dir(limb.a + limb.b / 2);
  const bn: P = [bd[1], -bd[0]];
  ctx.strokeStyle = C.dark;
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(el[0] + bn[0] * 90, el[1] + bn[1] * 90);
  ctx.lineTo(el[0] - bn[0] * 90, el[1] - bn[1] * 90);
  ctx.stroke();
  ctx.restore();
  const j = ellipse(sh[0], sh[1], 72, 72, 24);
  cel(ctx, path(j), { base: C.dark, shade: C.darkShade, shadeDepth: 32, rim: "#6d4f40", rimWidth: 7, light: L });
  // mitten hand, thumb towards the body's midline
  const hd = dir(limb.a + limb.b);
  let perp: P = [-hd[1], hd[0]];
  if (perp[0] * (BOT.neck[0] - wr[0]) < 0) perp = [-perp[0], -perp[1]];
  const hc = add(wr, hd, 82);
  const hand = transform(ellipse(0, 0, 100, 86, 28), { x: hc[0], y: hc[1], rot: Math.atan2(hd[1], hd[0]) });
  const tb = add(hc, perp, 58);
  const thumb = capsule(add(tb, hd, -34), add(add(tb, perp, 34), hd, 14), 34, 28, 8);
  for (const [i, p] of [hand, thumb].entries()) ink(ctx, p, { width: pen.LW * 1.7, color: C.ink, light: L, heavy: 0.7, vary: 0.18, seed: `hand${side}${i}`, step: 5 * pen.u, px: pen.s });
  const hu = new Path2D();
  hu.addPath(smooth(hand));
  hu.addPath(smooth(thumb));
  cel(ctx, hu, { base: C.orange, shade: C.orangeShade, shadeDepth: 30, rim: C.orangeRim, rimWidth: 10, light: L });
  const cuff = capsule(add(wr, hd, -8), add(wr, hd, 20), 57, 57, 6);
  cel(ctx, path(cuff), { base: C.dark, shade: C.darkShade, shadeDepth: 20, light: L });
}

/**
 * Rig v2 wave for the robot: the upper arm out to the side at shoulder height, the forearm angled UP AND OUT (~45°)
 * so the mitten stays outside the big head (straight up hides it behind the head and reads as scratching), and the
 * wave rocks the forearm around the elbow.
 */
export function botWaveArm(side: -1 | 1, t: number, k = 1): Limb {
  return { a: side * (0.3 + 1.32 * k), b: side * (0.8 * k) + Math.sin(t * 9) * 0.3 * k };
}

function drawLeg(ctx: Ctx, pen: Pen, hip: P, limb: Limb, side: number, sit: number): void {
  const C = BOT_COLORS;
  const L = pen.L;
  const kn = add(hip, dir(limb.a), 170 * (1 - sit * 0.8));
  const an = add(kn, dir(limb.a + limb.b), 160);
  const thigh = capsule(hip, kn, 76, 72, 8);
  cel(ctx, path(thigh), { base: C.cream, shade: C.creamShade, shadeDepth: 40, rim: C.creamRim, rimWidth: 11, light: L });
  line(ctx, pen, thigh, 0.9, `leg${side}t`);
  const shin = capsule(kn, an, 72, 70, 8);
  cel(ctx, path(shin), { base: C.cream, shade: C.creamShade, shadeDepth: 40, rim: C.creamRim, rimWidth: 11, light: L });
  line(ctx, pen, shin, 0.9, `leg${side}s`);
  const knee = ellipse(kn[0], kn[1], 76, 48, 24);
  cel(ctx, path(knee), { base: C.dark, shade: C.darkShade, shadeDepth: 20, light: L });
  const toe = side * 0.16;
  const shoeC: P = [an[0] + side * 34, an[1] + 70];
  const shoe = transform(roundRect(-160, -85, 320, 170, 80, 8), { x: shoeC[0], y: shoeC[1], rot: toe });
  cel(ctx, smooth(shoe), { base: C.orange, shade: C.orangeShade, shadeDepth: 40, rim: C.orangeRim, rimWidth: 12, light: L });
  const sole = transform([[-156, 48], [160, 48], [156, 84], [-152, 84]] as Poly, { x: shoeC[0], y: shoeC[1], rot: toe });
  ctx.fillStyle = C.dark;
  ctx.fill(smooth(sole));
  line(ctx, pen, shoe, 1, `shoe${side}`);
}

function drawHead(ctx: Ctx, g: HeadGeo, pose: BotPose, pen: Pen): void {
  const C = BOT_COLORS;
  const L = pen.L;
  const power = pose.power ?? 1;
  const framePath = path(g.frame);
  for (const [ear, key] of [[g.earL, "earL"], [g.earR, "earR"]] as [Poly, string][]) {
    cel(ctx, path(ear), { base: C.orange, shade: C.orangeShade, shadeDepth: 45, rim: C.orangeRim, rimWidth: 14, light: L });
    line(ctx, pen, ear, 1, key);
    // the dark ring where the disc meets the head
    const edge = key === "earL" ? 165 : 1600;
    ctx.fillStyle = C.dark;
    ctx.beginPath();
    ctx.roundRect(edge - 14, 800, 28, 530, 14);
    ctx.fill();
  }
  // thickness of the frame: the silhouette offset away from the light in a deeper orange
  const ex = -Math.cos(L) * 22;
  const ey = -Math.sin(L) * 22;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.fillStyle = C.orangeSide;
  ctx.fill(framePath);
  ctx.restore();
  cel(ctx, framePath, { base: C.orange, shade: C.orangeShade, shadeDepth: 95, core: C.orangeCore, coreDepth: 26, rim: C.orangeRim, rimWidth: 18, light: L });
  // the screen, recessed: dark glass, the frame's shadow along its top, a warm bounce at the bottom
  const scr = path(g.screen);
  ctx.save();
  ctx.clip(scr);
  const sb = mix(C.screen, "#4a2c1c", power * 0.22);
  ctx.fillStyle = mix(C.screenLit, "#5a321d", power * 0.35);
  ctx.fill(scr);
  ctx.save();
  ctx.translate(-Math.cos(L) * 26, 34);
  ctx.fillStyle = sb;
  ctx.fill(scr);
  ctx.restore();
  ctx.globalAlpha = 0.07 + power * 0.04;
  ctx.fillStyle = "#fff4e2";
  for (const [x0, wdt] of [[1030, 120], [1200, 44]] as [number, number][]) {
    ctx.beginPath();
    ctx.moveTo(x0, 600);
    ctx.lineTo(x0 + wdt, 600);
    ctx.lineTo(x0 + wdt - 420, 1460);
    ctx.lineTo(x0 - 420, 1460);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const boot = pose.boot ?? 0;
  if (boot > 0 && boot < 1) {
    const y = 600 + boot * 900;
    const gg = ctx.createLinearGradient(0, y - 90, 0, y + 90);
    gg.addColorStop(0, rgba(C.eye, 0));
    gg.addColorStop(0.5, rgba(C.eyeHot, 0.55));
    gg.addColorStop(1, rgba(C.eye, 0));
    ctx.fillStyle = gg;
    ctx.fillRect(380, y - 90, 1010, 180);
  }
  ctx.restore();
  line(ctx, { ...pen, L: L + Math.PI }, g.screen, 0.85, "screen", 0.5);
  drawEyes(ctx, g, pose, power);
  line(ctx, pen, g.frame, 1.1, "frame", 0.8);
  const [bx, by] = BOT.antennaBall;
  ctx.fillStyle = rgba("#fff3dc", 0.85);
  ctx.beginPath();
  ctx.ellipse(bx + Math.cos(L) * 42, by + Math.sin(L) * 42, 26, 17, L, 0, TAU);
  ctx.fill();
  if ((pose.ivy ?? 0) > 0) drawIvy(ctx, pose.ivy ?? 0);
  if ((pose.sprout ?? 0) > 0) drawSprout(ctx, pen, pose.sprout ?? 0);
}

function drawEyes(ctx: Ctx, g: HeadGeo, pose: BotPose, power: number): void {
  const C = BOT_COLORS;
  const open = pose.eyeOpen ?? 1;
  const happy = pose.happy ?? 0;
  const lx = (pose.lookX ?? 0) * 70;
  const ly = (pose.lookY ?? 0) * 60;
  const col = mix("#5a3420", C.eye, power);
  for (const [eye, c] of [[g.eyeL, BOT.eyeL], [g.eyeR, BOT.eyeR]] as [Poly, P][]) {
    const cx = c[0] + lx;
    const cy = c[1] + ly;
    if (power > 0.05) glow(ctx, cx, cy, 300, C.eye, 0.5 * power * Math.max(open, happy));
    if (happy > 0.01) {
      const w = 95;
      const pts = curvePts([cx - w, cy + 50], [cx, cy - 120 * happy - 20], [cx + w, cy + 50], 16);
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 62;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
      ctx.restore();
      continue;
    }
    if (open < 0.06) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(cx - 70, cy - 12, 140, 24, 12);
      ctx.fill();
      continue;
    }
    const e = transform(eye, { x: lx, y: ly, sy: Math.max(0.08, open), oy: c[1], ox: c[0] });
    ctx.fillStyle = col;
    ctx.fill(path(e));
    if (power > 0.3) {
      ctx.fillStyle = rgba(C.eyeHot, 0.55 * power);
      ctx.beginPath();
      ctx.ellipse(cx - 18, cy - 70 * open, 22, 50 * open, 0, 0, TAU);
      ctx.fill();
    }
  }
}

function drawIvy(ctx: Ctx, k: number): void {
  const pal: [string, string, string] = ["#2f5b3d", "#4f8a4a", "#8fb552"];
  const r = new Rand("bot-ivy");
  const vines: Poly[] = [
    [[250, 560], [420, 430], [640, 410], [820, 420]],
    [[260, 600], [230, 820], [260, 1080], [230, 1300]],
    [[1300, 430], [1450, 520], [1520, 700], [1500, 860]],
    [[840, 420], [880, 340], [850, 260]],
    [[560, 1700], [700, 1780], [900, 1760]],
  ];
  const n = Math.ceil(vines.length * k);
  for (let i = 0; i < n; i++) ivy(ctx, vines[i], 110, pal, `bot-ivy-${i}`, 1.1 * k);
  for (let i = 0; i < 40 * k; i++) {
    const x = r.range(300, 1450);
    const y = 425 + r.range(-25, 25);
    leafDab(ctx, x, y, r.range(70, 130), r.range(45, 80), -Math.PI / 2 + r.range(-0.9, 0.9), r.pick(pal), rgba("#cbd96c", 0.5));
  }
}

function drawSprout(ctx: Ctx, pen: Pen, k: number): void {
  const grow = Math.min(1, k * 1.15);
  const base: P = [560, 425];
  const top: P = [560 + 10 * grow, 425 - 240 * grow];
  ctx.save();
  ctx.strokeStyle = "#4f7a3c";
  ctx.lineWidth = 26;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(base[0], base[1]);
  ctx.quadraticCurveTo(base[0] - 30, (base[1] + top[1]) / 2, top[0], top[1]);
  ctx.stroke();
  const leafS = 170 * grow;
  for (const a of [-0.85, -2.3]) {
    const lp = leafPolyAt(top, a, leafS, leafS * 0.55);
    cel(ctx, smooth(lp), { base: "#7fbf4f", shade: "#4f8a4a", shadeDepth: 22, rim: "#e6f0a0", rimWidth: 9, light: pen.L });
    line(ctx, pen, lp, 0.75, `sprout${a}`);
  }
  if (k > 0.6) {
    const fk = Math.min(1, (k - 0.6) / 0.4);
    ctx.fillStyle = "#fffaf0";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.beginPath();
      ctx.ellipse(top[0] + Math.cos(a) * 32 * fk, top[1] - 22 + Math.sin(a) * 32 * fk, 28 * fk, 19 * fk, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#f3c94e";
    ctx.beginPath();
    ctx.arc(top[0], top[1] - 22, 15 * fk, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function leafPolyAt(base: P, ang: number, len: number, wid: number): Poly {
  const out: Poly = [];
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = Math.sin(Math.PI * t) * wid * 0.5;
    out.push([base[0] + t * len * c - y * s, base[1] + t * len * s + y * c]);
  }
  for (let i = n - 1; i > 0; i--) {
    const t = i / n;
    const y = -Math.sin(Math.PI * t) * wid * 0.4;
    out.push([base[0] + t * len * c - y * s, base[1] + t * len * s + y * c]);
  }
  return out;
}

/** Screen position of a landmark (for glints, glows and props that follow the robot). */
export function botPoint(pose: BotPose, p: P, onHead = true): P {
  const s = pose.s;
  let q: P = p;
  if (onHead) {
    q = [q[0], q[1] + (pose.headDrop ?? 0)];
    q = rotateAround(q, [BOT.neck[0], BOT.neck[1] + (pose.headDrop ?? 0)], pose.headTilt ?? 0);
  }
  q = rotateAround(q, BOT.hip, pose.lean ?? 0);
  const sq = pose.squash ?? 1;
  return [pose.x + ((q[0] - BOT.ground[0]) * s) / Math.sqrt(sq), pose.y + (q[1] - BOT.ground[1]) * s * sq];
}

/** Hand position (screen) for an arm pose — where props attach. */
export function botHand(pose: BotPose, side: -1 | 1): P {
  const limb = side < 0 ? pose.armL ?? ARM_REST_L : pose.armR ?? ARM_REST_R;
  const sh = side < 0 ? BOT.shoulderL : BOT.shoulderR;
  const el = add(sh, dir(limb.a), 220);
  const wr = add(el, dir(limb.a + limb.b), 165);
  return botPoint(pose, add(wr, dir(limb.a + limb.b), 82), false);
}
