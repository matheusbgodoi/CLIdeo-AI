/**
 * Spot Ink motion — ease and whizz. Everything is a pure function of time (seconds), so any frame renders alone
 * (Remotion paints frames in parallel and out of order): named curves, closed-form springs, keyframe tracks with a
 * curve per key, a 2D camera rig with whip-pan smear, polygon morphs, squash & stretch and staggers.
 *
 * Numbers follow the animation-principles skill: enter = expo/quint out (300-500 ms), exit = in (200-300 ms),
 * move = in-out (300-400 ms), camera throws = whizz (800-1200 ms), stagger 40-80 ms capped at ~0.7 s per group,
 * anticipation 60-120 ms, follow-through settles 40-80 ms after the main body.
 */
import { bezier } from "./easeWizz";
import { P, Poly, resample, signedArea } from "./anime/geom";
import { Rand, noise1 } from "./anime/random";
import { Ctx } from "./anime/surface";
import type { Clock } from "./spotink";

export type Curve = (x: number) => number;
const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Map x from [a, b] to [0, 1], clamped. */
export const unlerp = (x: number, a: number, b: number) => (b === a ? (x >= b ? 1 : 0) : c01((x - a) / (b - a)));

// ---------------------------------------------------------------- curves (x in 0..1 → progress, clamped input)

const pow2 = (x: number) => (x <= 0 ? 0 : Math.pow(2, 10 * (x - 1)));
export const linear: Curve = (x) => c01(x);
export const inCubic: Curve = (x) => c01(x) ** 3;
export const outCubic: Curve = (x) => 1 - (1 - c01(x)) ** 3;
export const inOutCubic: Curve = (x) => ((x = c01(x)) < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const outQuint: Curve = (x) => 1 - (1 - c01(x)) ** 5;
export const inOutQuint: Curve = (x) => ((x = c01(x)) < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2);
export const inExpo: Curve = (x) => pow2(c01(x));
export const outExpo: Curve = (x) => ((x = c01(x)) >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const inOutExpo: Curve = (x) => {
  x = c01(x);
  if (x <= 0 || x >= 1) return x;
  return x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;
};
/** Out with overshoot: passes 1 and settles (s = 1.70158 ≈ 10 % overshoot, 2.5 ≈ 20 %). */
export const outBack = (s = 1.70158): Curve => (x) => {
  x = c01(x) - 1;
  return 1 + x * x * ((s + 1) * x + s);
};
/** In with a small backwards wind-up (anticipation baked into the curve). */
export const inBack = (s = 1.70158): Curve => (x) => {
  x = c01(x);
  return x * x * ((s + 1) * x - s);
};
export const inOutBack = (s = 1.70158 * 1.525): Curve => (x) => {
  x = c01(x);
  return x < 0.5 ? ((2 * x) ** 2 * ((s + 1) * 2 * x - s)) / 2 : ((2 * x - 2) ** 2 * ((s + 1) * (x * 2 - 2) + s) + 2) / 2;
};
export const outElastic: Curve = (x) => {
  x = c01(x);
  if (x <= 0 || x >= 1) return x;
  return Math.pow(2, -10 * x) * Math.sin(((x * 10 - 0.75) * 2 * Math.PI) / 3) + 1;
};
/** Whizz: a very strong in-out — almost still at both ends, a fast throw in the middle (camera whips, morphs). */
export const whizz: Curve = bezier(0.9, 0, 0.1, 1);

/** Named curves. `enter`/`exit`/`move`/`pop` are the animation-principles beziers. */
export const E = {
  linear,
  inCubic,
  outCubic,
  inOutCubic,
  outQuint,
  inOutQuint,
  inExpo,
  outExpo,
  inOutExpo,
  outBack: outBack(),
  outBackBig: outBack(2.6),
  inBack: inBack(),
  inOutBack: inOutBack(),
  outElastic,
  whizz,
  enter: bezier(0.16, 1, 0.3, 1),
  exit: bezier(0.7, 0, 0.84, 0),
  move: bezier(0.65, 0, 0.35, 1),
  pop: bezier(0.34, 1.56, 0.64, 1),
} satisfies Record<string, Curve>;
export type EaseName = keyof typeof E;
export type EaseRef = EaseName | Curve;
export const ease = (e: EaseRef | undefined, x: number): number => (typeof e === "function" ? e : E[e ?? "inOutCubic"])(c01(x));

/** Eased progress 0..1 through [t0, t0 + dur]. */
export const seg = (t: number, t0: number, dur: number, e: EaseRef = "outExpo") => ease(e, dur <= 0 ? (t >= t0 ? 1 : 0) : (t - t0) / dur);

// ---------------------------------------------------------------- springs (closed form, stateless)

export interface SpringOpts {
  /** stiffness: ω0 = √k rad/s (90 heavy · 170 smooth · 320 snappy · 600 very fast) */
  k?: number;
  /** damping ratio: 0.3 bouncy · 0.45 lively · 0.7 one small overshoot · ≥ 1 no overshoot */
  damp?: number;
}
export const SPRINGS = {
  snappy: { k: 320, damp: 0.84 },
  smooth: { k: 170, damp: 1 },
  heavy: { k: 90, damp: 1 },
  playful: { k: 260, damp: 0.43 },
  wobbly: { k: 180, damp: 0.28 },
} satisfies Record<string, SpringOpts>;

/** Step response 0 → 1 of a damped spring released at t0 (overshoots when damp < 1). */
export function spring(t: number, t0: number, o: SpringOpts = {}): number {
  if (t <= t0) return 0;
  const w0 = Math.sqrt(o.k ?? 170);
  const z = o.damp ?? 0.45;
  const s = t - t0;
  if (z >= 1) return 1 - Math.exp(-w0 * s) * (1 + w0 * s);
  const wd = w0 * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w0 * s) * (Math.cos(wd * s) + ((z * w0) / wd) * Math.sin(wd * s));
}
/** Impulse 0 → +1 → −… → 0 released at t0: sway, recoil, antenna wobble, squash after a landing. */
export function kick(t: number, t0: number, o: SpringOpts = {}): number {
  if (t <= t0) return 0;
  const w0 = Math.sqrt(o.k ?? 260);
  const z = Math.min(0.98, o.damp ?? 0.3);
  const wd = w0 * Math.sqrt(1 - z * z);
  const s = t - t0;
  return Math.exp(-z * w0 * s) * Math.sin(wd * s);
}
export const springTo = (t: number, t0: number, a: number, b: number, o?: SpringOpts) => lerp(a, b, spring(t, t0, o));
/** A value retargeted many times: the sum of one spring per change. keys = [[time, value], ...] (sorted). */
export function springTrack(t: number, keys: [number, number][], o?: SpringOpts): number {
  if (!keys.length) return 0;
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) v += (keys[i][1] - keys[i - 1][1]) * spring(t, keys[i][0], o);
  return v;
}

