/**
 * Timing of typed text, humanized: when each character strikes, its small misalignment and ink, and when the
 * carriage returns. Pure (no React) — components/Typewriter.tsx draws it and lib/brollSfx.ts turns the same
 * strikes into key sounds, so picture and sound cannot drift apart.
 */
export interface TypeOptions {
  cps?: number; // characters per second (default 13 — a brisk typist; ~8 reads as deliberate)
  startS?: number; // first strike
  seed?: number; // same seed → same rhythm and same misalignments
  pauseAfterPunctS?: number; // extra beat after . , ! ? :
  returnS?: number; // carriage return between lines
}

export interface Strike {
  ch: string;
  atS: number;
  line: number;
  col: number;
  dx: number; // em
  dy: number; // em
  rot: number; // degrees
  ink: number; // 0..1 opacity of the letter
}

export interface Typed {
  strikes: Strike[];
  returns: { atS: number; line: number }[]; // carriage return after line `line`
  endS: number; // last strike
}

/** mulberry32 — small seeded PRNG so a render is repeatable */
export const rng = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const typeText = (lines: string[], o: TypeOptions = {}): Typed => {
  const cps = o.cps ?? 13;
  const r = rng(o.seed ?? 7);
  const strikes: Strike[] = [];
  const returns: { atS: number; line: number }[] = [];
  let t = o.startS ?? 0.3;
  lines.forEach((text, line) => {
    [...text].forEach((ch, col) => {
      strikes.push({
        ch,
        atS: t,
        line,
        col,
        dx: (r() - 0.5) * 0.08,
        dy: (r() - 0.5) * 0.1,
        rot: (r() - 0.5) * 3,
        ink: 0.72 + r() * 0.28,
      });
      let gap = (1 / cps) * (0.65 + r() * 0.7);
      if (ch === " ") gap *= 1.35;
      if (/[.,!?:;]/.test(ch)) gap += o.pauseAfterPunctS ?? 0.22;
      t += gap;
    });
    if (line < lines.length - 1) {
      returns.push({ atS: t, line });
      t += o.returnS ?? 0.55;
    }
  });
  const last = strikes[strikes.length - 1];
  return { strikes, returns, endS: last ? last.atS : t };
};
