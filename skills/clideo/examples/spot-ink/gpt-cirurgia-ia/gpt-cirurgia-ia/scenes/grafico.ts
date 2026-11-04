/**
 * Scene "grafico" — MATH-500 accuracy of Qwen3.5-0.8B before and after the weight edit (7,9% → 48,1%, ≈ 6×).
 * Panel canvas 1080x1000; t = 0 at the panel's first frame. White paper (the reel paints it).
 *
 * Beats: the ∞ loop spins with a racing dot → on "travamento" it SNAPS open into an arrow and the dot shoots into a
 * ✓ flag → whip pan onto an isometric 3D bar chart on a slab ("ACERTOS NO MATH-500") → grey ANTES bar springs to
 * 7,9% → the camera orbits while the purple DEPOIS DA EDIÇÃO bar grows to 48,1% (Astra stitches it with a blue
 * tendril, count-up) → six copies of the grey block stack beside it (1×…6×) → stamp "≈ 6×  A TAXA DE ACERTO" →
 * pull-back. Data: Takehi, Teoh, Zhang & Khattab · MIT CSAIL, 2026.
 */
import { Ctx } from "../../../lib/anime/surface";
import { P, Poly, ellipse, path, roundRect } from "../../../lib/anime/geom";
import { noise1 } from "../../../lib/anime/random";
import { Clock, SPOT, line, partial, spot, hatch, focusLines, label, robot, robotRig, RobotPose, Eyes, starGlint } from "../../../lib/spotink";
import { Cam3, deg, box3, slab, floorGrid, groundShadow, drawList, onFace, facePoly, isoText, billboard, toScreen, V3, boxFaces } from "../../../lib/spotink3d";
import { glow, sparkle, tendril, burst, glowStroke } from "../../../lib/spotinkEnergy";
import { E, cam, camSmear, applyCam, track, seg, spring, kick, lerp, outBack, wiggle, blinking, landSquash } from "../../../lib/spotinkMotion";
import { displayFonts, DISPLAY } from "../../../lib/displayFonts";

displayFonts();

export const DURATION = 9.02;
/** Word cues (seconds from the panel start), measured on the cut. */
export const CUES = {
  travamento: 0.59,
  acertos: 1.45,
  matematica: 2.43,
  sairam: 2.87,
  oito: 3.71,
  mais: 4.55,
  quarenta: 4.93,
  resultado: 5.85,
  isso: 6.41,
  melhoria: 6.75,
  seis: 7.41,
  vezes: 7.73,
  cara: 8.55,
};
const Q = CUES;

// ---------------------------------------------------------------- data (do not change)
const BEFORE = 7.9;
const AFTER = 48.1;
const ptBR = (v: number) => v.toFixed(1).replace(".", ",");

// ---------------------------------------------------------------- world layout (chart)
/** world units for 100 % */
const H100 = 210;
const GH = (BEFORE / 100) * H100;
const PH = (AFTER / 100) * H100;
const BAR_W = 92;
const BAR_D = 76;
const BAR_Y = -38;
const GREY_X = -256;
const STACK_X = -104;
const PURP_X = 48;
const SLAB = { x: -360, y: -100, w: 720, d: 200, h: 64, z: -64 };
const WALL = { x: -342, y: -114, w: 684, d: 14, h: 232 };
/** where the chart lives in the (pre-camera) canvas: the whip pans from the loop at x 540 to here */
const CHX = 1500;

// ---------------------------------------------------------------- small helpers

const smoothstep = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
function dtext(ctx: Ctx, s: string, x: number, y: number, o: { size: number; font: string; color?: string; align?: CanvasTextAlign; rot?: number; alpha?: number; weight?: number; stroke?: number }) {
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.font = `${o.weight ?? 900} ${o.size}px ${o.font}`;
  ctx.textAlign = o.align ?? "center";
  ctx.textBaseline = "alphabetic";
  if (o.stroke) {
    ctx.lineJoin = "round";
    ctx.lineWidth = o.stroke;
    ctx.strokeStyle = SPOT.paper;
    ctx.strokeText(s, 0, 0);
  }
  ctx.fillStyle = o.color ?? SPOT.ink;
  ctx.fillText(s, 0, 0);
  ctx.restore();
}
/** Big number in the Spot Ink print look: spot colour off register under the ink. */
function inkNumber(ctx: Ctx, c: Clock, s: string, x: number, y: number, size: number, color: string, k: number, seed: number) {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  const j = (noise1(Math.floor(c.frame / 2) * 0.7, seed) - 0.5) * 1.6;
  dtext(ctx, s, 5 + j, 5, { size, font: DISPLAY.condensed, color, stroke: 10 });
  dtext(ctx, s, 0, 0, { size, font: DISPLAY.condensed, color: SPOT.ink });
  ctx.restore();
}
const lerpP = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
function along(poly: Poly, u: number): P {
  const f = Math.max(0, Math.min(1, u)) * (poly.length - 1);
  const i = Math.min(poly.length - 2, Math.floor(f));
  return lerpP(poly[i], poly[i + 1], f - i);
}

// ---------------------------------------------------------------- beat 1: the ∞ loop snaps open

const LN = 150;
/** unit Bernoulli lemniscate, starting and ending at the crossing (left lobe first) */
const LEM: P[] = Array.from({ length: LN + 1 }, (_, i) => {
  const th = Math.PI / 2 + (i / LN) * Math.PI * 2;
  const d = 1 + Math.sin(th) ** 2;
  return [Math.cos(th) / d, (Math.sin(th) * Math.cos(th)) / d] as P;
});
const LOOP_C: P = [540, 640];
const ARROW_A: P = [190, 730];
const ARROW_B: P = [760, 575];
const POLE: P = [812, 700];
const SNAP = Q.travamento;
const SIDE = "#3E2A99"; // the purple's shadow side (the spot colour under hatching ink)
/** racing dot phase (accelerating laps) — lands just past the crossing at the snap */
const dotPhase = (t: number) => -0.15 + 1.5 * t + 0.9 * t * t;
const DOT_U0 = ((dotPhase(SNAP) % 1) + 1) % 1;
const SHOT_T = SNAP + 0.1;
const SHOT_D = 0.44;
const HIT_T = SHOT_T + SHOT_D * 0.86;

