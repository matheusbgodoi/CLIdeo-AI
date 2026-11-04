/**
 * Spot Ink — a drawn look for explainer b-roll: white paper, black ink with a hand wobble that boils on twos,
 * manga hatching and focus lines, and one to three strong SPOT colours painted under the line, slightly off
 * register, only on what the line is about (everything else stays black and white). Characters are robots (v2:
 * thick outer contour, thin interior detail, panel seams and screws, ribbed neck, ONE continuous corrugated sleeve
 * per limb, hands with palm + three fingers + thumb holding tools in the grip, cross-hatched form shadow, a cast
 * shadow on the ground); each robot's head carries the traits of the brand it stands for.
 *
 * Companions: spotink3d.ts (orthographic 3D in this look), spotinkEnergy.ts (energy cloud, orb, tendrils, glow,
 * dark paper), spotinkMotion.ts (ease and whizz, springs, tracks, camera, morphs).
 * Canvas painter helpers (deterministic: seeded randomness, no clock). Geometry in canvas pixels.
 * Look rules and the approved example: references/spot-ink.md.
 */
import { Ctx } from "./anime/surface";
import { P, Poly, ellipse, normals, resample, roundRect, path } from "./anime/geom";
import { ink } from "./anime/cel";
import { Rand, noise1, Seed, hashString } from "./anime/random";

export const SPOT = {
  paper: "#FBFAF6",
  ink: "#121212",
  grey: "#D5D2CA",
  greyDark: "#8F8B83",
  astra: "#1F5BFF",
  astraLight: "#A8C2FF",
  qwen: "#6B47F5",
  qwenLight: "#CDBFFF",
  hot: "#FF3B5C", // reserved third spot (alerts), use sparingly
};

export interface Clock {
  t: number; // seconds into the piece
  frame: number;
  fps: number;
}

const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** 0..1 progress of [a, a+d] with an expo-out ease (bezier .16,1,.3,1 look-alike). */
export const prog = (t: number, a: number, d: number) => {
  const x = clamp01((t - a) / d);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
};
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** Springy pop 0..~1.08..1 for stamps and labels. */
export const pop = (t: number, a: number, d = 0.35) => {
  const x = clamp01((t - a) / d);
  if (x <= 0) return 0;
  return 1 + Math.sin(x * Math.PI * 1.25) * 0.12 * (1 - x) - Math.pow(1 - x, 3);
};

/** Line seeds change every second frame: the line "boils" like hand-drawn animation on twos. */
export const boil = (c: Clock, base: Seed) => (typeof base === "string" ? hashString(base) : base) * 977 + Math.floor(c.frame / 2) * 13;
/** A point nudged on twos (hand wobble for loose marks). */
export const wob = (c: Clock, p: P, amp: number, seed: number): P => [
  p[0] + (noise1(Math.floor(c.frame / 2) * 0.9, seed) - 0.5) * 2 * amp,
  p[1] + (noise1(Math.floor(c.frame / 2) * 0.9, seed + 17) - 0.5) * 2 * amp,
];

// ---------------------------------------------------------------- paper and ink

const DARK_CTX = new WeakMap<Ctx, boolean>();
/** Mark a context as painted on dark paper (spotinkEnergy.paperDark does it); paper() clears it. */
export const setDark = (ctx: Ctx, on: boolean) => {
  DARK_CTX.set(ctx, on);
};
/** True after paperDark() on this context (glows add light instead of tinting). */
export const isDark = (ctx: Ctx) => DARK_CTX.get(ctx) === true;

export function paper(ctx: Ctx, w: number, h: number, seed = 5) {
  setDark(ctx, false);
  ctx.fillStyle = SPOT.paper;
  ctx.fillRect(0, 0, w, h);
  const r = new Rand(seed);
  ctx.fillStyle = "rgba(60,50,40,0.05)";
  for (let i = 0; i < (w * h) / 900; i++) ctx.fillRect(r.next() * w, r.next() * h, 1.6, 1.6);
}

export interface LineOpts {
  w?: number;
  closed?: boolean;
  color?: string;
  alpha?: number;
  vary?: number;
  taper?: boolean;
  /** resample spacing in local units (default 4; use 1.5 for small parts so round tips stay round) */
  step?: number;
}

/** Ink line that boils on twos. */
export function line(ctx: Ctx, c: Clock, poly: Poly, seed: Seed, o: LineOpts = {}) {
  ink(ctx, poly, {
    width: o.w ?? 4,
    color: o.color ?? SPOT.ink,
    closed: o.closed ?? false,
    seed: boil(c, seed),
    vary: o.vary ?? 0.32,
    taper: o.taper,
    alpha: o.alpha,
    step: o.step ?? 4,
  });
}

/** The first `k` (0..1) of a polyline, for draw-on. */
export function partial(poly: Poly, k: number, closed = false): Poly {
  if (k >= 1) return closed ? [...poly, poly[0]] : poly;
  const pts = resample(poly, 3, closed);
  return pts.slice(0, Math.max(2, Math.round(pts.length * clamp01(k))));
}

/** Spot colour painted under the line: off register, dry-brush streaks, its own wobble. */
export function spot(ctx: Ctx, c: Clock, poly: Poly, color: string, seed: Seed, o: { off?: P; alpha?: number; streak?: string } = {}) {
  const [dx, dy] = o.off ?? [6, 5];
  const s = typeof seed === "string" ? hashString(seed) : seed;
  const jit: Poly = poly.map((p, i) => [p[0] + dx + (noise1(i * 0.7 + Math.floor(c.frame / 2) * 0.3, s) - 0.5) * 3, p[1] + dy + (noise1(i * 0.7, s + 9) - 0.5) * 3]);
  const shape = path(jit);
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.fillStyle = color;
  ctx.fill(shape);
  ctx.clip(shape);
  // dry-brush streaks: lighter drags across the fill
  const r = new Rand(s);
  const xs = jit.map((p) => p[0]);
  const ys = jit.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  ctx.strokeStyle = o.streak ?? "rgba(255,255,255,0.22)";
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const y = y0 + (y1 - y0) * (0.15 + 0.7 * r.next());
    ctx.lineWidth = 2 + r.next() * 5;
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 - x0) * r.next() * 0.4, y);
    ctx.lineTo(x0 + (x1 - x0) * (0.6 + r.next() * 0.4), y + (r.next() - 0.5) * 10);
    ctx.stroke();
  }
  ctx.restore();
}

/** Manga hatching inside a shape. */
export function hatch(ctx: Ctx, poly: Poly, o: { angle?: number; gap?: number; w?: number; alpha?: number; color?: string } = {}) {
  const shape = path(poly);
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const R = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const a = o.angle ?? -0.9, gap = o.gap ?? 9;
  ctx.save();
  ctx.clip(shape);
  ctx.globalAlpha *= o.alpha ?? 0.8;
  ctx.strokeStyle = o.color ?? SPOT.ink;
  ctx.lineWidth = o.w ?? 1.6;
  const ux = Math.cos(a), uy = Math.sin(a);
  for (let d = -R; d <= R; d += gap) {
    ctx.beginPath();
    ctx.moveTo(cx - ux * R - uy * d, cy - uy * R + ux * d);
    ctx.lineTo(cx + ux * R - uy * d, cy + uy * R + ux * d);
    ctx.stroke();
  }
  ctx.restore();
}

/** Manga focus lines (speed burst) around a point; boil on twos. */
export function focusLines(ctx: Ctx, c: Clock, cx: number, cy: number, r0: number, r1: number, n: number, seed: number, alpha = 0.5) {
  const r = new Rand(seed + Math.floor(c.frame / 2));
  ctx.save();
  ctx.fillStyle = SPOT.ink;
  ctx.globalAlpha *= alpha;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r.next() * 0.06;
    const inner = r0 * (0.9 + r.next() * 0.5);
    const wdt = 0.0025 + r.next() * 0.006;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a - wdt) * r1, cy + Math.sin(a - wdt) * r1);
    ctx.lineTo(cx + Math.cos(a + wdt) * r1, cy + Math.sin(a + wdt) * r1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- type, labels, stamps

export function text(ctx: Ctx, s: string, x: number, y: number, o: { size: number; color?: string; weight?: number; align?: CanvasTextAlign; rot?: number; alpha?: number; track?: number }) {
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.font = `${o.weight ?? 800} ${o.size}px ${SANS}`;
  ctx.textAlign = o.align ?? "left";
  ctx.textBaseline = "alphabetic";
  if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${(o.track ?? -0.02) * o.size}px`;
  ctx.fillStyle = o.color ?? SPOT.ink;
  ctx.fillText(s, 0, 0);
  ctx.restore();
}

export const measure = (ctx: Ctx, s: string, size: number, weight = 800) => {
  ctx.save();
  ctx.font = `${weight} ${size}px ${SANS}`;
  if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${-0.02 * size}px`;
  const m = ctx.measureText(s).width;
  ctx.restore();
  return m;
};

/** Drawn label: white pill with an ink outline, an optional painted emblem on the left. */
export function label(ctx: Ctx, c: Clock, s: string, x: number, y: number, o: { k: number; size?: number; emblem?: (ctx: Ctx, cx: number, cy: number, r: number) => void; accent?: string; rot?: number; seed?: number }) {
  if (o.k <= 0) return;
  const size = o.size ?? 34;
  const tw = measure(ctx, s, size);
  const pad = size * 0.55, er = o.emblem ? size * 0.62 : 0;
  const w = tw + pad * 2 + (o.emblem ? er * 2 + size * 0.35 : 0), h = size * 1.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.rot ?? -0.03);
  ctx.scale(o.k, o.k);
  const box = roundRect(-w / 2, -h / 2, w, h, h / 2, 8);
  if (o.accent) spot(ctx, c, box, o.accent, (o.seed ?? 3) + 1, { off: [7, 7] });
  ctx.fillStyle = "#fff";
  ctx.fill(path(box));
  line(ctx, c, box, o.seed ?? 3, { w: 3.6, closed: true });
  let tx = -w / 2 + pad;
  if (o.emblem) {
    o.emblem(ctx, tx + er, 0, er);
    tx += er * 2 + size * 0.35;
  }
  text(ctx, s, tx, size * 0.36, { size });
  ctx.restore();
}

