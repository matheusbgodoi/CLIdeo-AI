/**
 * Light and atmosphere: the warm backlight that makes the look. Sun bloom, god rays through foliage or glass,
 * ground-mist bands between planes, depth haze (aerial perspective) and floating motes/pollen in the beams.
 */
import { cached, Ctx, Surface } from "./surface";
import { Rand, noise1, snoise1 } from "./random";
import { GOLD, rgba } from "./color";
import { TAU } from "./geom";

/** Additive radial glow. */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number, mode: GlobalCompositeOperation = "screen"): void {
  if (alpha <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = mode;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.25, rgba(color, alpha * 0.55));
  g.addColorStop(0.6, rgba(color, alpha * 0.15));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

export interface RaySpec {
  x: number;
  y: number;
  /** central direction of the fan (radians) and its spread */
  dir: number;
  spread: number;
  length: number;
  count: number;
  color?: string;
  alpha?: number;
  seed: string;
  /** seconds — rays breathe slowly */
  t?: number;
}

/** A fan of god rays: soft wedges with a gradient falloff, breathing slowly. */
export function godRays(ctx: Ctx, s: RaySpec): void {
  const r = new Rand(s.seed);
  const col = s.color ?? GOLD.glowHot;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < s.count; i++) {
    const a = s.dir + (r.next() - 0.5) * s.spread;
    const wid = r.range(0.012, 0.05);
    const breathe = 0.55 + 0.45 * noise1((s.t ?? 0) * r.range(0.25, 0.6) + i * 3.1, s.seed);
    const alpha = (s.alpha ?? 0.22) * r.range(0.4, 1) * breathe;
    const len = s.length * r.range(0.6, 1.1);
    const g = ctx.createLinearGradient(s.x, s.y, s.x + Math.cos(a) * len, s.y + Math.sin(a) * len);
    g.addColorStop(0, rgba(col, alpha));
    g.addColorStop(0.5, rgba(col, alpha * 0.45));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(a - wid) * len, s.y + Math.sin(a - wid) * len);
    ctx.lineTo(s.x + Math.cos(a + wid) * len, s.y + Math.sin(a + wid) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A ground-mist band: soft stacked ellipses, blurred once and cached. Draw with drawImage at any alpha. */
export function mistBand(key: string, w: number, h: number, color: string = GOLD.haze): Surface {
  return cached(`mist:${key}:${w}x${h}:${color}`, w, h, (ctx) => {
    const r = new Rand(key);
    const tmp = document.createElement("canvas");
    tmp.width = w;
    tmp.height = h;
    const t = tmp.getContext("2d") as Ctx;
    for (let i = 0; i < w / 40; i++) {
      const x = r.next() * w;
      const y = h * 0.5 + r.range(-0.18, 0.18) * h;
      t.globalAlpha = r.range(0.15, 0.4);
      t.fillStyle = color;
      t.beginPath();
      t.ellipse(x, y, r.range(80, 260), r.range(h * 0.08, h * 0.2), 0, 0, TAU);
      t.fill();
    }
    ctx.filter = `blur(${Math.round(h * 0.12)}px)`;
    ctx.drawImage(tmp, 0, 0);
    ctx.filter = "none";
  });
}

/** Vertical depth haze over a region: transparent at `y0`, `alpha` at `y1` (or the reverse). */
export function haze(ctx: Ctx, x: number, y0: number, w: number, y1: number, color: string, a0: number, a1: number): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba(color, a0));
  g.addColorStop(1, rgba(color, a1));
  ctx.fillStyle = g;
  ctx.fillRect(x, Math.min(y0, y1), w, Math.abs(y1 - y0));
}

export interface MoteSpec {
  seed: string;
  count: number;
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
  size?: [number, number];
  color?: string;
  /** drift px/s */
  vx?: number;
  vy?: number;
  alpha?: number;
  /** a mask: only draw motes where this returns > 0 (e.g. inside a sunbeam) */
  mask?: (x: number, y: number) => number;
}

/** Pollen and dust motes: tiny glowing dots drifting and twinkling, wrapped inside a region. */
export function motes(ctx: Ctx, s: MoteSpec): void {
  const r = new Rand(s.seed);
  const [s0, s1] = s.size ?? [1.2, 3.2];
  const col = s.color ?? GOLD.glowHot;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < s.count; i++) {
    const bx = r.next();
    const by = r.next();
    const sp = r.range(0.4, 1.4);
    const ph = r.next() * 100;
    const size = r.range(s0, s1);
    let x = bx * s.w + ((s.vx ?? 6) * sp * s.t) + snoise1(s.t * 0.3 + ph, i) * 18;
    let y = by * s.h + ((s.vy ?? -4) * sp * s.t) + snoise1(s.t * 0.25 + ph + 50, i) * 14;
    x = ((x % s.w) + s.w) % s.w;
    y = ((y % s.h) + s.h) % s.h;
    x += s.x;
    y += s.y;
    let a = (s.alpha ?? 0.8) * (0.35 + 0.65 * noise1(s.t * 1.7 + ph, i));
    if (s.mask) a *= s.mask(x, y);
    if (a <= 0.01) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, size * 2.6);
    g.addColorStop(0, rgba(col, a));
    g.addColorStop(0.35, rgba(col, a * 0.5));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - size * 2.6, y - size * 2.6, size * 5.2, size * 5.2);
  }
  ctx.restore();
}

/** A soft light shaft (a single wide beam) — the slanted beam through a window. */
export function beam(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, color: string, alpha: number): void {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.7, rgba(color, alpha * 0.4));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.filter = "blur(6px)";
  ctx.beginPath();
  ctx.moveTo(x0 + nx * w0 / 2, y0 + ny * w0 / 2);
  ctx.lineTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
  ctx.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
  ctx.lineTo(x0 - nx * w0 / 2, y0 - ny * w0 / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