function loopCurve(t: number): Poly {
  // anticipation: the loop winds tighter just before the snap; it rocks in 3D while it spins
  const wind = seg(t, SNAP - 0.2, 0.2, "inCubic");
  const rock = Math.sin(t * 5.2) * 0.12;
  const sx = 310 * (1 - 0.1 * wind) * (0.9 + 0.1 * Math.cos(t * 5.2));
  const sy = 330 * (1 + 0.08 * wind);
  const rot = rock * 0.35 + 0.04;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const ft = kick(t, SNAP + 0.18, { k: 260, damp: 0.3 });
  const dir: P = [ARROW_B[0] - ARROW_A[0], ARROW_B[1] - ARROW_A[1]];
  const L = Math.hypot(dir[0], dir[1]);
  const nx = -dir[1] / L, ny = dir[0] / L;
  return LEM.map(([x, y], i) => {
    const u = i / LN;
    const lx = x * sx, ly = y * sy;
    const loopP: P = [LOOP_C[0] + lx * cr - ly * sr, LOOP_C[1] + lx * sr + ly * cr];
    const delay = 0.12 * (1 - Math.abs(2 * u - 1));
    const k = E.outBackBig((t - SNAP - delay) / 0.34);
    const wave = 26 * ft * Math.sin(u * Math.PI * 3);
    const lineP: P = [ARROW_A[0] + dir[0] * u + nx * wave, ARROW_A[1] + dir[1] * u + ny * wave];
    return t <= SNAP ? loopP : lerpP(loopP, lineP, k);
  });
}

function strokeOff(ctx: Ctx, poly: Poly, color: string, w: number, off: P, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  poly.forEach((p, i) => (i ? ctx.lineTo(p[0] + off[0], p[1] + off[1]) : ctx.moveTo(p[0] + off[0], p[1] + off[1])));
  ctx.stroke();
  ctx.restore();
}

function dotU(t: number): number {
  if (t <= SNAP) return ((dotPhase(t) % 1) + 1) % 1;
  return lerp(DOT_U0, 1.0, E.whizz((t - SHOT_T) / SHOT_D));
}