/** Rubber stamp: rough double border, tilted, slams in with `k` (pop). */
export function stamp(ctx: Ctx, c: Clock, s: string, x: number, y: number, o: { k: number; size?: number; color?: string; rot?: number; seed?: number; sub?: string }) {
  if (o.k <= 0) return;
  const size = o.size ?? 44;
  const tw = Math.max(measure(ctx, s, size, 900), o.sub ? measure(ctx, o.sub, size * 0.42, 700) : 0);
  const w = tw + size * 1.0, h = size * (o.sub ? 1.95 : 1.45);
  const col = o.color ?? SPOT.qwen;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.rot ?? -0.08);
  const sc = 1.6 - 0.6 * Math.min(1, o.k);
  ctx.scale(sc * o.k, sc * o.k);
  ctx.globalAlpha *= Math.min(1, o.k * 1.6);
  const outer = roundRect(-w / 2, -h / 2, w, h, 10, 4);
  const inner = roundRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 6, 4);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill(path(outer));
  line(ctx, c, outer, o.seed ?? 11, { w: 5, closed: true, color: col });
  line(ctx, c, inner, (o.seed ?? 11) + 1, { w: 2.2, closed: true, color: col });
  text(ctx, s, 0, o.sub ? -size * 0.02 : size * 0.36, { size, color: col, weight: 900, align: "center" });
  if (o.sub) text(ctx, o.sub, 0, size * 0.62, { size: size * 0.42, color: col, weight: 700, align: "center", track: 0.04 });
  ctx.restore();
}

// ---------------------------------------------------------------- brand emblems (official marks, as geometry)

const OPENAI_D =
  "m297.06 130.97c7.26-21.79 4.76-45.66-6.85-65.48-17.46-30.4-52.56-46.04-86.84-38.68-15.25-17.18-37.16-26.95-60.13-26.81-35.04-.08-66.13 22.48-76.91 55.82-22.51 4.61-41.94 18.7-53.31 38.67-17.59 30.32-13.58 68.54 9.92 94.54-7.26 21.79-4.76 45.66 6.85 65.48 17.46 30.4 52.56 46.04 86.84 38.68 15.24 17.18 37.16 26.95 60.13 26.8 35.06.09 66.16-22.49 76.94-55.86 22.51-4.61 41.94-18.7 53.31-38.67 17.57-30.32 13.55-68.51-9.94-94.51zm-120.28 168.11c-14.03.02-27.62-4.89-38.39-13.88.49-.26 1.34-.73 1.89-1.07l63.72-36.8c3.26-1.85 5.26-5.32 5.24-9.07v-89.83l26.93 15.55c.29.14.48.42.52.74v74.39c-.04 33.08-26.83 59.9-59.91 59.97zm-128.84-55.03c-7.03-12.14-9.56-26.37-7.15-40.18.47.28 1.3.79 1.89 1.13l63.72 36.8c3.23 1.89 7.23 1.89 10.47 0l77.79-44.92v31.1c.02.32-.13.63-.38.83l-64.41 37.19c-28.69 16.52-65.33 6.7-81.92-21.95zm-16.77-139.09c7-12.16 18.05-21.46 31.21-26.29 0 .55-.03 1.52-.03 2.2v73.61c-.02 3.74 1.98 7.21 5.23 9.06l77.79 44.91-26.93 15.55c-.27.18-.61.21-.91.08l-64.42-37.22c-28.63-16.58-38.45-53.21-21.95-81.89zm221.26 51.49-77.79-44.92 26.93-15.54c.27-.18.61-.21.91-.08l64.42 37.19c28.68 16.57 38.51 53.26 21.94 81.94-7.01 12.14-18.05 21.44-31.2 26.28v-75.81c.03-3.74-1.96-7.2-5.2-9.06zm26.8-40.34c-.47-.29-1.3-.79-1.89-1.13l-63.72-36.8c-3.23-1.89-7.23-1.89-10.47 0l-77.79 44.92v-31.1c-.02-.32.13-.63.38-.83l64.41-37.16c28.69-16.55 65.37-6.7 81.91 22 6.99 12.12 9.52 26.31 7.15 40.1zm-168.51 55.43-26.94-15.55c-.29-.14-.48-.42-.52-.74v-74.39c.02-33.12 26.89-59.96 60.01-59.94 14.01 0 27.57 4.92 38.34 13.88-.49.26-1.33.73-1.89 1.07l-63.72 36.8c-3.26 1.85-5.26 5.31-5.24 9.06l-.04 89.79zm14.63-31.54 34.65-20.01 34.65 20v40.01l-34.65 20-34.65-20z";
const QWEN_STAR_D =
  "M119.12 163.03H98.88L87.54 144.71H49.64L61.26 126.39H80.7L38.42 55.29H61.26L83.3 19.03L93.56 37.35L83.3 55.29H161.58L151.32 72.54L170.76 106.28H151.32L141.16 88.34L101.18 163.03H119.12Z";
const QWEN_HEX_D =
  "M174.82 108.75L155.38 75L165.64 57.75C166.46 56.31 166.46 54.53 165.64 53.09L155.38 35.84C154.86 34.91 153.87 34.33 152.78 34.33H114.88L106.14 19.03C105.62 18.1 104.63 17.52 103.54 17.52H83.3C82.21 17.52 81.22 18.1 80.7 19.03L61.26 52.77H41.02C39.93 52.77 38.94 53.35 38.42 54.28L28.16 71.53C27.34 72.97 27.34 74.75 28.16 76.19L45.52 107.5L36.78 122.8C35.96 124.24 35.96 126.02 36.78 127.46L47.04 144.71C47.56 145.64 48.55 146.22 49.64 146.22H87.54L96.28 161.52C96.8 162.45 97.79 163.03 98.88 163.03H119.12C120.21 163.03 121.2 162.45 121.72 161.52L141.16 127.78H158.52C159.61 127.78 160.6 127.2 161.12 126.27L171.38 109.02C172.2 107.58 172.2 105.8 171.38 104.36L174.82 108.75Z";

let OPENAI: Path2D | null = null, QSTAR: Path2D | null = null, QHEX: Path2D | null = null;
/** OpenAI knot (official mark, 320-unit box) centred at (cx, cy) with radius r. */
export function openaiMark(ctx: Ctx, cx: number, cy: number, r: number, color = SPOT.ink, rot = 0) {
  OPENAI ??= new Path2D(OPENAI_D);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale((r * 2) / 320, (r * 2) / 320);
  ctx.translate(-160, -160);
  ctx.fillStyle = color;
  ctx.fill(OPENAI);
  ctx.restore();
}
/** Qwen mark (official, 200-unit box): purple hexagon and the white star. */
export function qwenMark(ctx: Ctx, cx: number, cy: number, r: number, color = SPOT.qwen, star = "#fff") {
  QSTAR ??= new Path2D(QWEN_STAR_D);
  QHEX ??= new Path2D(QWEN_HEX_D);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale((r * 2) / 160, (r * 2) / 160);
  ctx.translate(-100, -90);
  ctx.fillStyle = color;
  ctx.fill(QHEX);
  ctx.fillStyle = star;
  ctx.fill(QSTAR);
  ctx.restore();
}

// ---------------------------------------------------------------- robots (v2)
//
// The robot is drawn in its own frame: hip centre at (0, 0), facing LEFT (-x is the front), 1 unit = 1 px at s = 1
// (≈ 500 px from boot sole to antenna-ball top, ≈ 220 px wide at the ears; sole at hip + 108, head centre at
// hip − 246). Outer contours are thick and boil; interior detail is thin.
// Limbs are ONE continuous corrugated sleeve each (rings across the tube, smooth bend at the elbow/knee, no seams);
// hands have a palm, three fingers and a thumb with rounded tips; a tool sits IN the grip (palm → tool → fingers).

export type Eyes = "open" | "spiral" | "happy" | "focus" | "closed" | "wide" | "blink";
export type HandPose = "open" | "grip" | "point" | "fist";
export type ToolKind = "scalpel" | "probe" | "wrench";
export interface RobotPose {
  x: number;
  y: number; // hip centre
  s: number; // scale (1 ≈ 500 px from sole to antenna-ball top; sole = y + 108·s, head centre = y − 246·s)
  rot?: number; // whole-body rotation (lying = PI/2 or -PI/2)
  kind: "astra" | "qwen";
  paint: number; // 0 = ink only, 1 = spot colour painted in
  eyes: Eyes;
  lookX?: number; // -1..1 gaze
  /** arms: shoulder→elbow and elbow→wrist angles (radians, 0 = right, PI/2 = down), per side */
  armF?: [number, number];
  armB?: [number, number]; // default front [1.7, 1.3], back [1.35, 1.5] (hangs slightly behind the hip)
  legs?: [number, number]; // leg angles from vertical (stand: [0.08,-0.08])
  hold?: ToolKind | null; // in the front hand
  holdB?: ToolKind | null; // in the back hand
  lid?: number; // qwen: head hatch open 0..1
  flip?: boolean; // face right instead of left (brand marks are never mirrored)
  headUpright?: boolean; // keep the head facing the camera when the body is rotated (lying down)
  seed: number;
  // ---- v2 (all optional)
  /** hand shapes (default: "grip" when holding a tool, else "open") */
  handF?: HandPose;
  handB?: HandPose;
  /** extra wrist bend, rad (default 0) */
  wristF?: number;
  wristB?: number;
  /** tool axis in the hand, rad from the forearm direction (default −π/2 + 0.55: tip out of the little-finger side, angled forward) */
  toolAngF?: number;
  toolAngB?: number;
  /** torso tilt around the pelvis, rad (+ = lean forward) — anticipation / follow-through */
  lean?: number;
  /** vertical squash/stretch about the ground, 0.85..1.15 (area kept) */
  squash?: number;
  /** head tilt around the neck, rad */
  headTilt?: number;
  /** antenna sway, rad (drive it with kick() for follow-through) */
  antenna?: number;
  /** hatched cast shadow on the ground (default: on when not rotated) */
  shadow?: boolean;
  /** glint on the front tool's tip 0..1 (default 1 when holding) */
  glint?: number;
  /** antenna LED on (default: blinks slowly) */
  led?: boolean;
  /** world direction TOWARDS the light, rad (default −2.2: from the upper left) */
  light?: number;
}