// ---------------------------------------------------------------- keyframe tracks

export interface Key<V> {
  t: number;
  v: V;
  /** curve used to ARRIVE at this key from the previous one (default inOutCubic) */
  ease?: EaseRef;
}
/** Value through keyframes (sorted by t); each segment uses the arriving key's curve. Holds before/after. */
export function track(t: number, keys: Key<number>[]): number;
export function track(t: number, keys: Key<number[]>[]): number[];
export function track(t: number, keys: Key<number | number[]>[]): number | number[] {
  if (!keys.length) return 0;
  if (t <= keys[0].t) return keys[0].v;
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (t < b.t) {
      const a = keys[i - 1];
      const k = ease(b.ease, (t - a.t) / (b.t - a.t));
      if (typeof a.v === "number") return lerp(a.v, b.v as number, k);
      return (a.v as number[]).map((x, j) => lerp(x, (b.v as number[])[j], k));
    }
  }
  return keys[keys.length - 1].v;
}

/** Numeric derivative of any f(t) (units per second). */
export const velocity = (f: (t: number) => number, t: number, dt = 1 / 120) => (f(t + dt) - f(t - dt)) / (2 * dt);

// ---------------------------------------------------------------- 2D camera rig

export interface CamKey {
  t: number;
  /** world point at the centre of the frame (canvas px of the un-transformed scene) */
  x?: number;
  y?: number;
  /** 1 = no zoom */
  zoom?: number;
  /** radians, dutch tilt */
  rot?: number;
  /** curve to arrive at this key (default inOutCubic; use "whizz" for whip pans, "outExpo" for push-ins) */
  ease?: EaseRef;
}
export interface Cam2 {
  x: number;
  y: number;
  zoom: number;
  rot: number;
  /** screen-space pan velocity, px/s (direction the picture content moves) */
  vx: number;
  vy: number;
  /** d(ln zoom)/dt per second (positive = pushing in) */
  vzoom: number;
  /** screen px/s of the pan */
  speed: number;
}
type CamFull = { t: number; x: number; y: number; zoom: number; rot: number; ease?: EaseRef };
const fillCam = (keys: CamKey[]): CamFull[] => {
  const out: CamFull[] = [];
  let prev: CamFull = { t: 0, x: 0, y: 0, zoom: 1, rot: 0 };
  for (const k of [...keys].sort((a, b) => a.t - b.t)) {
    prev = { t: k.t, x: k.x ?? prev.x, y: k.y ?? prev.y, zoom: k.zoom ?? prev.zoom, rot: k.rot ?? prev.rot, ease: k.ease };
    out.push(prev);
  }
  return out;
};
const camRaw = (t: number, ks: CamFull[]) => {
  const pick = (f: (k: CamFull) => number) => track(t, ks.map((k) => ({ t: k.t, v: f(k), ease: k.ease })));
  return { x: pick((k) => k.x), y: pick((k) => k.y), zoom: Math.exp(pick((k) => Math.log(k.zoom))), rot: pick((k) => k.rot) };
};
/** Camera through keys (missing fields carry over from the previous key). Zoom interpolates in log space. */
export function cam(t: number, keys: CamKey[]): Cam2 {
  const ks = fillCam(keys);
  if (!ks.length) return { x: 0, y: 0, zoom: 1, rot: 0, vx: 0, vy: 0, vzoom: 0, speed: 0 };
  const dt = 1 / 120;
  const a = camRaw(t - dt, ks), b = camRaw(t + dt, ks), m = camRaw(t, ks);
  const vx = (-(b.x - a.x) / (2 * dt)) * m.zoom;
  const vy = (-(b.y - a.y) / (2 * dt)) * m.zoom;
  return { ...m, vx, vy, vzoom: (Math.log(b.zoom) - Math.log(a.zoom)) / (2 * dt), speed: Math.hypot(vx, vy) };
}
/** Apply the camera: (cam.x, cam.y) lands at the frame centre, zoomed and tilted. Call inside save/restore. */
export function applyCam(ctx: Ctx, c: Pick<Cam2, "x" | "y" | "zoom" | "rot">, w: number, h: number) {
  ctx.translate(w / 2, h / 2);
  if (c.rot) ctx.rotate(c.rot);
  ctx.scale(c.zoom, c.zoom);
  ctx.translate(-c.x, -c.y);
}
export interface SmearOpts {
  /** pan speed (screen px/s) where streaks start; full strength at 2.5× (default 1500) */
  threshold?: number;
  /** ghost copies of the frame along the move (cheap motion blur), default true */
  ghost?: boolean;
  lines?: number;
  color?: string;
  seed?: number;
}
/**
 * Whip-pan smear, drawn AFTER the scene in screen space (identity transform): ghost copies of the frame along the
 * move plus manga speed streaks parallel to it; a fast push-in gets radial streaks instead. No-op when slow.
 */
