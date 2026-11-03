/**
 * Deterministic randomness. Render workers paint in parallel, so nothing here may depend on call order across
 * frames or on Math.random: every element owns a seed (a number or a descriptive string) and derives its values
 * from it. Noise functions are pure functions of their coordinates.
 */

/** FNV-1a: stable 32-bit hash of a string, used to turn descriptive keys ("cloud-band-3") into seeds. */
export function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type Seed = number | string;
const seedOf = (seed: Seed) => (typeof seed === "string" ? hashString(seed) : seed >>> 0);

/** A small seeded generator (mulberry32) with the helpers painters need. */
export class Rand {
  private state: number;
  constructor(seed: Seed) {
    this.state = seedOf(seed);
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number): number {
    return Math.floor(this.range(a, b + 1));
  }
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length) % items.length];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  /** Roughly normal (sum of three uniforms), mean 0, sd ≈ 1. */
  gauss(): number {
    return (this.next() + this.next() + this.next() - 1.5) * 2;
  }
}

/** Integer lattice hash in [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * (3 - 2 * t);

/** Smooth value noise in [0, 1). */
export function noise1(x: number, seed: Seed = 0): number {
  const s = seedOf(seed);
  const i = Math.floor(x);
  const f = fade(x - i);
  const a = hash2(i, 0, s);
  const b = hash2(i + 1, 0, s);
  return a + (b - a) * f;
}

/** Smooth 2D value noise in [0, 1). */
export function noise2(x: number, y: number, seed: Seed = 0): number {
  const s = seedOf(seed);
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const a = hash2(ix, iy, s);
  const b = hash2(ix + 1, iy, s);
  const c = hash2(ix, iy + 1, s);
  const d = hash2(ix + 1, iy + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal noise (octaves of value noise), roughly in [0, 1). */
export function fbm(x: number, y: number, seed: Seed = 0, octaves = 4): number {
  const s = seedOf(seed);
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fy = y;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(fx, fy, s + o * 101);
    norm += amp;
    amp *= 0.5;
    fx *= 2.03;
    fy *= 2.03;
  }
  return sum / norm;
}

/** Signed 1D noise in [-1, 1), handy for wobble and sway. */
export const snoise1 = (x: number, seed: Seed = 0) => noise1(x, seed) * 2 - 1;
