/**
 * Morph UI — the engine of the "one shape, many UI states" motion style.
 *
 * Every value on screen is a pure function of time, so any frame can be rendered alone (Remotion renders frames in
 * parallel and out of order) and the last frame of the loop equals the first.
 *
 * - A spring is the closed-form step response of a damped oscillator (frequency f in Hz, damping ratio z).
 * - A value that changes target many times is the sum of one spring per change: a "track".
 * - Tracks are cyclic over the loop: changes from the previous loops are included, so the value at t = loop length
 *   is the value at t = 0, speed included.
 * Reference for the look (credited, nothing copied): the open prompt template "one shape, a dozen UI states" by
 * @twoclipping and its colourful variant.
 */

export interface Spring {
  f: number; // natural frequency, Hz
  z: number; // damping ratio (1 = no overshoot, < 1 = a little)
}

/** step response 0 → 1 of a damped spring, t seconds after the change */
export const step = (t: number, { f, z }: Spring): number => {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * f;
  if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
};

/** a one-shot bump: 0 → 1 at 1/(2πf) s → back to 0 (pops, nudges) */
export const bump = (t: number, f: number): number => {
  if (t <= 0) return 0;
  const x = 2 * Math.PI * f * t;
  return x * Math.exp(1 - x);
};

export const SPRINGS = {
  morph: { f: 1.9, z: 0.84 }, // the shape's size and radius: a tiny overshoot at most
  camera: { f: 1.2, z: 0.96 },
  enter: { f: 3.6, z: 1 },
  exit: { f: 8, z: 1 }, // fast, so swapped text never overlaps
  cursor: { f: 2.3, z: 1 },
  glide: { f: 1.0, z: 1 },
  drag: { f: 1.15, z: 1 },
  press: { f: 10, z: 1 },
  lead: { f: 3.4, z: 0.8 }, // the leading edge of a liquid indicator
  trail: { f: 1.7, z: 0.93 }, // the trailing edge, slower
  snap: { f: 3, z: 0.72 },
  slow: { f: 0.9, z: 1 },
} satisfies Record<string, Spring>;

/** the loop's clock: beats per loop and seconds per beat */
export interface Grid {
  beats: number;
  beat: number; // seconds
}

export const mod = (x: number, m: number) => ((x % m) + m) % m;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** beats elapsed since beat b, wrapping around the loop */
export const since = (g: Grid, tb: number, b: number) => mod(tb - b, g.beats);

export type Key = [beat: number, value: number, spring?: Spring];

/** a value that moves to `value` at each key's beat with that key's spring; cyclic over the loop */
export const track = (g: Grid, keys: Key[], fallback: Spring = SPRINGS.morph) => {
  const ks = keys.map(([b, v, s]) => ({ b: mod(b, g.beats), v, s: s ?? fallback })).sort((a, b) => a.b - b.b);
  const n = ks.length;
  const jumps = ks.map((k, i) => k.v - ks[(i - 1 + n) % n].v);
  const start = ks[n - 1].v; // the value the previous loop ended on
  const loop = g.beats * g.beat;
  return (t: number): number => {
    let v = start;
    for (let back = 3; back >= 0; back--)
      for (let i = 0; i < n; i++) if (jumps[i] !== 0) v += jumps[i] * step(t - ks[i].b * g.beat + back * loop, ks[i].s);
    return v;
  };
};

export const hexRgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
export const mixHex = (a: string, b: string, p: number) => {
  const A = hexRgb(a), B = hexRgb(b), q = clamp(p);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], q))).join(",")})`;
};

/** index of the most recent key (cyclic) */
export const latest = (g: Grid, tb: number, list: { b: number }[]) => {
  let best = 0;
  for (let i = 1; i < list.length; i++) if (since(g, tb, list[i].b) < since(g, tb, list[best].b)) best = i;
  return best;
};

/**
 * A colour flood: at each key the new colour grows as a circle from a point (the cursor), so a change of colour never
 * fades through grey. Returns the colour underneath, the colour on top, its radius and the time it started.
 */
export const flood = (g: Grid, t: number, keys: { b: number; color: string }[], reach: number, spring: Spring = { f: 1.25, z: 1 }) => {
  const tb = t / g.beat;
  const i = latest(g, tb, keys);
  const age = since(g, tb, keys[i].b) * g.beat;
  return { under: keys[(i - 1 + keys.length) % keys.length].color, over: keys[i].color, radius: reach * step(age, spring), t0: t - age };
};

/** how visible a state's content is: in shortly after its morph starts, out fast when the next one starts */
export const visibility = (g: Grid, at: number, next: number) => track(g, [[at + 0.14, 1, SPRINGS.enter], [next, 0, SPRINGS.exit]]);

/** press keys for clicks at the given beats (down just before, up just after) */
export const presses = (beats: number[]): Key[] => beats.flatMap((b) => [[b - 0.16, 1, SPRINGS.press], [b + 0.02, 0, SPRINGS.enter]] as Key[]);