function paintLoop(ctx: Ctx, c: Clock, t: number) {
  const cv = loopCurve(t);
  const snapK = seg(t, SNAP, 0.4, "outCubic");
  // cast shadow on the paper, then the purple band under the ink, then the ink line
  // a 3D band: cast shadow on the paper, the extruded dark side, the painted top, boiling ink edges
  strokeOff(ctx, cv, "rgba(18,18,18,0.09)", 26, [14, 52]);
  strokeOff(ctx, cv, SPOT.ink, 34, [0, 15]);
  strokeOff(ctx, cv, SIDE, 26, [0, 15]);
  strokeOff(ctx, cv, SPOT.ink, 34, [0, 0]);
  strokeOff(ctx, cv, "#fff", 27, [0, 0]);
  strokeOff(ctx, cv, SPOT.qwen, 25, [4, 3], 0.95);
  strokeOff(ctx, cv, SPOT.qwenLight, 4, [-2, -7], 0.9);
  const nrm = cv.map((p, i) => {
    const a = cv[Math.max(0, i - 1)], b = cv[Math.min(cv.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l] as P;
  });
  line(ctx, c, cv.map((p, i) => [p[0] + nrm[i][0] * 16, p[1] + nrm[i][1] * 16] as P), 801, { w: 2.6, taper: false, step: 3 });
  line(ctx, c, cv.map((p, i) => [p[0] - nrm[i][0] * 16, p[1] - nrm[i][1] * 16] as P), 802, { w: 2.6, taper: false, step: 3 });
  line(ctx, c, cv.map((p) => [p[0], p[1] + 31] as P), 810, { w: 2, taper: false, alpha: 0.5 });
  // flow chevrons travelling along the loop (white on the purple band)
  const flow = t * 1.2;
  for (let i = 0; i < 9; i++) {
    const u = (((i / 9 + flow) % 1) + 1) % 1;
    const p = along(cv, u), q = along(cv, Math.min(1, u + 0.01));
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    ctx.save();
    ctx.translate(p[0] + 6, p[1] + 5);
    ctx.rotate(a);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.95 * (1 - snapK);
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(3, 0);
    ctx.lineTo(-6, 7);
    ctx.stroke();
    ctx.restore();
  }
  // the snap: crack, sparks, focus lines at the crossing
  if (t > SNAP - 0.02 && t < SNAP + 0.5) {
    const f = 1 - seg(t, SNAP, 0.45, "outCubic");
    focusLines(ctx, c, LOOP_C[0], LOOP_C[1], 70 + 160 * (1 - f), 520, 46, 811, 0.45 * f);
  }
  burst(ctx, c, LOOP_C[0], LOOP_C[1], { t0: SNAP, color: SPOT.qwen, seed: 812, n: 22, speed: 620, life: 0.5 });
  // arrow head grows on the far end once the line is straight
  const ah = E.outBack((t - SNAP - 0.18) / 0.3);
  if (ah > 0) {
    const end = cv[cv.length - 1], pre = cv[cv.length - 8];
    const a = Math.atan2(end[1] - pre[1], end[0] - pre[0]);
    const L = 34 * ah;
    const head: Poly = [[end[0] - Math.cos(a - 0.55) * L, end[1] - Math.sin(a - 0.55) * L], end, [end[0] - Math.cos(a + 0.55) * L, end[1] - Math.sin(a + 0.55) * L]];
    line(ctx, c, head, 803, { w: 6, taper: false });
  }
  // the ✓ flag: planted at the end, pops when the dot hits it
  const fk = spring(t, HIT_T - 0.04, { k: 320, damp: 0.38 });
  const pole0: P = POLE, pole1: P = [POLE[0], POLE[1] - 240 * Math.min(1.1, fk + 0.0001)];
  const preK = seg(t, SNAP + 0.15, 0.3, "outExpo");
  if (preK > 0) {
    // the pole is planted early (short), then shoots up on the hit
    const ph = Math.max(60 * preK, 205 * fk);
    const top: P = [POLE[0], POLE[1] - ph];
    ellipse(POLE[0], POLE[1] + 4, 40, 9, 20);
    hatch(ctx, ellipse(POLE[0] + 8, POLE[1] + 6, 46, 10, 20), { gap: 4, angle: -0.4, alpha: 0.5, w: 1.1 });
    line(ctx, c, [pole0, top], 804, { w: 5, taper: false });
    if (fk > 0.02) {
      const fl = 130 * Math.min(1.05, fk);
      const tt = t * 9;
      const pen: Poly = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        pen.push([top[0] + fl * u, top[1] + 6 + 20 * u + Math.sin(tt - u * 4) * 7 * u]);
      }
      for (let i = 10; i >= 0; i--) {
        const u = i / 10;
        pen.push([top[0] + fl * u * 0.98, top[1] + 92 - 26 * u + Math.sin(tt - u * 4) * 7 * u]);
      }
      spot(ctx, c, pen, SPOT.astra, 805, { off: [6, 5] });
      ctx.fillStyle = "rgba(255,255,255,0.0)";
      line(ctx, c, pen, 806, { w: 4.2, closed: true });
      const ck = seg(t, HIT_T + 0.08, 0.26, "outCubic");
      const tick: Poly = [[top[0] + 30, top[1] + 50], [top[0] + 50, top[1] + 70], [top[0] + 92, top[1] + 30]];
      if (ck > 0) line(ctx, c, partial(tick, ck), 807, { w: 9, taper: false, color: "#fff" });
      if (ck > 0) line(ctx, c, partial(tick, ck), 808, { w: 3, taper: false });
    }
  }
  void pole1;
  burst(ctx, c, POLE[0] + 40, POLE[1] - 200, { t0: HIT_T, color: SPOT.astra, seed: 813, n: 26, speed: 760, life: 0.6 });
  // the racing dot: trail, stretch along the motion
  const u = dotU(t);
  const p = along(cv, u);
  const hide = t > HIT_T + 0.02;
  if (!hide) {
    for (let j = 6; j >= 1; j--) {
      const tj = t - j * 0.018;
      const pj = along(tj <= SNAP ? loopCurve(tj) : cv, dotU(tj));
      ctx.globalAlpha = 0.16 * (1 - j / 7);
      ctx.fillStyle = SPOT.qwen;
      ctx.beginPath();
      ctx.arc(pj[0], pj[1], 15 - j, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const pv = along(t - 0.02 <= SNAP ? loopCurve(t - 0.02) : cv, dotU(t - 0.02));
    const vx = p[0] - pv[0], vy = p[1] - pv[1];
    const v = Math.hypot(vx, vy) / 0.02;
    const st = Math.min(1.9, 1 + v / 2200);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.scale(st, 1 / Math.sqrt(st));
    const body = ellipse(0, 0, 17, 17, 22);
    ctx.fillStyle = SPOT.qwen;
    ctx.fill(path(body));
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(-5, -6, 5, 0, Math.PI * 2);
    ctx.fill();
    line(ctx, c, body, 809, { w: 3.4, closed: true, step: 2 });
    ctx.restore();
    glow(ctx, p[0], p[1], 46, SPOT.qwen, 0.5);
  }
}

// ---------------------------------------------------------------- beat 2+: the 3D chart

function chartCam(t: number): Cam3 {
  const yaw = track(t, [
    { t: 1.25, v: deg(52) },
    { t: 2.3, v: deg(23), ease: "outExpo" },
    { t: 4.45, v: deg(13), ease: "inOutCubic" },
    { t: 4.93, v: deg(25), ease: "inOutCubic" }, // wind back on "mais" (anticipation)
    { t: 6.0, v: deg(5), ease: "whizz" }, // orbit while the purple bar grows
    { t: 6.9, v: deg(18), ease: "inOutCubic" },
    { t: 8.55, v: deg(22), ease: "linear" },
    { t: 9.02, v: deg(30), ease: "outExpo" },
  ]) + wiggle(t, 0.5, 71) * deg(1.4);
  const pitch = track(t, [
    { t: 1.25, v: deg(32) },
    { t: 2.3, v: deg(17), ease: "outExpo" },
    { t: 4.93, v: deg(16), ease: "inOutCubic" },
    { t: 6.0, v: deg(12), ease: "whizz" },
    { t: 6.9, v: deg(16), ease: "inOutCubic" },
    { t: 8.55, v: deg(16) },
    { t: 9.02, v: deg(22), ease: "outExpo" },
  ]);
  const zoom = track(t, [
    { t: 1.25, v: 0.84 },
    { t: 2.3, v: 0.97, ease: "outExpo" },
    { t: 3.65, v: 1.03, ease: "inOutCubic" },
    { t: 4.93, v: 1.0 },
    { t: 6.0, v: 1.05, ease: "whizz" },
    { t: 6.9, v: 1.04 },
    { t: 7.4, v: 1.06, ease: "outExpo" },
    { t: 8.55, v: 1.08, ease: "linear" },
    { t: 9.02, v: 0.94, ease: "outExpo" },
  ]) * (1 + 0.02 * kick(t, Q.oito, { k: 300, damp: 0.35 }));
  const cy = track(t, [
    { t: 1.25, v: 660 },
    { t: 2.3, v: 690, ease: "outExpo" },
    { t: 6.0, v: 694, ease: "whizz" },
    { t: 8.55, v: 694 },
    { t: 9.02, v: 668, ease: "outExpo" },
  ]);
  const cx = CHX + 540 + track(t, [{ t: 2.3, v: 10 }, { t: 4.93, v: 10 }, { t: 6.0, v: -20, ease: "whizz" }, { t: 6.9, v: 12, ease: "inOutCubic" }]);
  return { yaw, pitch, zoom, cx, cy, roll: 0 };
}

const greyH = (t: number) => GH * spring(t, Q.oito, { k: 240, damp: 0.32 });
const purpGrowth = (t: number) => {
  // anticipation dip (the socket squashes), then a fast-in long-settle rise with one small overshoot
  const dip = -0.04 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - (Q.quarenta - 0.14)) / 0.14)));
  return Math.max(0, outBack(1.1)((t - Q.quarenta) / 0.95)) + (t < Q.quarenta ? dip : 0);
};
const COPY_T0 = 6.66;
const COPY_DT = 0.112;
const COPY_FLY = 0.3;

