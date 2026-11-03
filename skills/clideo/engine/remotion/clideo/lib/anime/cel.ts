/**
 * Cel shading and ink. Characters and objects are flat fills with two or three hard-edged tones, a warm rim on the
 * sun side and a warm dark-brown ink line whose weight varies: heavier on the side away from the light, with a slow
 * hand wobble. The shadow shape is the classic offset trick — the part of a shape not covered by the same shape
 * nudged towards the light — so every silhouette gets a believable form shadow without modelling.
 */
import { Ctx } from "./surface";
import { P, Poly, normals, resample } from "./geom";
import { noise1, Seed, hashString } from "./random";
import { GOLD } from "./color";

export interface CelStyle {
  base: string;
  /** form-shadow tone (lilac/teal-leaning, never grey) */
  shade?: string;
  /** how far the shadow eats in from the dark side, px */
  shadeDepth?: number;
  /** a second, deeper core shadow inside the first */
  core?: string;
  coreDepth?: number;
  /** warm rim light on the sun side */
  rim?: string;
  rimWidth?: number;
  rimAlpha?: number;
  /** direction from the object towards the light, radians, canvas space (0 = right, -π/2 = up) */
  light: number;
}

const shifted = (shape: Path2D, dx: number, dy: number) => {
  const p = new Path2D();
  p.addPath(shape);
  p.addPath(shape, new DOMMatrix().translateSelf(dx, dy));
  return p;
};

/** Paint a shape with cel tones. */
export function cel(ctx: Ctx, shape: Path2D, s: CelStyle): void {
  const lx = Math.cos(s.light);
  const ly = Math.sin(s.light);
  ctx.save();
  ctx.clip(shape);
  if (s.shade) {
    const d = s.shadeDepth ?? 10;
    ctx.fillStyle = s.shade;
    ctx.fill(shape);
    ctx.save();
    ctx.translate(lx * d, ly * d);
    ctx.fillStyle = s.base;
    ctx.fill(shape);
    ctx.restore();
    if (s.core) {
      // core = shape minus (shape nudged towards the light by a smaller amount): a narrower crescent at the far edge
      const c = Math.max(1, s.coreDepth ?? d * 0.45);
      ctx.fillStyle = s.core;
      ctx.fill(shifted(shape, lx * c, ly * c), "evenodd");
    }
  } else {
    ctx.fillStyle = s.base;
    ctx.fill(shape);
  }
  if (s.rim) {
    const r = s.rimWidth ?? 4;
    ctx.globalAlpha = s.rimAlpha ?? 1;
    ctx.fillStyle = s.rim;
    ctx.fill(shifted(shape, -lx * r, -ly * r), "evenodd");
  }
  ctx.restore();
}

export interface InkStyle {
  width: number;
  color?: string;
  /** direction towards the light (radians); with `heavy`, lines thicken on the side facing away from it */
  light?: number;
  heavy?: number;
  /** relative width variation from noise, 0..1 */
  vary?: number;
  seed?: Seed;
  closed?: boolean;
  /** open strokes taper to points at both ends */
  taper?: boolean;
  alpha?: number;
  /** resample spacing in local units */
  step?: number;
  /** screen pixels per local unit (when drawing under a scale transform), so the wobble keeps its screen frequency */
  px?: number;
}

/** A variable-width ink line along a polygon (closed outline) or polyline (open stroke). */
export function ink(ctx: Ctx, poly: Poly, s: InkStyle): void {
  if (poly.length < 2) return;
  const closed = s.closed ?? true;
  const pts = resample(poly, s.step ?? 5, closed);
  if (pts.length < 2) return;
  const ns = normals(pts, closed);
  const seed = typeof s.seed === "string" ? hashString(s.seed) : (s.seed ?? 7);
  const lx = Math.cos(s.light ?? -Math.PI / 4);
  const ly = Math.sin(s.light ?? -Math.PI / 4);
  const left: Poly = [];
  const right: Poly = [];
  let along = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) along += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let w = s.width * (1 + (s.vary ?? 0.25) * (noise1(along * (s.px ?? 1) * 0.02, seed) * 2 - 1));
    if (s.heavy) w *= 1 + s.heavy * Math.max(0, -(ns[i][0] * lx + ns[i][1] * ly));
    if (!closed && s.taper !== false) {
      const t = i / (pts.length - 1);
      w *= Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.55) * 0.92 + 0.08;
    }
    const h = Math.max(0.2, w / 2);
    left.push([pts[i][0] + ns[i][0] * h, pts[i][1] + ns[i][1] * h]);
    right.push([pts[i][0] - ns[i][0] * h, pts[i][1] - ns[i][1] * h]);
  }
  const p = new Path2D();
  if (closed) {
    p.moveTo(left[0][0], left[0][1]);
    for (const q of left) p.lineTo(q[0], q[1]);
    p.closePath();
    p.moveTo(right[0][0], right[0][1]);
    for (const q of right) p.lineTo(q[0], q[1]);
    p.closePath();
  } else {
    p.moveTo(left[0][0], left[0][1]);
    for (const q of left) p.lineTo(q[0], q[1]);
    for (let i = right.length - 1; i >= 0; i--) p.lineTo(right[i][0], right[i][1]);
    p.closePath();
  }
  ctx.save();
  ctx.globalAlpha *= s.alpha ?? 1;
  ctx.fillStyle = s.color ?? GOLD.ink;
  ctx.fill(p, closed ? "evenodd" : "nonzero");
  ctx.restore();
}

/** An open ink stroke through points (creases, folds, mouth lines, hair strands). */
export function stroke(ctx: Ctx, pts: Poly, width: number, color: string = GOLD.ink, seed: Seed = 3, alpha = 1): void {
  ink(ctx, pts, { width, color, closed: false, seed, vary: 0.3, alpha, step: 3 });
}

/** Cel fill + ink outline in one call (the common case). */
export function celInk(ctx: Ctx, poly: Poly, shape: Path2D, s: CelStyle, line: InkStyle | null): void {
  cel(ctx, shape, s);
  if (line) ink(ctx, poly, { light: s.light, heavy: 0.9, ...line });
}

/** Quadratic bezier sampled as points — for small open strokes. */
export function curvePts(a: P, c: P, b: P, n = 12): Poly {
  const out: Poly = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}
