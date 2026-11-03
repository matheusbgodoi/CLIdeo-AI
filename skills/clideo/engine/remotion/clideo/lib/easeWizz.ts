/**
 * Named easing curves for camera and b-roll moves — the set motion designers reach for in After Effects
 * (expo / quint / back / elastic / bounce, plus a very strong in-out "whizz" for fast camera throws).
 * Pure functions t∈[0,1] → progress, no dependencies (used by lib/camera3d.ts and the tests).
 */

/** CSS-style cubic-bezier(x1, y1, x2, y2): solve x(u) = t by Newton then bisection, return y(u) */
export const bezier = (x1: number, y1: number, x2: number, y2: number) => (t: number): number => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const x = (u: number) => ((ax * u + bx) * u + cx) * u;
  const dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  let u = t;
  for (let i = 0; i < 8; i++) {
    const d = dx(u);
    if (Math.abs(d) < 1e-6) break;
    const next = u - (x(u) - t) / d;
    if (next < 0 || next > 1) break;
    u = next;
  }
  if (Math.abs(x(u) - t) > 1e-5) {
    let lo = 0, hi = 1;
    u = t;
    for (let i = 0; i < 40; i++) {
      if (x(u) < t) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
  }
  return ((ay * u + by) * u + cy) * u;
};

const out = (f: (t: number) => number) => (t: number) => 1 - f(1 - t);
const inOut = (f: (t: number) => number) => (t: number) => (t < 0.5 ? f(2 * t) / 2 : 1 - f(2 - 2 * t) / 2);
const expo = (t: number) => (t <= 0 ? 0 : Math.pow(2, 10 * (t - 1)));
const poly5 = (t: number) => t ** 5;
const back = (s: number) => (t: number) => t * t * ((s + 1) * t - s);
const bounceOut = (t: number) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
const elasticOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin(((t * 10 - 0.75) * 2 * Math.PI) / 3) + 1);
export type EaseName =
  | "linear"
  | "in"
  | "out"
  | "inOut"
  | "expoIn"
  | "expoOut"
  | "expoInOut"
  | "quintOut"
  | "quintInOut"
  | "backOut"
  | "backInOut"
  | "elasticOut"
  | "bounceOut"
  | "whizz";

export const EASES: Record<EaseName, (t: number) => number> = {
  linear: (t) => t,
  in: bezier(0.55, 0, 1, 0.45),
  out: bezier(0.23, 1, 0.32, 1),
  inOut: bezier(0.65, 0, 0.35, 1),
  expoIn: expo,
  expoOut: out(expo),
  expoInOut: inOut(expo),
  quintOut: out(poly5),
  quintInOut: inOut(poly5),
  backOut: out(back(1.70158)),
  backInOut: inOut(back(1.70158 * 1.525)),
  elasticOut,
  bounceOut,
  whizz: bezier(0.9, 0, 0.1, 1),
};

export const ease = (name: EaseName | undefined, t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return (EASES[name ?? "inOut"] ?? EASES.inOut)(c);
};

/** where along a move (0..1) the curve is fastest — a whoosh's peak belongs there */
export const fastestAt = (name: EaseName | undefined, steps = 200): number => {
  let best = 0;
  let bestV = -1;
  for (let i = 0; i < steps; i++) {
    const v = Math.abs(ease(name, (i + 1) / steps) - ease(name, i / steps));
    if (v > bestV) {
      bestV = v;
      best = (i + 0.5) / steps;
    }
  }
  return best;
};