function qwenPose(t: number, x: number, y: number, s: number): RobotPose {
  const happy = t > Q.resultado;
  const sad = t > Q.oito + 0.12 && !happy;
  const wide = t > Q.quarenta + 0.1 && !happy;
  let eyes: Eyes = "open";
  if (sad) eyes = "spiral";
  if (wide) eyes = "wide";
  if (happy) eyes = "happy";
  if (eyes !== "happy" && eyes !== "spiral" && blinking(t, 2.6, 0.12, 5)) eyes = "blink";
  const jump1 = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - Q.resultado - 0.06) / 0.42))));
  const jump2 = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - Q.cara - 0.04) / 0.4))));
  const jump3 = 0.5 * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 3.12) / 0.3))));
  const jump = Math.max(jump1, jump2, jump3);
  const breathe = Math.sin(t * 3.4) * 0.02;
  const slump = sad ? 0.9 + 0.02 * Math.sin(t * 5) : 1;
  const land = landSquash(t, Q.resultado + 0.48, 0.14) + landSquash(t, Q.cara + 0.44, 0.14);
  const armsUp = happy ? smoothstep(Q.resultado, Q.resultado + 0.2, t) : 0;
  const armF: [number, number] = [lerp(1.75, -2.0, armsUp) + wiggle(t, 2, 3) * 0.08, lerp(1.35, -2.2, armsUp)];
  const armB: [number, number] = [lerp(1.45, -1.5, armsUp), lerp(1.55, -1.25, armsUp)];
  return {
    x,
    y: y - jump * 34 * s,
    s,
    kind: "qwen",
    paint: 1,
    eyes,
    flip: true,
    seed: 41,
    lookX: wide ? 0.6 : 0.3,
    armF,
    armB,
    handF: happy ? "open" : "open",
    legs: jump > 0.1 ? [0.25, -0.2] : [0.08, -0.08],
    lean: sad ? -0.06 : happy ? 0.05 * Math.sin(t * 8) : 0.02,
    squash: Math.max(0.85, Math.min(1.15, slump + breathe + land + (jump > 0 ? 0.06 * jump : 0))),
    headTilt: sad ? 0.16 + Math.sin(t * 2.4) * 0.05 : Math.sin(t * 1.7) * 0.05,
    antenna: kick(t, Q.oito + 0.1, { k: 140, damp: 0.25 }) * 0.5 + kick(t, Q.resultado + 0.06, { k: 160, damp: 0.25 }) * -0.6 + kick(t, 1.9, { k: 160, damp: 0.25 }) * 0.5 + Math.sin(t * 2.2) * 0.06,
    lid: happy ? 0.35 * smoothstep(Q.resultado, Q.resultado + 0.3, t) : 0,
    led: true,
  };
}

function astraPose(t: number, x: number, y: number, s: number): RobotPose {
  const aim = smoothstep(Q.mais - 0.05, Q.quarenta, t) * (1 - smoothstep(Q.resultado + 0.1, Q.resultado + 0.45, t));
  const windup = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - Q.mais) / 0.38)));
  const pump = smoothstep(Q.seis - 0.05, Q.seis + 0.12, t) * (1 - smoothstep(Q.cara + 0.25, Q.cara + 0.45, t) * 0);
  let eyes: Eyes = aim > 0.3 ? "focus" : t > Q.resultado ? "happy" : "open";
  if (eyes === "open" && blinking(t, 3.1, 0.12, 9)) eyes = "blink";
  // rest pose: probe low; aim: probe out at the purple bar; pump: fist up
  const rest: [number, number] = [1.95 + wiggle(t, 1.3, 7) * 0.06, 1.15];
  const aimA: [number, number] = [Math.PI + 0.35 - windup * 0.5, Math.PI + 0.15 - windup * 0.4];
  const pumpA: [number, number] = [-1.9 + Math.sin(t * 9) * 0.06 * pump, -2.35];
  let armF: [number, number] = [lerp(rest[0], aimA[0], aim), lerp(rest[1], aimA[1], aim)];
  armF = [lerp(armF[0], pumpA[0], pump), lerp(armF[1], pumpA[1], pump)];
  return {
    x,
    y,
    s,
    kind: "astra",
    paint: 1,
    eyes,
    seed: 52,
    lookX: -0.5,
    armF,
    armB: [1.3, 1.5],
    hold: pump > 0.5 ? null : "probe",
    handF: pump > 0.5 ? "fist" : "grip",
    lean: -0.08 * windup + 0.06 * aim + 0.04 * kick(t, Q.seis, { k: 200, damp: 0.3 }),
    squash: 1 + Math.sin(t * 3.1 + 1) * 0.015 + landSquash(t, Q.seis, 0.1),
    headTilt: Math.sin(t * 1.3) * 0.04 - 0.05 * aim,
    antenna: kick(t, 2.05, { k: 160, damp: 0.25 }) * -0.5 + kick(t, Q.quarenta, { k: 200, damp: 0.25 }) * 0.6 + kick(t, Q.seis, { k: 200, damp: 0.25 }) * -0.5 + Math.sin(t * 2) * 0.05,
    glint: Math.max(aim, Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 3.3) / 0.35))))),
    led: true,
  };
}

/** Faces of a bar for decals (stitches, flashes). */
const barFaces = (x: number, h: number) => boxFaces(x, BAR_Y, 0, BAR_W, BAR_D, h);

