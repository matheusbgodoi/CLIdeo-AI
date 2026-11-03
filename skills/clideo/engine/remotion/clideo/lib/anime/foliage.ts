/**
 * Foliage, the signature texture of the look: clusters built from hundreds of leaf dabs in four or five greens.
 * A clump is a union of spheres; each dab reads the sphere normal under it and the sun direction to pick its tone
 * (deep base → shade → mid → light → sun-gold), so a clump turns in the light like a painted bush. Dabs are painted
 * dark to light so the highlights sit on top. Far clumps are the same painter with bigger marks and haze mixed in.
 */
import { cached, Ctx, Surface } from "./surface";
import { Rand, noise2, hashString } from "./random";
import { GOLD, mix, rgba } from "./color";
import { leafDab, blade, flower } from "./brush";
import { blob, smooth, TAU } from "./geom";

export interface Leafage {
  deep: string;
  shade: string;
  mid: string;
  light: string;
  sun: string;
  glint: string;
}

export const GREENS: Leafage = {
  deep: GOLD.leafDeep,
  shade: GOLD.leafShade,
  mid: GOLD.leafMid,
  light: GOLD.leafLight,
  sun: GOLD.leafSun,
  glint: GOLD.leafGlint,
};

/** Mix a palette towards the haze colour (aerial perspective) and lift its contrast floor. */
export function hazed(p: Leafage, amount: number, haze: string = GOLD.hazeBlue): Leafage {
  const m = (c: string) => mix(c, haze, amount);
  return { deep: m(p.deep), shade: m(p.shade), mid: m(p.mid), light: m(p.light), sun: m(p.sun), glint: m(p.glint) };
}

export interface Sphere {
  x: number;
  y: number;
  r: number;
}

export interface ClumpSpec {
  key: string;
  w: number;
  h: number;
  spheres: Sphere[];
  palette?: Leafage;
  /** direction towards the sun, radians (canvas space) */
  light?: number;
  /** leaf length in px */
  leaf?: number;
  density?: number;
  flowers?: number;
  flowerColors?: [string, string];
  /** 0 = round leaves, 1 = long drooping leaves (willow) */
  droop?: number;
  /** how ragged the silhouette is (0 = round) */
  ragged?: number;
  /** keep the bottom dark (canopy underside) */
  underside?: number;
}

/** Paint a foliage clump into a cached surface. */
export function clump(spec: ClumpSpec): Surface {
  const pal = spec.palette ?? GREENS;
  return cached(`clump:${spec.key}:${spec.w}x${spec.h}:${pal.mid}:${spec.leaf ?? 14}`, spec.w, spec.h, (ctx) => paintClump(ctx, spec, pal));
}

