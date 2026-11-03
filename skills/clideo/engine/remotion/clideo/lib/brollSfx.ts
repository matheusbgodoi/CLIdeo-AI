import { CamKey, moves } from "./camera3d";
import { rng, Typed } from "./typewriter";

/**
 * Sound cues for the b-roll effects, as `sfx` entries for the audio plan (scripts/mix.py): each names a sound
 * from the user's catalogue (scripts/sfxlib.py) by a search ("find") with a category fallback, the PICTURE time
 * it belongs to ("atS", already offset to the reel's timeline) and how loud its loudest moment is ("peakDb").
 * mix.py shifts each sound so its onset / peak / end lands on atS.
 */
export interface SfxCue {
  atS: number;
  find?: string; // sfxlib find query, first hit
  category?: string; // fallback when the query finds nothing
  seed?: number;
  align?: "onset" | "peak" | "end";
  peakDb: number;
  rate?: number; // playback-rate variation (pitch + length), so repeated strikes don't sound identical
  note?: string;
}

export type HighlightKind = "marker" | "box" | "circle" | "underline";

export const screen3dCues = (
  keys: CamKey[],
  highlights: { atS: number; kind?: HighlightKind }[] = [],
  offsetS = 0,
): SfxCue[] => {
  const cues: SfxCue[] = [];
  moves(keys).forEach((m, i) => {
    if (m.size < 18) return; // drifts and small reframes stay silent
    const big = m.size >= 45;
    cues.push({
      atS: offsetS + m.fastestS,
      find: big ? "whoosh big" : "whoosh short",
      category: "whoosh",
      seed: i,
      align: "peak",
      peakDb: big ? -10 : -15,
      note: `camera move ${m.fromS.toFixed(2)}→${m.toS.toFixed(2)} s (size ${m.size.toFixed(0)})`,
    });
  });
  highlights.forEach((h, i) => {
    const kind = h.kind ?? "marker";
    cues.push(
      kind === "marker" || kind === "underline"
        ? { atS: offsetS + h.atS, find: "marker scribble", category: "scribble", seed: i, align: "onset", peakDb: -16, note: `${kind} highlight` }
        : { atS: offsetS + h.atS, find: "pop", category: "pop", seed: i + 2, align: "onset", peakDb: -14, note: `${kind} highlight` },
    );
  });
  return cues.sort((a, b) => a.atS - b.atS);
};

export const typewriterCues = (typed: Typed, offsetS = 0, seed = 11, endBellAfterS: number | null = 0.3): SfxCue[] => {
  const r = rng(seed);
  const cues: SfxCue[] = typed.strikes.map((s) => ({
    atS: offsetS + s.atS,
    find: s.ch === " " ? "typewriter space" : "typewriter key -space -ending",
    category: "keyboard",
    seed: s.col,
    align: "onset",
    peakDb: (s.ch === " " ? -19 : -15) + (r() - 0.5) * 3,
    rate: 0.94 + r() * 0.12,
  }));
  typed.returns.forEach((ret) =>
    cues.push({ atS: offsetS + ret.atS, find: "typewriter ending", category: "notification", align: "onset", peakDb: -14, note: "carriage return" }),
  );
  if (endBellAfterS !== null)
    cues.push({ atS: offsetS + typed.endS + endBellAfterS, find: "typewriter ending", category: "notification", align: "onset", peakDb: -13, note: "end of line: bell and return" });
  return cues.sort((a, b) => a.atS - b.atS);
};