export function camSmear(ctx: Ctx, cm: Cam2, w: number, h: number, c: Clock, o: SmearOpts = {}) {
  const th = o.threshold ?? 1500;
  const pan = c01((cm.speed - th) / (th * 1.5));
  const push = c01((Math.abs(cm.vzoom) - 1.2) / 2.5);
  if (pan <= 0 && push <= 0) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const r = new Rand((o.seed ?? 7) * 131 + Math.floor(c.frame / 2));
  if (pan > 0) {
    const ux = cm.vx / (cm.speed || 1), uy = cm.vy / (cm.speed || 1);
    if (o.ghost !== false) {
      const len = (cm.speed / 30) * 0.5;
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.22 * pan;
        ctx.drawImage(ctx.canvas, -ux * len * (i / 3), -uy * len * (i / 3));
      }
      ctx.globalAlpha = 1;
    }
    const n = o.lines ?? 26;
    ctx.strokeStyle = o.color ?? "#121212";
    ctx.lineCap = "round";
    const L = Math.min(w, h) * (0.15 + 0.4 * pan);
    for (let i = 0; i < n; i++) {
      const x = r.next() * w, y = r.next() * h, l = L * (0.4 + r.next() * 0.8);
      ctx.globalAlpha = (0.12 + 0.3 * r.next()) * pan;
      ctx.lineWidth = 1 + r.next() * 2.4;
      ctx.beginPath();
      ctx.moveTo(x - ux * l * 0.5, y - uy * l * 0.5);
      ctx.lineTo(x + ux * l * 0.5, y + uy * l * 0.5);
      ctx.stroke();
    }
  }
  if (push > 0) {
    const n = o.lines ?? 40;
    ctx.fillStyle = o.color ?? "#121212";
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r.next() * 0.1;
      const r0 = Math.hypot(w, h) * (0.32 + r.next() * 0.12), r1 = Math.hypot(w, h) * 0.75, ww = 0.004 + r.next() * 0.006;
      ctx.globalAlpha = 0.35 * push;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
      ctx.lineTo(w / 2 + Math.cos(a - ww) * r1, h / 2 + Math.sin(a - ww) * r1);
      ctx.lineTo(w / 2 + Math.cos(a + ww) * r1, h / 2 + Math.sin(a + ww) * r1);
      ctx.fill();
    }
  }
  ctx.restore();
}
/** Draw `scene` under the camera, then the smear. The common case in one call. */
export function withCam(ctx: Ctx, cm: Cam2, w: number, h: number, c: Clock, scene: () => void, o?: SmearOpts) {
  ctx.save();
  applyCam(ctx, cm, w, h);
  scene();
  ctx.restore();
  camSmear(ctx, cm, w, h, c, o);
}