function paintClump(ctx: Ctx, spec: ClumpSpec, pal: Leafage): void {
  const seed = hashString(spec.key);
  const r = new Rand(seed);
  const leaf = spec.leaf ?? 14;
  const L = spec.light ?? -Math.PI / 4;
  const lx = Math.cos(L);
  const ly = Math.sin(L);
  const ragged = spec.ragged ?? 0.35;
  const droop = spec.droop ?? 0;
  const under = spec.underside ?? 0.35;

  // field: the dominant sphere under a point and how deep inside it we are
  const field = (x: number, y: number) => {
    let best = -Infinity;
    let sp: Sphere | null = null;
    for (const s of spec.spheres) {
      const d = 1 - Math.hypot(x - s.x, y - s.y) / s.r;
      if (d > best) {
        best = d;
        sp = s;
      }
    }
    return { d: best, s: sp as Sphere };
  };

  // 1. dark base: the silhouette, lumpy
  ctx.fillStyle = pal.deep;
  for (const s of spec.spheres) ctx.fill(smooth(blob(s.x, s.y, s.r * 0.94, seed + Math.round(s.x * 7 + s.y), 0.12, 28, 4)));

  // 2. dabs on a jittered grid
  type Dab = { x: number; y: number; v: number; a: number; size: number };
  const dabs: Dab[] = [];
  const step = leaf * 0.42 / Math.sqrt(spec.density ?? 1);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of spec.spheres) {
    minX = Math.min(minX, s.x - s.r);
    minY = Math.min(minY, s.y - s.r);
    maxX = Math.max(maxX, s.x + s.r);
    maxY = Math.max(maxY, s.y + s.r);
  }
  for (let gy = minY; gy <= maxY; gy += step) {
    for (let gx = minX; gx <= maxX; gx += step) {
      const x = gx + r.range(-0.5, 0.5) * step;
      const y = gy + r.range(-0.5, 0.5) * step;
      const { d, s } = field(x, y);
      const edgeNoise = (noise2(x * 0.045, y * 0.045, seed) - 0.5) * ragged;
      if (d + edgeNoise < 0.02) continue;
      const nx = (x - s.x) / s.r;
      const ny = (y - s.y) / s.r;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const facing = nx * lx + ny * ly;
      const clusterN = noise2(x * 0.03, y * 0.03, seed + 9) - 0.5;
      const v = facing * 0.62 + nz * 0.28 - Math.max(0, ny) * under + clusterN * 0.55 + (r.next() - 0.5) * 0.22;
      const outward = Math.atan2(ny, nx);
      const a = droop > 0
        ? Math.PI / 2 + (r.next() - 0.5) * 0.9 * (1 - droop * 0.6)
        : outward * 0.55 + Math.PI / 2 * 0.45 + (r.next() - 0.5) * 1.6;
      dabs.push({ x, y, v, a, size: leaf * r.range(0.7, 1.3) * (1 + droop * 0.6) });
    }
  }
  dabs.sort((p, q) => p.v - q.v);
  for (const d of dabs) {
    let col: string;
    let streak: string | undefined;
    if (d.v < -0.42) continue; // base shows through
    else if (d.v < -0.1) { col = pal.shade; streak = rgba(pal.mid, 0.35); }
    else if (d.v < 0.18) { col = pal.mid; streak = rgba(pal.light, 0.4); }
    else if (d.v < 0.42) { col = pal.light; streak = rgba(pal.sun, 0.5); }
    else { col = pal.sun; streak = rgba(pal.glint, 0.6); }
    const wid = d.size * (droop > 0 ? 0.38 : 0.62);
    leafDab(ctx, d.x, d.y, d.size, wid, d.a, col, streak, (r.next() - 0.5) * 0.3);
    if (d.v > 0.62 && r.chance(0.18)) leafDab(ctx, d.x + r.range(-2, 2), d.y - 1, d.size * 0.55, wid * 0.5, d.a, pal.glint);
  }

  // 3. flowers on the sunny side
  const nFlowers = spec.flowers ?? 0;
  const [petal, petal2] = spec.flowerColors ?? ["#fbf6ea", "#c9b6e4"];
  let placed = 0;
  for (let tries = 0; placed < nFlowers && tries < nFlowers * 30; tries++) {
    const x = r.range(minX, maxX);
    const y = r.range(minY, maxY);
    const { d, s } = field(x, y);
    if (d < 0.08) continue;
    const facing = ((x - s.x) * lx + (y - s.y) * ly) / s.r;
    if (facing < 0.05 && r.chance(0.8)) continue;
    flower(ctx, x, y, leaf * r.range(0.22, 0.34), r.chance(0.7) ? petal : petal2, "#f3d36a");
    placed++;
  }
}