// tiny 2D affine maths (canvas order: [a, b, c, d, e, f])
type M2 = [number, number, number, number, number, number];
const ID: M2 = [1, 0, 0, 1, 0, 0];
const mul = (m: M2, n: M2): M2 => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const mT = (m: M2, x: number, y: number) => mul(m, [1, 0, 0, 1, x, y]);
const mR = (m: M2, a: number) => mul(m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]);
const mS = (m: M2, sx: number, sy: number) => mul(m, [sx, 0, 0, sy, 0, 0]);
const mP = (m: M2, p: P): P => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
const about = (m: M2, pv: P, f: (m: M2) => M2) => mT(f(mT(m, pv[0], pv[1])), -pv[0], -pv[1]);
const withM = (ctx: Ctx, m: M2, draw: () => void) => {
  ctx.save();
  ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  draw();
  ctx.restore();
};

// rig constants (robot frame)
const RIG = {
  hipF: [-12, -16] as P,
  hipB: [12, -18] as P,
  thigh: 54,
  shin: 50,
  shoulderF: [-12, -126] as P,
  shoulderB: [14, -126] as P,
  upper: 50,
  fore: 44,
  head: [0, -246] as P,
  W: 168,
  H: 140,
  neckTop: -178,
  pelvis: [0, -38] as P,
  ground: 108,
  grip: [21, 0] as P,
};
const TOOL_TIP: Record<ToolKind, P> = { scalpel: [64, -4.5], probe: [72, 0], wrench: [54, 0] };

interface Built {
  base: M2;
  upper: M2;
  head: M2;
  L: P;
  legF: [P, P, P];
  legB: [P, P, P];
  armF: [P, P, P];
  armB: [P, P, P];
  angF: number;
  angB: number;
  poseF: HandPose;
  poseB: HandPose;
  toolF: number;
  toolB: number;
}
const limbPts = (a: P, ang1: number, l1: number, ang2: number, l2: number): [P, P, P] => {
  const e: P = [a[0] + Math.cos(ang1) * l1, a[1] + Math.sin(ang1) * l1];
  return [a, e, [e[0] + Math.cos(ang2) * l2, e[1] + Math.sin(ang2) * l2]];
};
const DEF_TOOL = -Math.PI / 2 + 0.55;
function build(p: RobotPose): Built {
  let base = mT(ID, p.x, p.y);
  if (p.rot) base = mR(base, p.rot);
  base = mS(base, p.s * (p.flip ? -1 : 1), p.s);
  const sq = Math.max(0.6, Math.min(1.4, p.squash ?? 1));
  if (sq !== 1) base = about(base, [0, RIG.ground], (m) => mS(m, 1 / Math.sqrt(sq), sq));
  const upper = p.lean ? about(base, RIG.pelvis, (m) => mR(m, -p.lean!)) : base;
  let head = upper;
  if (p.headUpright && p.rot) head = about(head, RIG.head, (m) => mR(m, -p.rot! * (p.flip ? -1 : 1)));
  if (p.headTilt) head = about(head, [0, RIG.neckTop], (m) => mR(m, p.headTilt!));
  // light, in the robot frame
  const la = p.light ?? -2.2;
  const lr = la - (p.rot ?? 0);
  const L: P = [Math.cos(lr) * (p.flip ? -1 : 1), Math.sin(lr)];
  const legs = p.legs ?? [0.1, -0.1];
  const legF = limbPts(RIG.hipF, Math.PI / 2 + legs[0], RIG.thigh, Math.PI / 2 + legs[0] * 0.4, RIG.shin);
  const legB = limbPts(RIG.hipB, Math.PI / 2 + legs[1], RIG.thigh, Math.PI / 2 + legs[1] * 0.4, RIG.shin);
  const armF = limbPts(RIG.shoulderF, p.armF?.[0] ?? 1.7, RIG.upper, p.armF?.[1] ?? 1.3, RIG.fore);
  const armB = limbPts(RIG.shoulderB, p.armB?.[0] ?? 1.35, RIG.upper, p.armB?.[1] ?? 1.5, RIG.fore);
  const dir = (a: [P, P, P]) => Math.atan2(a[2][1] - a[1][1], a[2][0] - a[1][0]);
  return {
    base,
    upper,
    head,
    L,
    legF,
    legB,
    armF,
    armB,
    angF: dir(armF) + (p.wristF ?? 0),
    angB: dir(armB) + (p.wristB ?? 0),
    poseF: p.handF ?? (p.hold ? "grip" : "open"),
    poseB: p.handB ?? (p.holdB ? "grip" : "open"),
    toolF: p.toolAngF ?? DEF_TOOL,
    toolB: p.toolAngB ?? DEF_TOOL,
  };
}
const handM = (arm: [P, P, P], ang: number): M2 => mR(mT(ID, arm[2][0], arm[2][1]), ang);

export interface RobotRig {
  hip: P;
  chest: P;
  head: P;
  /** midpoint between the eyes */
  eyes: P;
  antenna: P;
  /** wrists */
  wristF: P;
  wristB: P;
  /** centre of each grip (where a held tool crosses the fist) */
  gripF: P;
  gripB: P;
  /** tool tips (null when the hand is empty) */
  toolTipF: P | null;
  toolTipB: P | null;
  /** index fingertip of a pointing hand (or the hand's front) */
  fingerF: P;
  fingerB: P;
  /** ground contact under the robot */
  ground: P;
  /** screen px per robot unit */
  scale: number;
}
/** Where things are in canvas px for a pose (aim tendrils, sparks, labels and cameras at a robot). */
export function robotRig(p: RobotPose): RobotRig {
  const b = build(p);
  const hF = mul(b.upper, handM(b.armF, b.angF)), hB = mul(b.upper, handM(b.armB, b.angB));
  const tip = (hm: M2, kind: ToolKind | null | undefined, ang: number) => (kind ? mP(mR(mT(hm, RIG.grip[0], RIG.grip[1]), ang), TOOL_TIP[kind]) : null);
  const finger = (hm: M2, pose: HandPose): P => mP(hm, pose === "point" ? [46, 9] : pose === "open" ? [43, 0] : [31, 0]);
  return {
    hip: mP(b.base, [0, 0]),
    chest: mP(b.upper, [-6, -88]),
    head: mP(b.head, RIG.head),
    eyes: mP(b.head, [RIG.head[0] + (p.lookX ?? 0) * 10, RIG.head[1] + 14]),
    antenna: mP(b.head, [6 + Math.sin(p.antenna ?? 0) * 52, RIG.head[1] - RIG.H / 2 - 54]),
    wristF: mP(b.upper, b.armF[2]),
    wristB: mP(b.upper, b.armB[2]),
    gripF: mP(hF, RIG.grip),
    gripB: mP(hB, RIG.grip),
    toolTipF: tip(hF, p.hold, b.toolF),
    toolTipB: tip(hB, p.holdB, b.toolB),
    fingerF: finger(hF, b.poseF),
    fingerB: finger(hB, b.poseB),
    ground: mP(b.base, [0, RIG.ground]),
    scale: p.s,
  };
}

/** Four-point star glint (ink-free, spot colour). */
export function starGlint(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.22 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draw a brand mark un-mirrored inside a (possibly) flipped robot. */
const unflip = (ctx: Ctx, flip: boolean | undefined, cx: number, cy: number, draw: () => void) => {
  if (!flip) return draw();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.translate(-cx, -cy);
  draw();
  ctx.restore();
};

// ---- drawing helpers for the robot

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const len = (a: P) => Math.hypot(a[0], a[1]);
const unit = (a: P): P => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
/** Polygon with rounded corners (quadratic fillets). */
export function roundPoly(pts: Poly, r: number, seg = 5): Poly {
  const out: Poly = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const d1 = unit(sub(p0, p1)), d2 = unit(sub(p2, p1));
    const rr = Math.min(r, len(sub(p0, p1)) / 2, len(sub(p2, p1)) / 2);
    const a: P = [p1[0] + d1[0] * rr, p1[1] + d1[1] * rr], b: P = [p1[0] + d2[0] * rr, p1[1] + d2[1] * rr];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * p1[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p1[1] + t * t * b[1]]);
    }
  }
  return out;
}
/** Centreline through a → e → b with a smooth fillet at e (elbow/knee), resampled every `step`. */
function bendLine(a: P, e: P, b: P, r: number, step = 3): Poly {
  const l1 = len(sub(e, a)), l2 = len(sub(b, e));
  const d = Math.min(r, l1 * 0.45, l2 * 0.45);
  const u1 = unit(sub(e, a)), u2 = unit(sub(b, e));
  const e1: P = [e[0] - u1[0] * d, e[1] - u1[1] * d], e2: P = [e[0] + u2[0] * d, e[1] + u2[1] * d];
  const pts: Poly = [a, e1];
  for (let k = 1; k <= 8; k++) {
    const t = k / 8, u = 1 - t;
    pts.push([u * u * e1[0] + 2 * u * t * e[0] + t * t * e2[0], u * u * e1[1] + 2 * u * t * e[1] + t * t * e2[1]]);
  }
  pts.push(b);
  return resample(pts, step, false);
}
const bboxP = (poly: Poly) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
};
/** Parallel lines (angle, gap) over a box, in the current clip. */
function hatchBox(ctx: Ctx, b: { x0: number; y0: number; x1: number; y1: number }, angle: number, gap: number, w: number, alpha: number, color = SPOT.ink) {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const R = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 + 2;
  const ux = Math.cos(angle), uy = Math.sin(angle);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  for (let d = -R; d <= R; d += gap) {
    ctx.moveTo(cx - ux * R - uy * d, cy - uy * R + ux * d);
    ctx.lineTo(cx + ux * R - uy * d, cy + uy * R + ux * d);
  }
  ctx.stroke();
  ctx.restore();
}
/**
 * Form shadow in ink: the part of `shape` NOT covered by the shape nudged towards the light (a crescent on the far
 * side) gets hatching; a narrower core crescent gets cross-hatching. `exclude` keeps a hole clean (a screen).
 */