function paintChart(ctx: Ctx, c: Clock, t: number) {
  const cm = chartCam(t);
  const appear = (t0: number, d = 0.4) => E.outBack((t - t0) / d);
  // floor dots and the slab
  floorGrid(ctx, cm, { x0: -560, y0: -400, x1: 560, y1: 400, step: 44, z: SLAB.z, alpha: 0.55 });
  groundShadow(ctx, cm, 0, 0, 390, 160, { z: SLAB.z, alpha: 0.5 });
  const sl = slab(ctx, c, cm, { ...SLAB, seed: 901, bevel: 9, r: 18, gap: 6 });
  // title set into the slab's front face
  const sf = boxFaces(SLAB.x, SLAB.y, SLAB.z, SLAB.w, SLAB.d, SLAB.h)["+y"];
  void sl;
  {
    const title = "ACERTOS NO MATH-500";
    const count = Math.floor(title.length * seg(t, 1.62, 0.55, "linear"));
    const hl = seg(t, Q.matematica, 0.3, "outExpo");
    onFace(ctx, cm, sf, () => {
      ctx.font = `400 27px ${DISPLAY.impact}`;
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      const full = ctx.measureText(title).width;
      const pre = ctx.measureText("ACERTOS NO ").width;
      const mw = ctx.measureText("MATH-500").width;
      const x0 = SLAB.w / 2 - full / 2;
      // "MATH-500" highlight swipe (purple spot under the type) on "matemática"
      if (hl > 0) {
        ctx.fillStyle = SPOT.qwen;
        ctx.globalAlpha = 0.95;
        const pad = 6;
        ctx.beginPath();
        ctx.moveTo(x0 + pre - pad + 4, 6);
        ctx.lineTo(x0 + pre - pad + (mw + pad * 2) * hl, 4);
        ctx.lineTo(x0 + pre - pad + (mw + pad * 2) * hl - 3, 37);
        ctx.lineTo(x0 + pre - pad, 38);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = SPOT.ink;
      const shown = title.slice(0, count);
      ctx.fillText(shown.slice(0, 11), x0, 31);
      if (shown.length > 11) {
        ctx.fillStyle = hl > 0.5 ? "#fff" : SPOT.ink;
        ctx.fillText(shown.slice(11), x0 + pre, 31);
      }
    });
    const sub = "Qwen3.5-0.8B · condições do estudo";
    const cred = "Takehi, Teoh, Zhang & Khattab · MIT CSAIL, 2026";
    isoText(ctx, cm, sf, cred, SLAB.w / 2, 59, { size: 10.5, weight: 600, align: "center", color: SPOT.greyDark, count: cred.length * seg(t, Q.sairam + 0.3, 0.5, "linear") });
    isoText(ctx, cm, sf, sub, SLAB.w / 2, 46.5, { size: 12.5, weight: 700, align: "center", color: SPOT.ink, count: sub.length * seg(t, Q.sairam - 0.05, 0.45, "linear") });
  }
  // back wall: axis 0 / 50 / 100 %, credit
  const wallK = appear(1.7, 0.45);
  if (wallK > 0) {
    const wh = WALL.h * Math.max(0.02, wallK);
    box3(ctx, c, cm, { x: WALL.x, y: WALL.y, z: 0, w: WALL.w, d: WALL.d, h: wh, seed: 902, gap: 6, edge: 3.6 });
    const wf = boxFaces(WALL.x, WALL.y, 0, WALL.w, WALL.d, wh)["+y"];
    {
      const minorK = seg(t, Q.sairam + 0.2, 0.5, "outExpo");
      if (minorK > 0) {
        ctx.save();
        ctx.strokeStyle = SPOT.grey;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.9 * minorK;
        ctx.beginPath();
        for (let pc = 10; pc < 100; pc += 10) {
          if (pc === 50) continue;
          const v = wh - (pc / 100) * H100;
          if (v < 0) continue;
          const l = facePoly(cm, wf, [[70, v], [70 + (WALL.w - 86) * minorK, v]]);
          ctx.moveTo(l[0][0], l[0][1]);
          ctx.lineTo(l[1][0], l[1][1]);
          const tk = facePoly(cm, wf, [[62, v], [74, v]]);
          ctx.moveTo(tk[0][0], tk[0][1]);
          ctx.lineTo(tk[1][0], tk[1][1]);
        }
        ctx.stroke();
        ctx.restore();
      }
      const ticks = [0, 50, 100];
      ticks.forEach((pc, i) => {
        const k = seg(t, Q.sairam + i * 0.09, 0.4, "outExpo");
        if (k <= 0) return;
        const z = (pc / 100) * H100;
        const v = wh - z;
        if (v < 0) return;
        const ln = facePoly(cm, wf, [[70, v], [70 + (WALL.w - 86) * k, v]]);
        ctx.save();
        ctx.setLineDash(pc === 0 ? [] : [10, 8]);
        ctx.strokeStyle = SPOT.greyDark;
        ctx.lineWidth = pc === 0 ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(ln[0][0], ln[0][1]);
        ctx.lineTo(ln[1][0], ln[1][1]);
        ctx.stroke();
        ctx.restore();
        isoText(ctx, cm, wf, `${pc}%`, 60, v + 7, { size: 19, weight: 800, align: "right", color: SPOT.ink, alpha: Math.min(1, k * 1.5) });
      });
    }
  }

  const dl = drawList();
  // sockets: dashed footprints that show where the bars will stand (on "saíram")
  const sockK = seg(t, Q.sairam, 0.35, "outExpo");
  const socket = (x: number, k: number, seed: number, hot: number) => {
    if (k <= 0) return;
    const pts: V3[] = [[x, BAR_Y, 0.5], [x + BAR_W, BAR_Y, 0.5], [x + BAR_W, BAR_Y + BAR_D, 0.5], [x, BAR_Y + BAR_D, 0.5]];
    const sp = pts.map((p) => toScreen(cm, p));
    const cen = lerpP(sp[0], sp[2], 0.5);
    const sc = sp.map((p) => lerpP(cen, p, k));
    if (hot > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35 * hot;
      ctx.fillStyle = SPOT.qwenLight;
      ctx.fill(path(sc));
      ctx.restore();
    }
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -t * 30;
    ctx.strokeStyle = SPOT.ink;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    ctx.stroke(path(sc));
    ctx.restore();
    void seed;
  };
  dl.add(-1e6, () => {
    socket(GREY_X, sockK, 1, Q.oito - 0.35 < t && t < Q.oito + 0.1 ? 0.6 + 0.4 * Math.sin(t * 30) : 0);
    socket(STACK_X, seg(t, Q.isso, 0.3, "outExpo"), 2, 0);
    socket(PURP_X, seg(t, Q.sairam + 0.08, 0.35, "outExpo"), 3, (Q.mais < t && t < Q.quarenta + 0.2 ? 0.6 + 0.4 * Math.sin(t * 30) : 0));
  });

  // grey ANTES bar
  const gh = greyH(t);
  const flashG = Math.max(0, 1 - Math.abs(t - Q.isso - 0.05) / 0.12);
  if (gh > 0.6) {
    dl.at(cm, [GREY_X + BAR_W / 2, BAR_Y + BAR_D / 2, gh / 2], () => {
      box3(ctx, c, cm, { x: GREY_X, y: BAR_Y, z: 0, w: BAR_W, d: BAR_D, h: gh, seed: 910, fill: SPOT.grey, gap: 5, edge: 3.8 });
      if (flashG > 0) {
        const f = barFaces(GREY_X, gh);
        ctx.save();
        ctx.globalAlpha = flashG * 0.85;
        ctx.fillStyle = "#fff";
        for (const fn of ["top", "+y"] as const) ctx.fill(path(facePoly(cm, f[fn], [[0, 0], [f[fn].w, 0], [f[fn].w, f[fn].h], [0, f[fn].h]])));
        ctx.restore();
      }
    });
  }
  // purple DEPOIS DA EDIÇÃO bar
  const pg = purpGrowth(t);
  const ph = PH * Math.max(0, pg);
  if (ph > 0.6) {
    dl.at(cm, [PURP_X + BAR_W / 2, BAR_Y + BAR_D / 2, ph / 2], () => {
      box3(ctx, c, cm, { x: PURP_X, y: BAR_Y, z: 0, w: BAR_W, d: BAR_D, h: ph, seed: 920, spot: { face: "all", color: SPOT.qwen, alpha: 0.96 }, gap: 6, edge: 4.2 });
      // blue edit stitches up the front face (a suture), appearing as the bar passes them
      const f = barFaces(PURP_X, ph)["+y"];
      {
        const n = 7;
        const thread: Poly = [];
        for (let i = 0; i < n; i++) {
          const z = 10 + i * 15.2;
          if (z > ph - 6) break;
          const v = ph - z;
          const uu = BAR_W * (0.5 + 0.18 * Math.sin(i * 1.9));
          thread.push(facePt2(cm, f, uu, v));
        }
        if (thread.length > 1) {
          ctx.save();
          ctx.setLineDash([4, 5]);
          ctx.strokeStyle = SPOT.astra;
          ctx.lineWidth = 2;
          ctx.beginPath();
          thread.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
          ctx.stroke();
          ctx.restore();
        }
        thread.forEach((p, i) => {
          const tb = Q.quarenta + 0.05 + i * 0.07;
          const k = E.outBackBig((t - tb) / 0.22);
          if (k <= 0) return;
          const r = 7 * k;
          ctx.save();
          ctx.lineCap = "round";
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(p[0] - r, p[1] - r);
          ctx.lineTo(p[0] + r, p[1] + r);
          ctx.moveTo(p[0] + r, p[1] - r);
          ctx.lineTo(p[0] - r, p[1] + r);
          ctx.stroke();
          ctx.strokeStyle = SPOT.astra;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        });
      }
    });
  }
  // six copies of the grey block fly over and stack beside the purple bar
  for (let i = 0; i < 6; i++) {
    const t0 = COPY_T0 + i * COPY_DT;
    const k = (t - t0) / COPY_FLY;
    if (t < Q.isso) break;
    if (k < 0) {
      // waiting copy: a dashed ghost hovering over the grey bar (only the next one shows)
      if (i === 0 || t > COPY_T0 + (i - 1) * COPY_DT) {
        const lift = 24 * seg(t, Q.isso, 0.25, "outBack") + Math.sin(t * 14) * 2;
        const zb = gh + 6 + lift;
        dl.at(cm, [GREY_X + BAR_W / 2, BAR_Y + BAR_D / 2, zb + GH / 2], () => {
          box3(ctx, c, cm, { x: GREY_X, y: BAR_Y, z: zb, w: BAR_W, d: BAR_D, h: GH, seed: 930 + i, fill: "#fff", alpha: 0.55, hatch: false, edge: 2.2, inner: 1.2 });
        });
      }
      continue;
    }
    const kk = E.whizz(Math.min(1, k));
    const zEnd = i * GH;
    const zStart = gh + 30;
    const x = lerp(GREY_X, STACK_X, kk);
    const z = lerp(zStart, zEnd, kk) + Math.sin(Math.PI * Math.min(1, k)) * 70;
    const sq = k >= 1 ? 1 + landSquash(t, t0 + COPY_FLY, 0.22) : 1 + 0.12 * Math.sin(Math.PI * Math.min(1, k));
    const hh = GH * sq;
    const ww = BAR_W / Math.sqrt(sq);
    dl.at(cm, [x + BAR_W / 2, BAR_Y + BAR_D / 2, z + hh / 2], () => {
      box3(ctx, c, cm, { x: x + (BAR_W - ww) / 2, y: BAR_Y, z, w: ww, d: BAR_D, h: hh, seed: 940 + i, fill: SPOT.grey, gap: 5, edge: 3.4 });
    });
  }
  // robots on the slab
  const qk = appear(1.85, 0.5), ak = appear(2.05, 0.5);
  const qb = billboard(cm, [-318, 30, 0]);
  const ab = billboard(cm, [262, 32, 0]);
  const qs = 0.3 * qb.s, as = 0.4 * ab.s;
  const qPose = qwenPose(t, qb.x, qb.y - 108 * qs, qs);
  const aPose = astraPose(t, ab.x, ab.y - 108 * as, as);
  if (qk > 0) dl.add(qb.depth, () => zoomAt(ctx, qb.x, qb.y, Math.max(0.01, qk), () => robot(ctx, c, qPose)));
  if (ak > 0) dl.add(ab.depth, () => zoomAt(ctx, ab.x, ab.y, Math.max(0.01, ak), () => robot(ctx, c, aPose)));
  dl.flush();

  // ---- energy + labels in screen space over the 3D
  const aRig = robotRig(aPose);
  const pTop = toScreen(cm, [PURP_X + BAR_W / 2, BAR_Y + BAR_D, ph]);
  const pFront = toScreen(cm, [PURP_X + BAR_W * 0.5, BAR_Y + BAR_D, ph * 0.6]);
  // Astra stitches the purple bar with a blue tendril while it grows
  const tk = seg(t, Q.quarenta - 0.02, 0.16, "outExpo");
  const tOff = 1 - smoothstep(Q.resultado - 0.05, Q.resultado + 0.2, t);
  if (tk > 0 && tOff > 0 && aRig.toolTipF) {
    tendril(ctx, c, aRig.toolTipF, pFront, { color: SPOT.astra, seed: 951, k: tk, amp: 12, bow: -20, width: 2.6, intensity: tOff });
    sparkle(ctx, pFront[0], pFront[1], 16 * tOff, SPOT.astra);
  }
  if (aRig.toolTipF && t > Q.mais && t < Q.quarenta) glow(ctx, aRig.toolTipF[0], aRig.toolTipF[1], 26 * seg(t, Q.mais, 0.3), SPOT.astra, 0.8);
  // glow on the grown purple bar
  if (pg > 0.05) glow(ctx, pTop[0], pTop[1] - 6, 70 + 10 * Math.sin(t * 4), SPOT.qwen, 0.35 * Math.min(1, pg));
  burst(ctx, c, pTop[0], pTop[1], { t0: Q.resultado, color: SPOT.qwen, seed: 952, n: 22, speed: 560, life: 0.55 });
  burst(ctx, c, pTop[0], pTop[1], { t0: Q.resultado + 0.03, color: SPOT.astra, seed: 953, n: 12, speed: 420, life: 0.5 });
  // twinkles around the purple top (life on the holds)
  if (t > Q.resultado) {
    for (let i = 0; i < 4; i++) {
      const ph2 = (t * 1.3 + i * 0.27) % 1;
      const a = i * 1.9 + 0.5;
      const r = 60 + 30 * i;
      sparkle(ctx, pTop[0] + Math.cos(a) * r * 0.9, pTop[1] - 30 + Math.sin(a) * r * 0.4, 9 * Math.sin(Math.PI * ph2), i % 2 ? SPOT.astra : SPOT.qwen);
    }
  }

  // Qwen wonders what its score is ("?" pops on the hop, pops away when the grey bar rises)
  const qmK = E.outBackBig((t - 3.16) / 0.25) * (1 - seg(t, Q.oito - 0.05, 0.15, "inCubic"));
  if (qmK > 0.01) {
    const qr = robotRig(qPose);
    ctx.save();
    ctx.translate(qr.head[0] + 34, qr.head[1] - 62 + Math.sin(t * 7) * 4);
    ctx.rotate(0.15 + Math.sin(t * 5) * 0.08);
    ctx.scale(qmK, qmK);
    dtext(ctx, "?", 4, 4, { size: 54, font: DISPLAY.impact, color: SPOT.qwen, weight: 400 });
    dtext(ctx, "?", 0, 0, { size: 54, font: DISPLAY.impact, color: SPOT.ink, weight: 400 });
    ctx.restore();
  }
  // grey number + ANTES pill
  const gTop = toScreen(cm, [GREY_X + BAR_W / 2, BAR_Y + BAR_D / 2, gh]);
  const gk = appear(Q.oito + 0.05, 0.35);
  inkNumber(ctx, c, ptBR(BEFORE * seg(t, Q.oito, 0.32, "outCubic")) + "%", gTop[0], gTop[1] - 26, 66, SPOT.greyDark, gk, 961);
  const gFoot = toScreen(cm, [GREY_X + BAR_W / 2, BAR_Y + BAR_D + 14, 0]);
  label(ctx, c, "ANTES", gFoot[0], gFoot[1], { k: appear(Q.oito + 0.18, 0.35), size: 21, seed: 962, rot: -0.04 });
  // purple count-up + DEPOIS DA EDIÇÃO pill
  const pk = appear(Q.quarenta + 0.02, 0.3);
  const shown = Math.min(AFTER, AFTER * Math.max(0, pg));
  const thump = 1 + 0.22 * kick(t, Q.resultado, { k: 320, damp: 0.35 });
  inkNumber(ctx, c, ptBR(shown) + "%", pTop[0] + 4, pTop[1] - 30, 80, SPOT.qwen, pk * thump, 963);
  const pFoot = toScreen(cm, [PURP_X + BAR_W / 2, BAR_Y + BAR_D + 14, 0]);
  label(ctx, c, "DEPOIS DA EDIÇÃO", pFoot[0], pFoot[1], { k: appear(Q.resultado, 0.35), size: 21, seed: 964, rot: 0.03, accent: SPOT.qwenLight });

  // stack counter 1× … 6×
  const landed = Array.from({ length: 6 }, (_, i) => t >= COPY_T0 + i * COPY_DT + COPY_FLY).filter(Boolean).length;
  const sTop = toScreen(cm, [STACK_X + BAR_W / 2, BAR_Y + BAR_D / 2, landed * GH]);
  if (landed > 0 && t < Q.seis + 0.1) {
    const lastLand = COPY_T0 + (landed - 1) * COPY_DT + COPY_FLY;
    const kk = E.outBackBig((t - lastLand) / 0.18);
    const fade = 1 - smoothstep(Q.seis - 0.02, Q.seis + 0.08, t);
    ctx.save();
    ctx.globalAlpha = fade;
    inkNumber(ctx, c, `${landed}×`, sTop[0] - 4, sTop[1] - 22, 54, SPOT.greyDark, kk, 965);
    ctx.restore();
  }
  // level line: the stack reaches the purple bar's height
  const lvK = seg(t, Q.seis + 0.04, 0.3, "outExpo");
  if (lvK > 0) {
    const a = toScreen(cm, [STACK_X - 14, BAR_Y + BAR_D, 6 * GH]);
    const b = toScreen(cm, [PURP_X + BAR_W + 14, BAR_Y + BAR_D, PH]);
    ctx.save();
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -t * 40;
    ctx.strokeStyle = SPOT.astra;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    const e = lerpP(a, b, lvK);
    ctx.lineTo(e[0], e[1]);
    ctx.stroke();
    ctx.restore();
  }
  return { cm, sTop };
}

/** Facepoint helper with the face's own unit vectors (u right, v down). */
function facePt2(cm: Cam3, f: { o: V3; u: V3; v: V3 }, u: number, v: number): P {
  return toScreen(cm, [f.o[0] + f.u[0] * u + f.v[0] * v, f.o[1] + f.u[1] * u + f.v[1] * v, f.o[2] + f.u[2] * u + f.v[2] * v]);
}
function zoomAt(ctx: Ctx, x: number, y: number, k: number, fn: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.translate(-x, -y);
  fn();
  ctx.restore();
}

/** The "≈ 6×" stamp (Akira), with "A TAXA DE ACERTO" banner slamming under it on the second hit. */
function sixStamp(ctx: Ctx, c: Clock, x: number, y: number, k: number, k2: number) {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.07);
  const sc = (1.9 - 0.9 * Math.min(1, k)) * k * 0.86;
  ctx.scale(sc, sc);
  ctx.globalAlpha *= Math.min(1, k * 1.8);
  const W = 330, H = 116;
  const outer = roundRect(-W / 2, -H / 2, W, H, 12, 4);
  const inner = roundRect(-W / 2 + 9, -H / 2 + 9, W - 18, H - 18, 7, 4);
  spot(ctx, c, outer, SPOT.qwenLight, 971, { off: [9, 8], alpha: 0.9 });
  ctx.fillStyle = "#fff";
  ctx.fill(path(outer));
  line(ctx, c, outer, 972, { w: 6, closed: true, color: SPOT.qwen });
  line(ctx, c, inner, 973, { w: 2.4, closed: true, color: SPOT.qwen });
  dtext(ctx, "≈ 6×", 4, 32, { size: 86, font: DISPLAY.impact, color: SPOT.qwen, weight: 400 });
  if (k2 > 0) {
    ctx.save();
    ctx.translate(W / 2 + 192, 6);
    ctx.rotate(0.05);
    const s2 = (1.6 - 0.6 * Math.min(1, k2)) * k2;
    ctx.scale(s2, s2);
    const bw = 360, bh = 52;
    const ban = roundRect(-bw / 2, -bh / 2, bw, bh, 6, 3);
    spot(ctx, c, ban, SPOT.astra, 974, { off: [7, 6] });
    ctx.fillStyle = SPOT.ink;
    ctx.fill(path(ban));
    line(ctx, c, ban, 975, { w: 3, closed: true });
    dtext(ctx, "A TAXA DE ACERTO", 0, 13, { size: 36, font: DISPLAY.condensed, color: "#fff", weight: 900 });
    ctx.restore();
  }
  ctx.restore();
}