/** Sphere lists for common silhouettes. */
export const shapes = {
  /** a rounded bush sitting on y = base */
  bush(cx: number, base: number, w: number, h: number, seed: string, n = 7): Sphere[] {
    const r = new Rand(seed);
    const out: Sphere[] = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const x = cx + (t - 0.5) * w * 0.7 + r.range(-0.08, 0.08) * w;
      const rr = (w / n) * r.range(0.9, 1.5) + h * 0.18;
      const top = base - h + rr;
      const y = base - rr * 0.9 - Math.sin(Math.PI * t) * (h - rr * 2) * r.range(0.7, 1);
      out.push({ x, y: Math.max(top, y), r: rr });
    }
    return out;
  },
  /** a tree crown of several lobes */
  crown(cx: number, cy: number, rad: number, seed: string, lobes = 6): Sphere[] {
    const r = new Rand(seed);
    const out: Sphere[] = [{ x: cx, y: cy, r: rad * 0.7 }];
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * TAU + r.range(-0.3, 0.3);
      const d = rad * r.range(0.35, 0.55);
      out.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.8, r: rad * r.range(0.38, 0.55) });
    }
    return out;
  },
  /** a horizontal strip of canopy (forest line) between x0 and x1 with tops around `top` */
  canopy(x0: number, x1: number, base: number, top: number, seed: string, lobe: number): Sphere[] {
    const r = new Rand(seed);
    const out: Sphere[] = [];
    for (let x = x0; x <= x1; x += lobe * r.range(0.55, 0.9)) {
      const rr = lobe * r.range(0.6, 1.1);
      const y = top + rr + r.range(-0.4, 0.6) * lobe * 0.6;
      out.push({ x, y, r: rr });
      out.push({ x: x + r.range(-0.3, 0.3) * lobe, y: (y + base) / 2 + lobe * 0.3, r: rr * 1.1 });
      out.push({ x: x + r.range(-0.3, 0.3) * lobe, y: base, r: rr * 1.1 });
    }
    return out;
  },
};

/** Foreground grass fringe: dark blades along the bottom of a strip, a few catching the light. */
export function grassFringe(key: string, w: number, h: number, colors: string[] = [GOLD.grassDark, "#24452f", "#2f5b3d", "#4f7a3c"]): Surface {
  return cached(`grass:${key}:${w}x${h}`, w, h, (ctx) => {
    const r = new Rand(key);
    ctx.fillStyle = colors[0];
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < w * 1.4; i++) {
      const x = r.next() * w;
      const bh = h * r.range(0.25, 0.95) * (0.7 + 0.3 * noise2(x * 0.01, 0, 3));
      const lean = r.range(-0.35, 0.35);
      const tone = r.next();
      blade(ctx, x, h, bh, r.range(3, 7), lean, tone < 0.6 ? colors[0] : tone < 0.85 ? colors[1] : tone < 0.97 ? colors[2] : colors[3]);
    }
  });
}

/** A hanging strand of leaves (willow/ivy curtains from the top of frame). */
export function hangingStrand(ctx: Ctx, x: number, y: number, len: number, leaf: number, pal: Leafage, seed: string, sway = 0): void {
  const r = new Rand(seed);
  const n = Math.max(3, Math.round(len / (leaf * 0.55)));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const px = x + Math.sin(t * 2.2 + r.next()) * leaf * 0.25 + sway * t * t * len * 0.15;
    const py = y + t * len;
    const tone = r.next() + (1 - t) * 0.2 - 0.1;
    const col = tone < 0.3 ? pal.shade : tone < 0.65 ? pal.mid : tone < 0.9 ? pal.light : pal.sun;
    const side = i % 2 === 0 ? 1 : -1;
    leafDab(ctx, px + side * leaf * 0.22, py, leaf * r.range(0.8, 1.1), leaf * 0.45, Math.PI / 2 + side * r.range(0.35, 0.7), col, rgba(pal.sun, 0.35));
  }
}

/** Convenience: draw a cached clump centred on (x, y) at scale s. */
export function drawClump(ctx: Ctx, surf: Surface, x: number, y: number, s = 1, alpha = 1): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(surf, x - (surf.width * s) / 2, y - (surf.height * s) / 2, surf.width * s, surf.height * s);
  ctx.restore();
}

