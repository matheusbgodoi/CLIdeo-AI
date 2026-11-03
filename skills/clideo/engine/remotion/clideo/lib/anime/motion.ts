/**
 * Timing: easing curves and keyframe tracks. Anime camera moves and acting use eased starts and stops; holds are
 * real holds (a value that does not change), not slow drifts, unless the shot asks for drift.
 */

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progress of t through [a, b], clamped to [0, 1]. */
export const span = (t: number, a: number, b: number) => (b === a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
export const smoothstep = (a: number, b: number, t: number) => {
  const x = span(t, a, b);
  return x * x * (3 - 2 * x);
};

export type Ease = (t: number) => number;
export const ease = {
  linear: ((t) => t) as Ease,
  inSine: ((t) => 1 - Math.cos((t * Math.PI) / 2)) as Ease,
  outSine: ((t) => Math.sin((t * Math.PI) / 2)) as Ease,
  inOutSine: ((t) => -(Math.cos(Math.PI * t) - 1) / 2) as Ease,
  inQuad: ((t) => t * t) as Ease,
  outQuad: ((t) => 1 - (1 - t) * (1 - t)) as Ease,
  inOutQuad: ((t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)) as Ease,
  inCubic: ((t) => t * t * t) as Ease,
  outCubic: ((t) => 1 - (1 - t) ** 3) as Ease,
  inOutCubic: ((t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)) as Ease,
  outQuart: ((t) => 1 - (1 - t) ** 4) as Ease,
  inOutQuart: ((t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)) as Ease,
  outExpo: ((t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))) as Ease,
  outBack: ((t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  }) as Ease,
  /** A settle with one soft overshoot — for poses landing. */
  outSettle: ((t) => 1 - Math.exp(-6 * t) * Math.cos(7 * t)) as Ease,
};

/** A keyframe: [time, value, ease into this key]. */
export type Key = [number, number, Ease?];

/** Piecewise interpolation through keys sorted by time; the ease of each key shapes the segment arriving at it. */
export function track(t: number, keys: Key[]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const x = (e ?? ease.inOutCubic)(span(t, t0, t1));
      return v0 + (v1 - v0) * x;
    }
  }
  return keys[keys.length - 1][1];
}

/** Step to the anime "on twos/threes" cadence: holds a time value for n frames at the given fps. */
export const onFrames = (t: number, fps: number, n: number) => Math.floor((t * fps) / n) * (n / fps);

/** A one-shot pulse: 0 before a, rises to 1 at peak, decays back to 0 by b. */
export function pulse(t: number, a: number, peak: number, b: number): number {
  if (t <= a || t >= b) return 0;
  return t < peak ? ease.outCubic(span(t, a, peak)) : 1 - ease.inOutSine(span(t, peak, b));
}
