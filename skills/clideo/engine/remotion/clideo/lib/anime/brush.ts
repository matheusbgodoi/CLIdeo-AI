/**
 * Brush marks. The painted look comes from many small marks rather than smooth fills: leaf dabs with a bristle
 * streak, flat horizontal strokes (sky, cloud, mist), grass blades, and mottled patches that break up flat areas.
 * All marks are drawn as small paths, so they stay crisp at any scale and cost nothing once cached.
 */
import { Ctx } from "./surface";
import { Poly, P, path, TAU } from "./geom";
import { Rand, noise2, Seed } from "./random";
import { mix, rgba } from "./color";

/** An almond-shaped leaf dab, `len` long, pointing along `ang`. */
export function leafPoly(x: number, y: number, len: number, wid: number, ang: number, bend = 0, n = 5): Poly {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const out: Poly = [];
  const half = (t: number, side: number) => {
    const lx = (t - 0.5) * len;
    const ly = side * Math.pow(Math.sin(Math.PI * t), 0.85) * wid * 0.5 + bend * Math.sin(Math.PI * t) * wid;
    out.push([x + lx * c - ly * s, y + lx * s + ly * c]);
  };
  for (let i = 0; i <= n; i++) half(i / n, 1);
  for (let i = n - 1; i > 0; i--) half(i / n, -1);
  return out;
}

/** A leaf dab with a lighter bristle streak along its spine. */
export function leafDab(ctx: Ctx, x: number, y: number, len: number, wid: number, ang: number, color: string, streak?: string, bend = 0): void {
  ctx.fillStyle = color;
  ctx.fill(path(leafPoly(x, y, len, wid, ang, bend)));
  if (streak) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    ctx.strokeStyle = streak;
    ctx.lineWidth = Math.max(0.8, wid * 0.16);
    ctx.beginPath();
    ctx.moveTo(x - c * len * 0.32 - s * wid * 0.12, y - s * len * 0.32 + c * wid * 0.12);
    ctx.lineTo(x + c * len * 0.3 - s * wid * 0.12, y + s * len * 0.3 + c * wid * 0.12);
    ctx.stroke();
  }
}

/** A flat brush stroke: a long rounded strip with ragged ends (sky, cloud and mist texture). */
export function flatStroke(ctx: Ctx, x: number, y: number, len: number, wid: number, ang: number, color: string, r: Rand): void {
  const n = 7;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const top: P[] = [];
  const bot: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const lx = (t - 0.5) * len;
    const taper = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.0))), 0.35);
    const h1 = (wid / 2) * taper * (0.75 + r.next() * 0.35);
    const h2 = (wid / 2) * taper * (0.75 + r.next() * 0.35);
    top.push([x + lx * c - -h1 * s, y + lx * s + -h1 * c]);
    bot.push([x + lx * c - h2 * s, y + lx * s + h2 * c]);
  }
  ctx.fillStyle = color;
  ctx.fill(path([...top, ...bot.reverse()]));
}

/** A tapered, slightly curved grass blade rooted at (x, y). */
export function blade(ctx: Ctx, x: number, y: number, h: number, w: number, lean: number, color: string): void {
  const tipX = x + lean * h;
  const tipY = y - h;
  const midX = x + lean * h * 0.35;
  const midY = y - h * 0.55;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(midX - w * 0.3, midY, tipX, tipY);
  ctx.quadraticCurveTo(midX + w * 0.3, midY, x + w / 2, y);
  ctx.closePath();
  ctx.fill();
}

/** A tiny five-petal flower (the white/lilac flowers scattered through sunlit foliage). */
export function flower(ctx: Ctx, x: number, y: number, r: number, petal: string, centre: string): void {
  ctx.fillStyle = petal;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.36, a, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = centre;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, TAU);
  ctx.fill();
}

/**
 * Mottle: soft-edged patches of a second tone inside the current clip, the way background painters break up a flat
 * wall or roof. `scale` is the patch size in px.
 */
export function mottle(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, alpha: number, scale: number, seed: Seed): void {
  const r = new Rand(seed);
  const n = Math.ceil(((w * h) / (scale * scale)) * 1.4);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const px = x + r.next() * w;
    const py = y + r.next() * h;
    const rr = scale * r.range(0.25, 0.7);
    ctx.globalAlpha = alpha * r.range(0.4, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(px, py, rr * r.range(1, 2.2), rr, r.range(-0.3, 0.3), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Dry-brush streaks across the current clip: thin lines of lighter and darker paint along `ang`. */
export function streaks(ctx: Ctx, x: number, y: number, w: number, h: number, light: string, dark: string, alpha: number, seed: Seed, ang = 0, density = 1): void {
  const r = new Rand(seed);
  const n = Math.ceil(((w * h) / 900) * density);
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const px = x + r.next() * w;
    const py = y + r.next() * h;
    const len = r.range(8, 46);
    ctx.globalAlpha = alpha * r.range(0.3, 1);
    ctx.strokeStyle = r.chance(0.55) ? light : dark;
    ctx.lineWidth = r.range(0.6, 1.8);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** Paper/canvas tooth: fine value noise used as a multiply texture over cached paintings. */
export function tooth(ctx: Ctx, w: number, h: number, seed: Seed, alpha: number, cell = 2.2, tint = "#6b5640"): void {
  const r = new Rand(seed);
  const n = Math.ceil((w * h) / (cell * cell * 9));
  ctx.save();
  ctx.fillStyle = tint;
  for (let i = 0; i < n; i++) {
    const px = r.next() * w;
    const py = r.next() * h;
    const v = noise2(px * 0.02, py * 0.02, 5);
    ctx.globalAlpha = alpha * (0.3 + v * 0.7) * r.next();
    ctx.fillRect(px, py, cell * r.range(0.6, 2.2), cell * r.range(0.4, 1));
  }
  ctx.restore();
}

/** Ivy: a trailing vine of small heart-ish leaves along a polyline. */
export function ivy(ctx: Ctx, pts: Poly, leaf: number, colors: [string, string, string], seed: Seed, density = 1): void {
  const r = new Rand(seed);
  ctx.save();
  ctx.strokeStyle = mix(colors[0], "#3b2a1a", 0.4);
  ctx.lineWidth = Math.max(1, leaf * 0.12);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.stroke();
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const segLen = Math.hypot(bx - ax, by - ay);
    const count = Math.max(1, Math.round((segLen / leaf) * 1.2 * density));
    for (let k = 0; k < count; k++) {
      const t = r.next();
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const ang = Math.atan2(by - ay, bx - ax) + (r.chance(0.5) ? 1 : -1) * r.range(0.6, 1.5) + Math.PI * 0.08;
      const s = leaf * r.range(0.7, 1.25);
      const tone = r.next();
      const col = tone < 0.35 ? colors[0] : tone < 0.75 ? colors[1] : colors[2];
      const ox = Math.cos(ang) * s * 0.45;
      const oy = Math.sin(ang) * s * 0.45;
      leafDab(ctx, x + ox, y + oy, s, s * 0.8, ang, col, rgba(colors[2], 0.5));
    }
  }
  ctx.restore();
}