// ---------------------------------------------------------------- morphs

/** Resample a closed outline to exactly n points spaced evenly by arc length. */
export function resampleN(poly: Poly, n: number): Poly {
  let len = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const pts = resample(poly, len / n, true);
  while (pts.length < n) pts.push(pts[pts.length - 1]);
  return pts.slice(0, n);
}
const ALIGN = new WeakMap<Poly, WeakMap<Poly, Map<number, [Poly, Poly]>>>();
/** Both outlines resampled to n points, same winding, b's start rotated to best match a (memoised per pair). */
export function alignPolys(a: Poly, b: Poly, n = 96): [Poly, Poly] {
  let byB = ALIGN.get(a);
  const hit = byB?.get(b)?.get(n);
  if (hit) return hit;
  const A = resampleN(a, n);
  let B = resampleN(b, n);
  if (Math.sign(signedArea(A)) !== Math.sign(signedArea(B))) B = B.reverse();
  let best = 0, bestD = Infinity;
  for (let off = 0; off < n; off++) {
    let d = 0;
    for (let i = 0; i < n && d < bestD; i += 2) {
      const p = A[i], q = B[(i + off) % n];
      d += (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
    }
    if (d < bestD) {
      bestD = d;
      best = off;
    }
  }
  const out: [Poly, Poly] = [A, B.map((_, i) => B[(i + best) % n])];
  if (!byB) ALIGN.set(a, (byB = new WeakMap()));
  let m = byB.get(b);
  if (!m) byB.set(b, (m = new Map()));
  m.set(n, out);
  return out;
}
/**
 * Shape morph a → b at k (0..1; values outside overshoot naturally with outBack/spring). Outlines can have any
 * point counts; keep the same array objects across frames to reuse the alignment.
 */
export function morphPoly(a: Poly, b: Poly, k: number, n = 96): Poly {
  const [A, B] = alignPolys(a, b, n);
  return A.map((p, i) => [p[0] + (B[i][0] - p[0]) * k, p[1] + (B[i][1] - p[1]) * k] as P);
}
/** Morph through a chain of shapes: u in 0..shapes.length-1 (integer = a pure shape). */
export function morphChain(shapes: Poly[], u: number, n = 96): Poly {
  const i = Math.max(0, Math.min(shapes.length - 2, Math.floor(u)));
  return morphPoly(shapes[i], shapes[i + 1], u - i, n);
}

// ---------------------------------------------------------------- squash & stretch, stagger, wiggle

/** Area-preserving scale pair: v > 0 stretches (sy = 1 + v), v < 0 squashes. sx · sy = 1. */
export function squashStretch(v: number): { sx: number; sy: number } {
  const sy = Math.max(0.4, 1 + v);
  return { sx: 1 / sy, sy };
}
/** Stretch the context by v along direction `angle` (radians) around (x, y): motion-direction stretch for fast things. */
export function stretchAt(ctx: Ctx, x: number, y: number, angle: number, v: number) {
  const { sx, sy } = squashStretch(v);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(sy, sx);
  ctx.rotate(-angle);
  ctx.translate(-x, -y);
}
/** Squash for a landing/anticipation: a kick turned into a scale v (≈ −amount at impact, settles to 0). */
export const landSquash = (t: number, t0: number, amount = 0.18, o: SpringOpts = { k: 420, damp: 0.35 }) => -amount * kick(t, t0, o);

/**
 * Start delay (s) of item i of n with `spacing` s between neighbours, from the start, end, centre or edges.
 * The whole group is capped at `cap` s (default 0.7) by shrinking the spacing.
 */
export function stagger(i: number, n: number, spacing: number, o: { from?: "start" | "end" | "center" | "edges"; cap?: number } = {}): number {
  const from = o.from ?? "start";
  const span = from === "center" || from === "edges" ? (n - 1) / 2 : n - 1;
  const sp = span > 0 ? Math.min(spacing, (o.cap ?? 0.7) / span) : spacing;
  const mid = (n - 1) / 2;
  const rank = from === "start" ? i : from === "end" ? n - 1 - i : from === "center" ? Math.abs(i - mid) : mid - Math.abs(i - mid);
  return rank * sp;
}

/** Smooth signed noise −1..1 at `freq` Hz (idle life, hand-held drift). */
export const wiggle = (t: number, freq: number, seed: number) => noise1(t * freq, seed) * 2 - 1;
/** 1 while a blink is on (every `period` s for `dur` s, phase-shifted by seed): drive eyes "blink". */
export const blinking = (t: number, period = 3.2, dur = 0.12, seed = 0) => ((t + (seed % 97) * 0.37) % period) < dur;
