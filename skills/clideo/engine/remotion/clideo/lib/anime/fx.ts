/**
 * Effects animation in flat anime shapes: four-point star glints, sparkles, sweat drops, vibration marks, dust puffs,
 * hearts and impact lines. Effects are drawn crisp; the bloom pass adds their halo.
 */
import { Ctx } from "./surface";
import { GOLD, rgba, mix } from "./color";
import { glow } from "./light";
import { TAU, smooth, blob } from "./geom";
import { ink } from "./cel";
import { Rand } from "./random";

/** A four-point star glint: long thin cross rays, short diagonals, a hot core. `k` 0..1 is its life. */
export function starGlint(ctx: Ctx, x: number, y: number, size: number, k: number, rot = 0, color: string = GOLD.glowHot): void {
  if (k <= 0) return;
  const s = size * Math.sin(Math.PI * Math.min(1, k)) ** 0.6;
  glow(ctx, x, y, s * 1.4, color, 0.55 * Math.min(1, k * 2));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = "#fffdf4";
  const ray = (len: number, wid: number, a: number) => {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -wid, len, 0);
    ctx.quadraticCurveTo(0, wid, -len, 0);
    ctx.fill();
    ctx.restore();
  };
  ray(s, s * 0.09, 0);
  ray(s * 0.85, s * 0.09, Math.PI / 2);
  ray(s * 0.35, s * 0.06, Math.PI / 4);
  ray(s * 0.35, s * 0.06, -Math.PI / 4);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.07, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A small twinkle (+ shape) for sparkles around magic. */
export function twinkle(ctx: Ctx, x: number, y: number, size: number, alpha: number, color = "#fff6d8"): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const b = a + TAU / 8;
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
    ctx.lineTo(Math.cos(b) * size * 0.22, Math.sin(b) * size * 0.22);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The anime sweat drop: a teardrop with ink and a highlight, sliding down as `slide` goes 0 → 1. */
export function sweatDrop(ctx: Ctx, x: number, y: number, size: number, slide: number, alpha = 1): void {
  if (alpha <= 0) return;
  const yy = y + slide * size * 1.2;
  // build a cleaner teardrop: circle bottom + pointed top
  const drop: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 0.15 + (i / 20) * Math.PI * 1.7;
    drop.push([x + Math.sin(a) * size * 0.42, yy + size * 0.25 - Math.cos(a) * size * 0.42]);
  }
  drop.push([x, yy - size * 0.75]);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = "#bfe3f2";
  ctx.fill(smooth(drop));
  ctx.fillStyle = "#e9f7fc";
  ctx.beginPath();
  ctx.ellipse(x - size * 0.13, yy + size * 0.2, size * 0.09, size * 0.16, 0.3, 0, TAU);
  ctx.fill();
  ink(ctx, drop, { width: Math.max(1.5, size * 0.07), color: "#3d5d73", vary: 0.15 });
  ctx.restore();
}

/** Vibration marks: two or three short arcs on each side of a buzzing object. */
export function buzzMarks(ctx: Ctx, x: number, y: number, size: number, phase: number, alpha = 1, color: string = GOLD.ink): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const r = size * (0.7 + i * 0.32) + Math.sin(phase * 2 + i) * size * 0.05;
      ctx.lineWidth = Math.max(1.5, size * 0.07 * (1 - i * 0.2));
      ctx.beginPath();
      const a0 = side > 0 ? -0.5 : Math.PI - 0.5;
      ctx.arc(x, y, r, a0, a0 + 1.0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Flat two-tone dust puff (landings, a pot thudding down): grows and fades with k 0..1. */
export function puff(ctx: Ctx, x: number, y: number, size: number, k: number, seed: string, base = "#ead9bd", shade = "#c7aa95"): void {
  if (k <= 0 || k >= 1) return;
  const r = new Rand(seed);
  const a = 1 - k;
  ctx.save();
  ctx.globalAlpha *= a;
  for (let i = 0; i < 6; i++) {
    const dir = (i % 2 === 0 ? -1 : 1) * r.range(0.3, 1);
    const px = x + dir * size * (0.3 + k * 1.1);
    const py = y - r.range(0, 0.5) * size * (0.4 + k * 0.6);
    const rr = size * r.range(0.25, 0.45) * (0.6 + k * 0.8);
    const poly = blob(px, py, rr, `${seed}-${i}`, 0.15, 20, 3);
    ctx.fillStyle = shade;
    ctx.fill(smooth(poly));
    ctx.fillStyle = base;
    ctx.fill(smooth(blob(px - rr * 0.15, py - rr * 0.2, rr * 0.78, `${seed}-${i}b`, 0.18, 20, 3)));
  }
  ctx.restore();
}

/** A heart shape centred at (x, y). */
export function heartPath(x: number, y: number, s: number): Path2D {
  const p = new Path2D();
  p.moveTo(x, y + s * 0.42);
  p.bezierCurveTo(x - s * 0.95, y - s * 0.12, x - s * 0.5, y - s * 0.78, x, y - s * 0.32);
  p.bezierCurveTo(x + s * 0.5, y - s * 0.78, x + s * 0.95, y - s * 0.12, x, y + s * 0.42);
  p.closePath();
  return p;
}

/** A small popping heart (the "DM received" glint): scale-in with overshoot, rise and fade. */
export function heartPop(ctx: Ctx, x: number, y: number, size: number, k: number, color = "#ff6f7d"): void {
  if (k <= 0 || k >= 1) return;
  const grow = k < 0.25 ? (k / 0.25) * 1.25 : k < 0.4 ? 1.25 - ((k - 0.25) / 0.15) * 0.25 : 1;
  const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  const s = size * grow;
  const yy = y - k * size * 1.4;
  glow(ctx, x, yy, s * 2.2, "#ffb3a0", 0.5 * a);
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = color;
  ctx.fill(heartPath(x, yy, s));
  ctx.fillStyle = mix(color, "#ffffff", 0.6);
  ctx.beginPath();
  ctx.ellipse(x - s * 0.28, yy - s * 0.22, s * 0.11, s * 0.07, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Gloom lines (vertical strokes on the forehead) for the overwhelmed face. */
export function gloomLines(ctx: Ctx, x: number, y: number, w: number, h: number, alpha: number): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = rgba("#4b5f86", 0.8);
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const px = x + (i / 4) * w;
    ctx.lineWidth = Math.max(1.2, w * 0.035);
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + h * (0.6 + 0.4 * ((i * 37) % 5) / 5));
    ctx.stroke();
  }
  ctx.restore();
}

/** Short radiating "surprise" strokes around a point. */
export function surpriseLines(ctx: Ctx, x: number, y: number, r: number, k: number, color: string = GOLD.ink): void {
  if (k <= 0 || k >= 1) return;
  const a = 1 - k;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(2, r * 0.07);
  for (const ang of [-2.4, -1.9, -1.35]) {
    const r0 = r * (0.9 + k * 0.3);
    const r1 = r0 + r * 0.35;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0);
    ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