function shadeInk(ctx: Ctx, shape: Poly, L: P, o: { d1: number; d2: number; gap?: number; w?: number; alpha?: number; exclude?: Poly; angle?: number }) {
  const sp = path(shape);
  const b = bboxP(shape);
  const cut = (d: number) => {
    const p = new Path2D();
    p.rect(b.x0 - 50, b.y0 - 50, b.x1 - b.x0 + 100, b.y1 - b.y0 + 100);
    p.addPath(sp, new DOMMatrix([1, 0, 0, 1, L[0] * d, L[1] * d]));
    return p;
  };
  const gap = o.gap ?? 5;
  const ang = o.angle ?? -1.0;
  ctx.save();
  ctx.clip(sp);
  if (o.exclude) {
    const ex = new Path2D();
    ex.rect(b.x0 - 50, b.y0 - 50, b.x1 - b.x0 + 100, b.y1 - b.y0 + 100);
    ex.addPath(path(o.exclude));
    ctx.clip(ex, "evenodd");
  }
  ctx.save();
  ctx.clip(cut(o.d1), "evenodd");
  hatchBox(ctx, b, ang, gap, o.w ?? 1.3, o.alpha ?? 0.55);
  ctx.restore();
  ctx.save();
  ctx.clip(cut(o.d2), "evenodd");
  hatchBox(ctx, b, ang + 1.25, gap * 0.9, o.w ?? 1.3, (o.alpha ?? 0.55) * 0.95);
  ctx.restore();
  ctx.restore();
}
/** A thin interior line (no boil: detail stays calm under the boiling contour). */
function thin(ctx: Ctx, pts: Poly, w = 1.4, alpha = 0.85, color = SPOT.ink, closed = false) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(path(pts, closed));
  ctx.restore();
}
/** A screw/rivet head: white disc, ink ring, slot. */
function screw(ctx: Ctx, x: number, y: number, r: number, ang: number, slot = true) {
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = SPOT.ink;
  ctx.lineWidth = Math.max(0.9, r * 0.38);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (slot) {
    ctx.lineWidth = Math.max(0.8, r * 0.32);
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(ang) * r * 0.6, y - Math.sin(ang) * r * 0.6);
    ctx.lineTo(x + Math.cos(ang) * r * 0.6, y + Math.sin(ang) * r * 0.6);
    ctx.stroke();
  } else {
    ctx.fillStyle = SPOT.ink;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

interface Paint {
  col: string;
  lite: string;
  k: number; // paint 0..1
  L: P;
}

/**
 * One continuous corrugated sleeve along a centreline: white (or tinted) tube, spot colour off register, rings
 * across it (bowed towards the extremity), cross-contour hatching on the side away from the light, a specular
 * streak on the lit side and two boiling contour lines. Ends are open (covered by sockets, cuffs, boots).
 */
function sleeve(ctx: Ctx, c: Clock, cl: Poly, w0: number, w1: number, pt: Paint, o: { seed: number; fill: string; tintK: number; lw: number; gap?: number }) {
  const n = cl.length;
  if (n < 2) return;
  const ns = normals(cl, false);
  const S: number[] = [0];
  for (let i = 1; i < n; i++) S.push(S[i - 1] + len(sub(cl[i], cl[i - 1])));
  const total = S[n - 1];
  const gap = o.gap ?? 7.5;
  const hw = S.map((s) => (w0 + (w1 - w0) * (s / total)) / 2 + 0.85 * (0.5 + 0.5 * Math.cos((2 * Math.PI * s) / gap)));
  const left: Poly = cl.map((p, i) => [p[0] + ns[i][0] * hw[i], p[1] + ns[i][1] * hw[i]]);
  const right: Poly = cl.map((p, i) => [p[0] - ns[i][0] * hw[i], p[1] - ns[i][1] * hw[i]]);
  const outline = [...left, ...right.slice().reverse()];
  const op = path(outline);
  ctx.save();
  ctx.fillStyle = o.fill;
  ctx.fill(op);
  if (o.tintK > 0) {
    ctx.save();
    ctx.globalAlpha *= o.tintK;
    ctx.translate(2.2, 1.8);
    ctx.fillStyle = pt.lite;
    ctx.fill(op);
    ctx.restore();
  }
  // cross-contour hatching on the shadow side + specular on the lit side
  const hatchP = new Path2D(), spec: Poly = [];
  for (let i = 0; i < n; i++) {
    const dl = ns[i][0] * pt.L[0] + ns[i][1] * pt.L[1];
    const sgn = dl > 0 ? -1 : 1; // shadow side normal = sgn * n
    const strength = Math.abs(dl);
    if (strength > 0.18 && S[i] > 3 && S[i] < total - 3) {
      const a = 0.95, b = 0.95 - 0.55 * Math.min(1, strength + 0.2);
      hatchP.moveTo(cl[i][0] + sgn * ns[i][0] * hw[i] * a, cl[i][1] + sgn * ns[i][1] * hw[i] * a);
      hatchP.lineTo(cl[i][0] + sgn * ns[i][0] * hw[i] * b, cl[i][1] + sgn * ns[i][1] * hw[i] * b);
    }
    spec.push([cl[i][0] - sgn * ns[i][0] * hw[i] * 0.42, cl[i][1] - sgn * ns[i][1] * hw[i] * 0.42]);
  }
  ctx.save();
  ctx.clip(op);
  ctx.strokeStyle = SPOT.ink;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.1;
  ctx.stroke(hatchP);
  ctx.restore();
  if (o.tintK > 0) thin(ctx, spec.slice(2, -2), 2.4, 0.8 * o.tintK, "#fff");
  // rings across the tube
  const rings = new Path2D();
  for (let s = gap * 0.5 + 4; s < total - 4; s += gap) {
    let i = 1;
    while (i < n - 1 && S[i] < s) i++;
    const p = cl[i], nn = ns[i], h = hw[i] - 0.6;
    const tx = nn[1], ty = -nn[0]; // tangent (left-hand of the normal)
    const dir = Math.sign((cl[n - 1][0] - cl[0][0]) * tx + (cl[n - 1][1] - cl[0][1]) * ty) || 1;
    const bow = 2.6 * dir;
    rings.moveTo(p[0] + nn[0] * h, p[1] + nn[1] * h);
    rings.quadraticCurveTo(p[0] + tx * bow * 2, p[1] + ty * bow * 2, p[0] - nn[0] * h, p[1] - nn[1] * h);
  }
  ctx.strokeStyle = SPOT.ink;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1.3;
  ctx.stroke(rings);
  ctx.globalAlpha = 1;
  line(ctx, c, left, o.seed, { w: o.lw, taper: false, vary: 0.22 });
  line(ctx, c, right, o.seed + 1, { w: o.lw, taper: false, vary: 0.22 });
  ctx.restore();
}

/** A rounded-tip tube outline along a short centreline (fingers, thumbs). */
function digit(cl: Poly, r0: number, r1: number): Poly {
  const ns = normals(cl, false);
  const n = cl.length;
  const rr = (i: number) => r0 + (r1 - r0) * (i / (n - 1));
  const left: Poly = cl.map((p, i) => [p[0] + ns[i][0] * rr(i), p[1] + ns[i][1] * rr(i)]);
  const right: Poly = cl.map((p, i) => [p[0] - ns[i][0] * rr(i), p[1] - ns[i][1] * rr(i)]);
  const end = cl[n - 1], nn = ns[n - 1];
  const a0 = Math.atan2(nn[1], nn[0]);
  const tip: Poly = [];
  // half circle from +n to −n through the forward tangent
  const fwd = Math.atan2(end[1] - cl[n - 2][1], end[0] - cl[n - 2][0]);
  const sweep = Math.sign(Math.sin(fwd - a0)) || 1;
  for (let k = 1; k < 8; k++) {
    const a = a0 + sweep * (Math.PI * k) / 8;
    tip.push([end[0] + Math.cos(a) * r1, end[1] + Math.sin(a) * r1]);
  }
  return [...left, ...tip, ...right.slice().reverse()];
}
const chain = (a: P, angs: number[], lens: number[]): Poly => {
  const pts: Poly = [a];
  angs.forEach((ang, i) => {
    const q = pts[pts.length - 1];
    pts.push([q[0] + Math.cos(ang) * lens[i], q[1] + Math.sin(ang) * lens[i]]);
  });
  return pts;
};

/** One finger or thumb: tube with a rounded tip, a knuckle crease and a tinted fingertip pad. */
function drawDigit(ctx: Ctx, c: Clock, cl: Poly, r0: number, r1: number, pt: Paint, seed: number, fill: string) {
  const smoothCl = cl.length === 3 ? bendLine(cl[0], cl[1], cl[2], 4, 1.5) : resample(cl, 1.5, false);
  const out = digit(smoothCl, r0, r1);
  const p = path(out);
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fill(p);
  // fingertip pad
  const end = smoothCl[smoothCl.length - 1], pre = smoothCl[Math.max(0, smoothCl.length - 4)];
  const u = unit(sub(end, pre));
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = pt.k > 0 ? mixHex("#ffffff", pt.col, 0.25 + 0.55 * pt.k) : SPOT.grey;
  ctx.beginPath();
  ctx.arc(end[0] + u[0] * 2.6, end[1] + u[1] * 2.6, r1 * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (cl.length === 3) {
    const j = cl[1], nn = unit([-(cl[2][1] - cl[0][1]), cl[2][0] - cl[0][0]]);
    thin(ctx, [[j[0] + nn[0] * (r0 - 1), j[1] + nn[1] * (r0 - 1)], [j[0] - nn[0] * (r0 - 1), j[1] - nn[1] * (r0 - 1)]], 1.1, 0.8);
  }
  line(ctx, c, out, seed, { w: 2, closed: true, vary: 0.16, step: 1.4 });
  ctx.restore();
}

/** A curled finger seen across the fist: a short sausage with a bigger knuckle end and the fingertip tucked in. */
function drawCurl(ctx: Ctx, c: Clock, y: number, x0: number, x1: number, r: number, pt: Paint, seed: number, fill: string) {
  // a bean: the tucked fingertip end (x0) slimmer, the knuckle end (x1) round and full
  const shape: Poly = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI;
    shape.push([x0 + r * 0.85 + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85]);
  }
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    shape.push([x1 - r * 1.05 + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05]);
  }
  const p = path(shape);
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = pt.k > 0 ? mixHex("#ffffff", pt.col, 0.25 + 0.55 * pt.k) : SPOT.grey;
  ctx.beginPath();
  ctx.arc(x0 + r * 0.25, y, r * 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  thin(ctx, [[x0 + r * 1.9, y - r * 0.85], [x0 + r * 2.15, y], [x0 + r * 1.9, y + r * 0.85]], 1.1, 0.8);
  thin(ctx, [[x1 - r * 1.2, y - r * 0.7], [x1 - r * 1.05, y + r * 0.7]], 1, 0.5);
  line(ctx, c, shape, seed, { w: 2, closed: true, vary: 0.16, step: 1.4 });
  ctx.restore();
}

/** Tools in their own frame: origin = the grip, +x towards the working tip. */
function drawTool(ctx: Ctx, c: Clock, kind: ToolKind, seed: number, glint: number, pt: Paint) {
  const handleTint = pt.k > 0 ? mixHex("#ffffff", pt.lite, pt.k) : "#ffffff";
  if (kind === "scalpel") {
    const handle = roundPoly([[-34, -4.2], [22, -3.6], [30, -2.8], [30, 2.8], [22, 3.6], [-34, 4.2]], 3.5, 3);
    ctx.fillStyle = handleTint;
    ctx.fill(path(handle));
    const kn = new Path2D();
    for (let x = -26; x < -2; x += 3.2) {
      kn.moveTo(x, -3.6);
      kn.lineTo(x + 2.4, 3.6);
    }
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = SPOT.ink;
    ctx.lineWidth = 0.9;
    ctx.stroke(kn);
    ctx.restore();
    thin(ctx, [[22, -3.4], [22, 3.4]], 1.1, 0.8);
    line(ctx, c, handle, seed, { w: 2.3, closed: true, vary: 0.15, step: 1.6 });
    const blade: Poly = [[29, -3.2], [52, -3.4], [64, -4.6], [59, -0.2], [50, 4], [40, 5.4], [32, 4.6], [29, 3]];
    ctx.fillStyle = "#EEF2FA";
    ctx.fill(path(blade));
    thin(ctx, [[33, 2.2], [46, 1.2], [60, -2.6]], 1, 0.55);
    line(ctx, c, blade, seed + 1, { w: 2.1, closed: true, vary: 0.15, step: 1.6 });
    if (glint > 0) {
      ctx.save();
      ctx.globalAlpha *= glint;
      starGlint(ctx, 63, -4.5, 16 * glint, pt.k > 0 ? pt.col : SPOT.ink);
      ctx.restore();
    }
  } else if (kind === "probe") {
    // pen body with grip rings, a cone nose and three fine needles with glowing tips
    const body = roundPoly([[-30, -5.5], [22, -5.5], [26, -4], [26, 4], [22, 5.5], [-30, 5.5]], 5, 4);
    ctx.fillStyle = handleTint;
    ctx.fill(path(body));
    for (let x = -14; x <= -2; x += 4) thin(ctx, [[x, -5.2], [x + 1, 5.2]], 1.1, 0.7);
    line(ctx, c, body, seed, { w: 2.3, closed: true, vary: 0.15, step: 1.6 });
    const nose: Poly = [[26, -4], [36, -1.8], [36, 1.8], [26, 4]];
    ctx.fillStyle = "#EEF2FA";
    ctx.fill(path(nose));
    line(ctx, c, nose, seed + 1, { w: 1.9, closed: true, vary: 0.12, step: 1.6 });
    for (let i = -1; i <= 1; i++) {
      const a = i * 0.11;
      const e: P = [36 + Math.cos(a) * 36, Math.sin(a) * 36];
      thin(ctx, [[36, i * 1.2], e], 1.5, 0.95);
      ctx.fillStyle = pt.k > 0 ? pt.col : SPOT.ink;
      ctx.beginPath();
      ctx.arc(e[0], e[1], 2.4, 0, Math.PI * 2);
      ctx.fill();
      if (glint > 0 && pt.k > 0) {
        ctx.save();
        ctx.globalAlpha = 0.25 * glint;
        ctx.beginPath();
        ctx.arc(e[0], e[1], 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  } else {
    // combination wrench: box ring at the butt, open jaw at the tip
    const shaft = roundPoly([[-36, -4.5], [30, -4.5], [30, 4.5], [-36, 4.5]], 2, 2);
    const jawO: Poly = [];
    for (let i = 0; i <= 20; i++) {
      const a = 0.62 + (i / 20) * (Math.PI * 2 - 1.24);
      jawO.push([41 + Math.cos(a) * 13, Math.sin(a) * 13]);
    }
    const jaw: Poly = [...jawO, [47, -5], [36, -5], [36, 5], [47, 5]];
    const ring = ellipse(-42, 0, 10.5, 10.5, 22);
    ctx.fillStyle = "#F3F4F6";
    for (const sh of [shaft, ring]) ctx.fill(path(sh));
    ctx.fill(path(jaw), "evenodd");
    line(ctx, c, ring, seed + 2, { w: 2.2, closed: true, vary: 0.15, step: 1.6 });
    const hex: Poly = Array.from({ length: 6 }, (_, i) => [-42 + Math.cos((i * Math.PI) / 3) * 5.2, Math.sin((i * Math.PI) / 3) * 5.2] as P);
    ctx.fillStyle = "#fff";
    ctx.fill(path(hex));
    thin(ctx, hex, 1.2, 0.9, SPOT.ink, true);
    line(ctx, c, shaft, seed, { w: 2.2, closed: true, vary: 0.15, step: 1.6 });
    thin(ctx, [[-26, 0], [24, 0]], 1, 0.4);
    line(ctx, c, jaw, seed + 1, { w: 2.2, closed: true, vary: 0.15, step: 1.6 });
    if (glint > 0) {
      ctx.save();
      ctx.globalAlpha *= glint * 0.8;
      starGlint(ctx, 47, -10, 10 * glint, pt.k > 0 ? pt.col : SPOT.ink);
      ctx.restore();
    }
  }
}

/**
 * A hand in its own frame: origin at the wrist, +x along the forearm, the thumb on the +y side. Poses: open
 * (fingers out, slight curl), fist, point (index out), grip (fist around the tool: palm → tool → fingers → thumb).
 */
function drawHand(ctx: Ctx, c: Clock, pose: HandPose, pt: Paint, seed: number, fill: string, tool: { kind: ToolKind; ang: number; glint: number } | null) {
  const palm = roundPoly([[-1, -10.5], [22, -14.2], [26, -11.5], [26, 11.5], [22, 14.2], [-1, 10.5]], 6, 4);
  const extended = (j: number) => pose === "open" || (pose === "point" && j === 2);
  // extended fingers go under the palm
  const F: { y: number; ang: number[]; len: number[] }[] = [
    { y: -9, ang: [-0.2, -0.04], len: [9.5, 8] },
    { y: 0, ang: [-0.02, 0.1], len: [12, 10] },
    { y: 9, ang: [0.13, 0.22], len: [11, 9.5] },
  ];
  if (pose === "point") F[2] = { y: 9, ang: [0.05, 0], len: [12.5, 10.5] };
  F.forEach((f, j) => {
    if (extended(j)) drawDigit(ctx, c, chain([22, f.y], f.ang, f.len), 4.8, 4.2, pt, seed + 10 + j, fill);
  });
  // palm
  const pp = path(palm);
  ctx.fillStyle = fill;
  ctx.fill(pp);
  if (pt.k > 0) {
    ctx.save();
    ctx.clip(pp);
    ctx.globalAlpha = 0.5 * pt.k;
    ctx.fillStyle = pt.lite;
    ctx.translate(1.5, 1.5);
    ctx.fill(pp);
    ctx.restore();
  }
  shadeInk(ctx, palm, pt.L, { d1: 8, d2: 3, gap: 3.2, w: 0.8, alpha: 0.4 });
  thin(ctx, ellipse(9, 0, 3.4, 3.4, 14), 1, 0.5, SPOT.ink, true); // palm sensor pad
  line(ctx, c, palm, seed, { w: 2.3, closed: true, vary: 0.16, step: 1.6 });
  // the tool lies on the palm, under the fingers
  if (tool && pose === "grip") {
    ctx.save();
    ctx.translate(RIG.grip[0], RIG.grip[1]);
    ctx.rotate(tool.ang);
    drawTool(ctx, c, tool.kind, seed + 40, tool.glint, pt);
    ctx.restore();
  }
  // curled fingers over the palm (and over the tool)
  if (pose !== "open") {
    const xs: [number, number][] = pose === "grip" ? [[11, 29], [12, 31], [12.5, 31.5]] : [[10, 28], [11, 29.5], [11.5, 30]];
    [0, 1, 2].forEach((j) => {
      if (extended(j)) return;
      drawCurl(ctx, c, F[j].y, xs[j][0], xs[j][1], j === 0 ? 4.4 : 4.9, pt, seed + 20 + j, fill);
    });
  } else {
    // the heel of the thumb (a soft crease)
    thin(ctx, [[3, 5], [9, 1.5], [15, 2.5]], 1, 0.5);
  }
  // thumb
  const thumb = pose === "open" ? chain([5, 9.5], [0.9, 0.4], [9, 9]) : pose === "grip" ? chain([4, 9.5], [0.25, -0.55], [10, 12]) : chain([4, 9.5], [0.15, -0.6], [10, 11]);
  drawDigit(ctx, c, thumb, 4.4, 3.9, pt, seed + 30, fill);
}

function boot(ctx: Ctx, c: Clock, a: P, tilt: number, pt: Paint, seed: number, near: boolean) {
  ctx.save();
  ctx.translate(a[0], a[1]);
  ctx.rotate(tilt);
  const upper = roundPoly([[-6, -6], [12, -6], [17, 12], [-31, 12], [-31, 5], [-20, -1]], 6, 4);
  const up = path(upper);
  ctx.fillStyle = near ? "#fff" : "#F4F3EF";
  ctx.fill(up);
  if (pt.k > 0) spot(ctx, c, upper, pt.col, seed + 1, { alpha: pt.k, off: [2, 2] });
  shadeInk(ctx, upper, pt.L, { d1: 8, d2: 3, gap: 4, w: 1, alpha: 0.5 });
  thin(ctx, [[-17, 0], [-20, 6], [-19, 12]], 1.2, 0.75); // toe cap seam
  screw(ctx, 6, 3, 2.4, 0.6);
  line(ctx, c, upper, seed, { w: 3, closed: true, vary: 0.2, step: 2 });
  const sole = roundRect(-33, 11, 52, 8, 3, 3);
  ctx.fillStyle = SPOT.ink;
  ctx.fill(path(sole));
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = -27; x < 16; x += 7) {
    ctx.moveTo(x, 17.5);
    ctx.lineTo(x + 2.5, 14.5);
  }
  ctx.stroke();
  // ankle cuff
  const cuff = roundRect(-12, -10, 24, 8, 3, 3);
  ctx.fillStyle = "#fff";
  ctx.fill(path(cuff));
  line(ctx, c, cuff, seed + 2, { w: 2.2, closed: true, vary: 0.15, step: 2 });
  ctx.restore();
}

function eyesV2(ctx: Ctx, c: Clock, kind: Eyes, ex: number, ey: number, gap: number, h: number, seed: number, pt: Paint) {
  for (const sx of [-1, 1]) {
    const x = ex + sx * gap;
    ctx.save();
    if (kind === "open" || kind === "focus") {
      const ww = h * 0.42, hh = kind === "focus" ? h * 0.55 : h;
      const pill = roundRect(x - ww / 2, ey - hh / 2, ww, hh, ww / 2, 6);
      ctx.fillStyle = SPOT.ink;
      ctx.fill(path(pill));
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x - ww * 0.12, ey - hh * 0.22, ww * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + ww * 0.14, ey + hh * 0.18, ww * 0.07, 0, Math.PI * 2);
      ctx.fill();
      if (pt.k > 0) {
        ctx.strokeStyle = pt.lite;
        ctx.globalAlpha = pt.k;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, ey + hh * 0.08, ww * 0.3, 0.35, Math.PI - 0.35);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (kind === "focus") line(ctx, c, [[x - ww, ey - hh * 0.95 + sx * 3], [x + ww, ey - hh * 0.95 - sx * 5]], seed + sx, { w: 4 });
    } else if (kind === "wide") {
      const rx = h * 0.34, ry = h * 0.5;
      const e = ellipse(x, ey, rx, ry, 24);
      ctx.fillStyle = "#fff";
      ctx.fill(path(e));
      line(ctx, c, e, seed + sx, { w: 3.6, closed: true });
      ctx.fillStyle = SPOT.ink;
      ctx.beginPath();
      ctx.arc(x, ey + 2, rx * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x - rx * 0.18, ey - rx * 0.12, rx * 0.17, 0, Math.PI * 2);
      ctx.fill();
      line(ctx, c, [[x - rx, ey - ry - 9 - sx * 1], [x, ey - ry - 14], [x + rx, ey - ry - 9 + sx * 1]], seed + sx + 4, { w: 3.4 });
    } else if (kind === "blink") {
      const ww = h * 0.46, hh = h * 0.16;
      ctx.fillStyle = SPOT.ink;
      ctx.fill(path(roundRect(x - ww / 2, ey - hh / 2 + 4, ww, hh, hh / 2, 4)));
    } else if (kind === "spiral") {
      const pts: Poly = [];
      const spin = c.t * 9 * sx;
      for (let i = 0; i < 40; i++) {
        const a = i * 0.42 + spin;
        const r = (i / 40) * h * 0.5;
        pts.push([x + Math.cos(a) * r, ey + Math.sin(a) * r]);
      }
      line(ctx, c, pts, seed + sx * 7, { w: 3.2, taper: false });
    } else if (kind === "happy") {
      line(ctx, c, [[x - h * 0.28, ey + 4], [x, ey - h * 0.25], [x + h * 0.28, ey + 4]], seed + sx, { w: 5, taper: false });
    } else {
      line(ctx, c, [[x - h * 0.28, ey], [x + h * 0.28, ey]], seed + sx, { w: 4.5, taper: false });
    }
    ctx.restore();
  }
}

function headFrame(kind: "astra" | "qwen", hx: number, hy: number, W: number, H: number, inset = 0): Poly {
  if (kind === "astra") {
    const f: Poly = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const sq = Math.pow(Math.abs(Math.cos(a)), 0.5) * Math.sign(Math.cos(a));
      const sq2 = Math.pow(Math.abs(Math.sin(a)), 0.5) * Math.sign(Math.sin(a));
      const lobe = 1 + (inset ? 0 : 0.035 * Math.cos(a * 6));
      f.push([hx + (sq * (W / 2 - inset)) * lobe, hy + (sq2 * (H / 2 - inset)) * lobe]);
    }
    return f;
  }
  const k = 30 - inset * 0.4, w2 = W / 2 - inset, h2 = H / 2 - inset;
  return roundPoly([[hx - w2 + k, hy - h2], [hx + w2 - k, hy - h2], [hx + w2, hy - h2 + k], [hx + w2, hy + h2 - k], [hx + w2 - k, hy + h2], [hx - w2 + k, hy + h2], [hx - w2, hy + h2 - k], [hx - w2, hy - h2 + k]], 5, 3);
}

function headV2(ctx: Ctx, c: Clock, p: RobotPose, pt: Paint) {
  const sd = p.seed + 100;
  const [hx, hy] = RIG.head;
  const W = RIG.W, H = RIG.H;
  const col = pt.col;
  // antenna: collar, rod (sways from the collar), ball with an LED
  const sway = p.antenna ?? 0;
  const base: P = [hx + 6, hy - H / 2 - 4];
  ctx.save();
  ctx.translate(base[0], base[1]);
  ctx.rotate(sway);
  const rodTop: P = [0, -46];
  ctx.lineCap = "round";
  ctx.strokeStyle = SPOT.ink;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(rodTop[0], rodTop[1]);
  ctx.stroke();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  for (const y of [-20, -25]) thin(ctx, [[-5, y + 2], [5, y - 1]], 1.4, 0.9);
  const ball = ellipse(0, -56, 13, 13, 22);
  ctx.fillStyle = "#fff";
  ctx.fill(path(ball));
  if (pt.k > 0) spot(ctx, c, ball, pt.lite, sd + 1, { alpha: pt.k, off: [2, 2] });
  const ledOn = p.led ?? (c.t * 0.7 + p.seed * 0.13) % 1 < 0.8;
  if (ledOn && pt.k > 0) {
    ctx.save();
    ctx.globalAlpha = 0.28 * pt.k;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, -57, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = ledOn && pt.k > 0 ? col : "#fff";
  ctx.beginPath();
  ctx.arc(-1, -57.5, 5.2, 0, Math.PI * 2);
  ctx.fill();
  thin(ctx, ellipse(-1, -57.5, 5.2, 5.2, 12), 1.2, 0.9, SPOT.ink, true);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(-3, -59.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  line(ctx, c, ball, sd + 2, { w: 3.2, closed: true });
  ctx.restore();
  const collar = roundRect(base[0] - 13, base[1] - 6, 26, 10, 4, 3);
  ctx.fillStyle = "#fff";
  ctx.fill(path(collar));
  line(ctx, c, collar, sd + 3, { w: 2.6, closed: true, vary: 0.15 });
  // ear discs: a short cylinder each side, cap, inner ring, bolt
  for (const sx of [-1, 1]) {
    const ex = hx + sx * (W / 2 + 4);
    const body = roundRect(ex - 9, hy - 29, 18, 58, 7, 4);
    ctx.fillStyle = "#fff";
    ctx.fill(path(body));
    if (pt.k > 0) spot(ctx, c, body, col, sd + 4 + sx, { alpha: pt.k, off: [2, 2] });
    line(ctx, c, body, sd + 5 + sx, { w: 3, closed: true, vary: 0.18 });
    const cap = ellipse(ex + sx * 6, hy, 6.5, 24, 20);
    ctx.fillStyle = pt.k > 0 ? mixHex("#ffffff", pt.lite, pt.k) : "#fff";
    ctx.fill(path(cap));
    if (sx > 0) shadeInk(ctx, cap, pt.L, { d1: 5, d2: 2, gap: 3.4, w: 1, alpha: 0.6 });
    thin(ctx, ellipse(ex + sx * 6, hy, 3, 13, 14), 1.1, 0.8, SPOT.ink, true);
    screw(ctx, ex + sx * 6, hy, 2.2, 0.8, false);
    line(ctx, c, cap, sd + 7 + sx, { w: 2.4, closed: true, vary: 0.15 });
  }
  // head frame
  const frame = headFrame(p.kind, hx, hy, W, H);
  ctx.fillStyle = "#fff";
  ctx.fill(path(frame));
  if (pt.k > 0) spot(ctx, c, frame, col, sd + 8, { alpha: pt.k, off: [6, 5] });
  const screen = roundRect(hx - W / 2 + 22, hy - H / 2 + 28, W - 44, H - 48, 22, 6);
  shadeInk(ctx, frame, pt.L, { d1: 30, d2: 11, gap: 5, w: 1.3, alpha: 0.5, exclude: screen });
  // panel seam (bezel) and screws
  const bezel = headFrame(p.kind, hx, hy, W, H, 9);
  thin(ctx, bezel, 1.4, 0.6, SPOT.ink, true);
  const scr: P[] = p.kind === "astra" ? [[-58, -44], [58, -44], [-58, 46], [58, 46]] : [[-54, -50], [54, -50], [-54, 50], [54, 50]];
  scr.forEach(([dx, dy], i) => screw(ctx, hx + dx, hy + dy, 3.2, 0.5 + i * 0.9));
  // specular streak on the head (white over the painted shell)
  if (pt.k > 0) {
    const st: Poly = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 1.08 + (i / 10) * 0.42;
      st.push([hx + Math.cos(a) * (W / 2 - 13), hy + Math.sin(a) * (H / 2 - 13) * 1.05]);
    }
    thin(ctx, st, 5.5, 0.85 * pt.k, "#fff");
    ctx.save();
    ctx.globalAlpha = 0.85 * pt.k;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(hx - W / 2 + 26, hy + 10, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  line(ctx, c, frame, sd + 9, { w: 5.2, closed: true });
  // screen: glow tint, recess shadow, glare
  const sp = path(screen);
  ctx.fillStyle = "#fff";
  ctx.fill(sp);
  ctx.save();
  ctx.clip(sp);
  if (pt.k > 0) {
    const g = ctx.createRadialGradient(hx, hy + 14, 6, hx, hy + 14, W * 0.5);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * pt.k})`);
    g.addColorStop(1, mixHex("#ffffff", pt.lite, 0.85 * pt.k));
    ctx.fillStyle = g;
    ctx.fill(sp);
  }
  const recess = new Path2D();
  recess.rect(hx - W / 2, hy - H / 2, W, H);
  recess.addPath(path(screen.map(([x, y]) => [x + 3, y + 6] as P)));
  ctx.fillStyle = "rgba(18,18,18,0.10)";
  ctx.fill(recess, "evenodd");
  thin(ctx, [[hx - W / 2 + 34, hy - H / 2 + 54], [hx - W / 2 + 54, hy - H / 2 + 34]], 3, 0.9, "#fff");
  thin(ctx, [[hx - W / 2 + 38, hy - H / 2 + 62], [hx - W / 2 + 62, hy - H / 2 + 38]], 1.5, 0.9, "#fff");
  ctx.restore();
  line(ctx, c, screen, sd + 10, { w: 3.4, closed: true });
  // brand trait on the brow
  unflip(ctx, p.flip, hx, hy - H / 2 + 14, () => {
    if (p.kind === "astra") openaiMark(ctx, hx, hy - H / 2 + 14, 11, pt.k > 0.5 ? "#fff" : SPOT.ink);
    else qwenMark(ctx, hx, hy - H / 2 + 14, 12, pt.k > 0.5 ? "#fff" : SPOT.ink, pt.k > 0.5 ? col : "#fff");
  });
  eyesV2(ctx, c, p.eyes, hx + (p.lookX ?? 0) * 10, hy + 14, 30, 44, sd + 20, pt);
  // qwen maintenance hatch on the top of the head
  if (p.kind === "qwen" && p.lid) {
    ctx.save();
    ctx.translate(hx - 40, hy - H / 2);
    ctx.rotate(-1.1 * p.lid);
    const lid = roundRect(0, -10, 80, 12, 4, 3);
    ctx.fillStyle = "#fff";
    ctx.fill(path(lid));
    if (pt.k > 0) spot(ctx, c, lid, col, sd + 30, { alpha: pt.k, off: [2, 2] });
    screw(ctx, 8, -4, 2.2, 0.3);
    line(ctx, c, lid, sd + 31, { w: 3, closed: true });
    ctx.restore();
    // the open slot glows
    if (pt.k > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5 * pt.k * p.lid;
      ctx.fillStyle = col;
      ctx.fill(path(roundRect(hx - 38, hy - H / 2 + 2, 76, 7, 3, 3)));
      ctx.restore();
    }
    thin(ctx, roundRect(hx - 40, hy - H / 2 + 1, 80, 9, 3, 3), 1.4, 0.8, SPOT.ink, true);
  }
}

/** A robot in side view (body in profile, head turned to camera like the brand robot), Spot Ink look, v2 detail. */
export function robot(ctx: Ctx, c: Clock, p: RobotPose) {
  const b = build(p);
  const col = p.kind === "astra" ? SPOT.astra : SPOT.qwen;
  const lite = p.kind === "astra" ? SPOT.astraLight : SPOT.qwenLight;
  const k = clamp01(p.paint);
  const pt: Paint = { col, lite, k, L: b.L };
  const inFrame = (ang: number): Paint => ({ ...pt, L: [b.L[0] * Math.cos(ang) + b.L[1] * Math.sin(ang), -b.L[0] * Math.sin(ang) + b.L[1] * Math.cos(ang)] });
  const la = p.light ?? -2.2;
  const headPt: Paint = p.headUpright && p.rot ? { ...pt, L: [Math.cos(la) * (p.flip ? -1 : 1), Math.sin(la)] } : inFrame(p.headTilt ?? 0);
  const sd = p.seed;
  const nearFill = "#ffffff", farFill = "#F2F1ED";
  const tubeTint = 0.55 * k;
  // ground shadow
  if (p.shadow ?? !p.rot) {
    withM(ctx, b.base, () => {
      const sh = ellipse(-4, RIG.ground + 2, 66, 9, 30);
      ctx.save();
      ctx.fillStyle = "rgba(18,18,18,0.07)";
      ctx.fill(path(sh));
      ctx.clip(path(sh));
      hatchBox(ctx, bboxP(sh), -0.35, 4.2, 1.2, 0.55);
      ctx.restore();
    });
  }
  // back leg (behind everything)
  withM(ctx, b.base, () => {
    sleeve(ctx, c, bendLine(b.legB[0], b.legB[1], b.legB[2], 22), 25, 21, pt, { seed: sd + 300, fill: farFill, tintK: tubeTint * 0.8, lw: 3.4 });
    boot(ctx, c, b.legB[2], (Math.atan2(b.legB[2][1] - b.legB[1][1], b.legB[2][0] - b.legB[1][0]) - Math.PI / 2) * 0.35, pt, sd + 40, false);
  });
  // back arm
  withM(ctx, b.upper, () => {
    sleeve(ctx, c, bendLine(b.armB[0], b.armB[1], b.armB[2], 20), 21, 17, pt, { seed: sd + 310, fill: farFill, tintK: tubeTint * 0.8, lw: 3.2 });
    withM(ctx, handM(b.armB, b.angB), () => {
      drawHand(ctx, c, b.poseB, inFrame(b.angB), sd + 50, farFill, p.holdB ? { kind: p.holdB, ang: b.toolB, glint: 0 } : null);
      cuff(ctx, c, 10.5, pt, sd + 55);
    });
  });
  // pelvis, neck, torso
  withM(ctx, b.base, () => {
    const pelvis = roundRect(-33, -44, 66, 32, 12, 4);
    ctx.fillStyle = nearFill;
    ctx.fill(path(pelvis));
    if (k > 0) spot(ctx, c, pelvis, lite, sd + 6, { alpha: k, off: [4, 3] });
    shadeInk(ctx, pelvis, b.L, { d1: 14, d2: 5, gap: 4.5, alpha: 0.5 });
    thin(ctx, [[-30, -30], [30, -30]], 1.3, 0.55);
    screw(ctx, -20, -21, 2.6, 0.4);
    screw(ctx, 20, -21, 2.6, 1.4);
    line(ctx, c, pelvis, sd + 7, { w: 3.6, closed: true });
  });
  withM(ctx, b.upper, () => {
    // ribbed neck
    const neck = roundRect(-17, RIG.neckTop - 6, 34, 40, 6, 3);
    ctx.fillStyle = nearFill;
    ctx.fill(path(neck));
    shadeInk(ctx, neck, b.L, { d1: 12, d2: 5, gap: 3.6, w: 1, alpha: 0.55 });
    const ribs = new Path2D();
    for (let y = RIG.neckTop + 2; y < RIG.neckTop + 30; y += 6.5) {
      ribs.moveTo(-17, y);
      ribs.quadraticCurveTo(0, y + 4, 17, y);
    }
    ctx.strokeStyle = SPOT.ink;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.85;
    ctx.stroke(ribs);
    ctx.globalAlpha = 1;
    line(ctx, c, neck, sd + 8, { w: 3, closed: true, vary: 0.15 });
    // torso: tapered shell
    const torso = roundPoly([[-47, -152], [47, -152], [39, -40], [-39, -40]], 24, 6);
    ctx.fillStyle = nearFill;
    ctx.fill(path(torso));
    if (k > 0) spot(ctx, c, torso, lite, sd + 1, { alpha: k, off: [5, 4] });
    const plate = roundRect(-35, -144, 61, 84, 14, 5);
    shadeInk(ctx, torso, b.L, { d1: 26, d2: 10, gap: 5, alpha: 0.5 });
    // chest plate, rivets, belly flex band, back vents
    if (k > 0) {
      ctx.save();
      ctx.globalAlpha = 0.6 * k;
      ctx.fillStyle = "#fff";
      ctx.fill(path(plate));
      ctx.restore();
    }
    thin(ctx, plate, 1.6, 0.8, SPOT.ink, true);
    [[-29, -138], [20, -138], [-29, -66], [20, -66]].forEach(([x, y], i) => screw(ctx, x, y, 2.6, 0.3 + i, false));
    for (const y of [-55, -50, -45]) thin(ctx, [[-37, y], [37, y + 0.5]], 1.3, 0.7);
    for (const y of [-138, -130, -122]) thin(ctx, roundRect(29, y, 11, 3.6, 1.8, 2), 1.2, 0.8, SPOT.ink, true);
    // brand disc
    const disc = ellipse(-6, -88, 19, 19, 32);
    ctx.fillStyle = "#fff";
    ctx.fill(path(disc));
    if (k > 0) spot(ctx, c, disc, col, sd + 3, { alpha: k, off: [3, 3] });
    thin(ctx, ellipse(-6, -88, 15, 15, 28), 1.2, 0.7, k > 0.5 ? "#fff" : SPOT.ink, true);
    line(ctx, c, disc, sd + 4, { w: 3.2, closed: true });
    unflip(ctx, p.flip, -6, -88, () => {
      if (p.kind === "astra") openaiMark(ctx, -6, -88, 11.5, k > 0.5 ? "#fff" : SPOT.ink);
      else qwenMark(ctx, -6, -88, 11.5, k > 0.5 ? "#fff" : SPOT.ink, k > 0.5 ? col : "#fff");
    });
    line(ctx, c, torso, sd + 2, { w: 4.6, closed: true });
  });
  // front leg
  withM(ctx, b.base, () => {
    sleeve(ctx, c, bendLine(b.legF[0], b.legF[1], b.legF[2], 22), 26, 22, pt, { seed: sd + 320, fill: nearFill, tintK: tubeTint, lw: 3.6 });
    boot(ctx, c, b.legF[2], (Math.atan2(b.legF[2][1] - b.legF[1][1], b.legF[2][0] - b.legF[1][0]) - Math.PI / 2) * 0.35, pt, sd + 41, true);
    socket(ctx, c, b.legF[0], 13, pt, sd + 45);
  });
  // head
  withM(ctx, b.head, () => headV2(ctx, c, p, headPt));
  // front arm last (in front of the torso)
  withM(ctx, b.upper, () => {
    sleeve(ctx, c, bendLine(b.armF[0], b.armF[1], b.armF[2], 20), 22, 18, pt, { seed: sd + 330, fill: nearFill, tintK: tubeTint, lw: 3.4 });
    socket(ctx, c, b.armF[0], 15.5, pt, sd + 46);
    withM(ctx, handM(b.armF, b.angF), () => {
      drawHand(ctx, c, b.poseF, inFrame(b.angF), sd + 60, nearFill, p.hold ? { kind: p.hold, ang: b.toolF, glint: p.glint ?? 1 } : null);
      cuff(ctx, c, 11, pt, sd + 65);
    });
  });
}

/** Shoulder/hip socket cap: disc, inner ring, bolt. */
function socket(ctx: Ctx, c: Clock, at: P, r: number, pt: Paint, seed: number) {
  const d = ellipse(at[0], at[1], r, r, 24);
  ctx.fillStyle = "#fff";
  ctx.fill(path(d));
  if (pt.k > 0) spot(ctx, c, d, pt.col, seed, { alpha: pt.k, off: [2, 2] });
  shadeInk(ctx, d, pt.L, { d1: r * 0.7, d2: r * 0.28, gap: 3.6, w: 1, alpha: 0.5 });
  thin(ctx, ellipse(at[0], at[1], r * 0.62, r * 0.62, 18), 1.2, 0.8, pt.k > 0.5 ? "#fff" : SPOT.ink, true);
  screw(ctx, at[0], at[1], r * 0.24, 0.7);
  line(ctx, c, d, seed + 1, { w: 3, closed: true, vary: 0.15, step: 2.2 });
}
/** Wrist cuff in the hand frame (x = 0 is the wrist). */
function cuff(ctx: Ctx, c: Clock, hw: number, pt: Paint, seed: number) {
  const band = roundRect(-7, -hw - 1.5, 9, hw * 2 + 3, 3, 3);
  ctx.fillStyle = pt.k > 0 ? mixHex("#ffffff", pt.lite, pt.k) : "#fff";
  ctx.fill(path(band));
  thin(ctx, [[-2.5, -hw], [-2.5, hw]], 1.1, 0.7);
  line(ctx, c, band, seed, { w: 2.2, closed: true, vary: 0.15, step: 1.6 });
}


export function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",")})`;
}

// ---------------------------------------------------------------- energy entities (the hologram homage)

/** Wire sphere of energy (the "editor"): ink rings that turn, a painted halo, sparks. */
export function energySphere(ctx: Ctx, c: Clock, cx: number, cy: number, r: number, color: string, k: number, seed: number) {
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, k * 1.5);
  const halo = ellipse(cx, cy, r * 1.04, r * 1.04, 48);
  spot(ctx, c, halo, color, seed, { alpha: 0.9, off: [8, 6], streak: "rgba(255,255,255,0.35)" });
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
  const spin = c.t * 1.4;
  for (let i = 0; i < 4; i++) {
    const tilt = (i / 4) * Math.PI;
    const ring = ellipse(cx, cy, r, r * Math.abs(Math.cos(spin + tilt)) + 2, 40, tilt * 0.6);
    line(ctx, c, partial(ring, k, true), seed + i, { w: 2.6, closed: false, taper: false });
  }
  line(ctx, c, partial(ellipse(cx, cy, r, r, 48), k, true), seed + 9, { w: 4.5, closed: false, taper: false });
  const rr = new Rand(seed + Math.floor(c.frame / 2));
  for (let i = 0; i < 14; i++) {
    const a = rr.next() * Math.PI * 2;
    const d = r * (1.1 + rr.next() * 0.5);
    starGlint(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 4 + rr.next() * 7, color);
  }
  ctx.restore();
}

export interface Net {
  nodes: P[];
  links: [number, number][];
}
/** A cloud-shaped network (the "patient"): nodes inside a lumpy ellipse, links to near neighbours. */
export function makeNet(cx: number, cy: number, rx: number, ry: number, n: number, seed: number): Net {
  const r = new Rand(seed);
  const nodes: P[] = [];
  while (nodes.length < n) {
    const x = (r.next() * 2 - 1), y = (r.next() * 2 - 1);
    if (x * x + y * y > 1) continue;
    nodes.push([cx + x * rx, cy + y * ry]);
  }
  const links: [number, number][] = [];
  nodes.forEach((a, i) => {
    const near = nodes.map((b, j) => [j, Math.hypot(a[0] - b[0], a[1] - b[1])] as [number, number]).filter(([j]) => j !== i).sort((u, v) => u[1] - v[1]).slice(0, 3);
    for (const [j] of near) if (j > i) links.push([i, j]);
  });
  return { nodes, links };
}

export function drawNet(ctx: Ctx, c: Clock, net: Net, o: { k: number; color: string; seed: number; hot?: Set<number>; hotColor?: string; hotK?: number; jitter?: number }) {
  const wobble = (p: P, i: number): P => [p[0] + Math.sin(c.t * 2 + i) * (o.jitter ?? 2), p[1] + Math.cos(c.t * 1.7 + i * 1.3) * (o.jitter ?? 2)];
  const shown = Math.floor(net.links.length * clamp01(o.k));
  ctx.save();
  for (let i = 0; i < shown; i++) {
    const [a, b] = net.links[i];
    const hot = o.hot?.has(a) && o.hot?.has(b);
    line(ctx, c, [wobble(net.nodes[a], a), wobble(net.nodes[b], b)], o.seed + i, { w: hot ? 4 : 1.8, color: hot && (o.hotK ?? 0) > 0 ? o.hotColor : SPOT.ink, taper: false, alpha: hot ? 1 : 0.75 });
  }
  net.nodes.forEach((p, i) => {
    if (i / net.nodes.length > clamp01(o.k * 1.2)) return;
    const q = wobble(p, i);
    const hot = o.hot?.has(i) && (o.hotK ?? 0) > 0;
    const r = hot ? 9 + 5 * (o.hotK ?? 0) : 6;
    ctx.fillStyle = hot ? o.hotColor ?? SPOT.astra : i % 3 === 0 ? o.color : "#fff";
    ctx.beginPath();
    ctx.arc(q[0], q[1], r, 0, Math.PI * 2);
    ctx.fill();
    line(ctx, c, ellipse(q[0], q[1], r, r, 12), o.seed + 500 + i, { w: 2.2, closed: true });
  });
  ctx.restore();
}

/** The "stuck in a loop" mark: a circular arrow with a dot that keeps going round, and an exit it never takes. */
export function loopMark(ctx: Ctx, c: Clock, cx: number, cy: number, r: number, o: { k: number; color: string; seed: number; broken?: number; exitLabel?: string }) {
  if (o.k <= 0) return;
  const ring = ellipse(cx, cy, r, r * 0.82, 48);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, o.k * 2);
  spot(ctx, c, ellipse(cx, cy, r + 10, r * 0.82 + 10, 40), o.color, o.seed, { alpha: 0.18, off: [4, 4] });
  const gapAt = (o.broken ?? 0) * 0.18;
  const arc = partial(ring, o.k * (1 - gapAt), true);
  line(ctx, c, arc, o.seed + 1, { w: 5, taper: false });
  // arrow head at the end of the drawn arc
  const end = arc[arc.length - 1], pre = arc[Math.max(0, arc.length - 6)];
  const a = Math.atan2(end[1] - pre[1], end[0] - pre[0]);
  line(ctx, c, [[end[0] - Math.cos(a - 0.6) * 18, end[1] - Math.sin(a - 0.6) * 18], end, [end[0] - Math.cos(a + 0.6) * 18, end[1] - Math.sin(a + 0.6) * 18]], o.seed + 2, { w: 5, taper: false });
  // exit path (dashed) to the answer, which the dot never reaches while it loops
  const ex0: P = [cx + r, cy], ex1: P = [cx + r + 120, cy - 70];
  ctx.setLineDash([10, 9]);
  ctx.strokeStyle = SPOT.greyDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ex0[0], ex0[1]);
  ctx.quadraticCurveTo(cx + r + 60, cy - 10, ex1[0], ex1[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  const flag = roundRect(ex1[0] - 4, ex1[1] - 34, 64, 40, 8, 4);
  ctx.fillStyle = "#fff";
  ctx.fill(path(flag));
  line(ctx, c, flag, o.seed + 3, { w: 3, closed: true });
  text(ctx, o.exitLabel ?? "=42", ex1[0] + 28, ex1[1] - 6, { size: 22, align: "center", weight: 900 });
  // the runner
  const lap = (c.t * 1.6) % 1;
  const q: P = [cx + Math.cos(lap * Math.PI * 2 - Math.PI / 2) * r, cy + Math.sin(lap * Math.PI * 2 - Math.PI / 2) * r * 0.82];
  ctx.fillStyle = o.color;
  ctx.beginPath();
  ctx.arc(q[0], q[1], 12, 0, Math.PI * 2);
  ctx.fill();
  line(ctx, c, ellipse(q[0], q[1], 12, 12, 14), o.seed + 4, { w: 3, closed: true });
  // speed ticks behind the runner
  for (let i = 1; i <= 3; i++) {
    const b = lap - i * 0.035;
    const qq: P = [cx + Math.cos(b * Math.PI * 2 - Math.PI / 2) * (r + 18), cy + Math.sin(b * Math.PI * 2 - Math.PI / 2) * (r * 0.82 + 18)];
    ctx.fillStyle = SPOT.ink;
    ctx.globalAlpha = 0.6 / i;
    ctx.beginPath();
    ctx.arc(qq[0], qq[1], 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw `fn` zoomed by z around (cx, cy). */
export function zoomed(ctx: Ctx, z: number, cx: number, cy: number, fn: () => void) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(z, z);
  ctx.translate(-cx, -cy);
  fn();
  ctx.restore();
}

/** Isometric-feel operating table in line art (side view). */
export function table(ctx: Ctx, c: Clock, x: number, y: number, w: number, seed: number) {
  const top: Poly = [[x - w / 2, y], [x + w / 2, y], [x + w / 2 - 14, y + 22], [x - w / 2 + 14, y + 22]];
  ctx.fillStyle = "#fff";
  ctx.fill(path(top));
  line(ctx, c, top, seed, { w: 4.5, closed: true });
  hatch(ctx, top, { alpha: 0.3, gap: 7, angle: 0.6 });
  for (const lx of [x - w * 0.32, x + w * 0.32]) {
    line(ctx, c, [[lx, y + 22], [lx, y + 120]], seed + lx, { w: 5, taper: false });
    line(ctx, c, [[lx - 28, y + 122], [lx + 28, y + 122]], seed + lx + 1, { w: 5, taper: false });
  }
  line(ctx, c, [[x - w * 0.32, y + 80], [x + w * 0.32, y + 80]], seed + 7, { w: 3, taper: false });
}

/** Surgical lamp hanging from the top edge, with a soft cone of light. */
export function lamp(ctx: Ctx, c: Clock, x: number, y: number, seed: number, on: number) {
  line(ctx, c, [[x, y - 160], [x, y - 40]], seed, { w: 4, taper: false });
  const shade: Poly = [[x - 70, y], [x - 40, y - 42], [x + 40, y - 42], [x + 70, y]];
  if (on > 0) {
    ctx.save();
    ctx.globalAlpha = 0.16 * on;
    ctx.fillStyle = "#FFE9A8";
    ctx.beginPath();
    ctx.moveTo(x - 66, y);
    ctx.lineTo(x - 210, y + 300);
    ctx.lineTo(x + 210, y + 300);
    ctx.lineTo(x + 66, y);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#fff";
  ctx.fill(path(shade));
  line(ctx, c, shade, seed + 1, { w: 4.5, closed: true });
  hatch(ctx, shade, { alpha: 0.5, gap: 6 });
}