export function paint(ctx: Ctx, c: Clock, w: number, h: number): void {
  const t = c.t;
  // 2D camera: slow push on the loop, a nudge with the dot, anticipation, then the whip pan onto the chart
  const cm2 = cam(t, [
    { t: 0, x: 540, y: 500, zoom: 1.0 },
    { t: SNAP - 0.02, zoom: 1.05, ease: "inOutCubic" },
    { t: SNAP + 0.12, zoom: 0.98, ease: "outExpo" },
    { t: HIT_T, x: 610, ease: "outCubic" },
    { t: 1.18, x: 585, zoom: 1.02, ease: "inOutCubic" },
    { t: 1.78, x: 540 + CHX, zoom: 1.0, ease: "whizz" },
  ]);
  // impacts: the stamp and the banner shake the frame
  const sh = kick(t, Q.seis, { k: 900, damp: 0.22 }) * 12 + kick(t, Q.vezes, { k: 900, damp: 0.25 }) * 6 + kick(t, Q.oito, { k: 700, damp: 0.3 }) * 3;
  cm2.x += sh * 0.6;
  cm2.y += sh;
  cm2.rot += sh * 0.0012;

  ctx.save();
  applyCam(ctx, cm2, w, h);
  if (t < 1.85) paintLoop(ctx, c, t);
  let sTop: P = [CHX + 480, 560];
  if (t > 1.05) sTop = paintChart(ctx, c, t).sTop;
  ctx.restore();
  camSmear(ctx, cm2, w, h, c, { seed: 99 });

  // ---- screen-space overlays (not ghosted by the smear)
  const sx = 540 + (sTop[0] - cm2.x) * 0; // stamp sits at a fixed place in frame
  void sx;
  const sk = Math.max(0, Math.min(1.2, E.outBack((t - Q.seis) / 0.22)));
  const sk2 = Math.max(0, E.outBack((t - Q.vezes) / 0.2));
  const stX = 372, stY = 488;
  if (t > Q.seis - 0.01) {
    const f = 1 - seg(t, Q.seis, 0.55, "outCubic");
    focusLines(ctx, c, stX, stY, 150 + 40 * (1 - f), 640, 54, 981, 0.55 * f + 0.1);
    burst(ctx, c, stX, stY, { t0: Q.seis, color: SPOT.qwen, seed: 982, n: 24, speed: 900, life: 0.55 });
    starGlint(ctx, stX + 150, stY - 50, 14 * Math.max(0, Math.sin(t * 6)), SPOT.astra);
  }
  sixStamp(ctx, c, stX, stY, sk, sk2);
  void glowStroke;
  void hatch;
}
