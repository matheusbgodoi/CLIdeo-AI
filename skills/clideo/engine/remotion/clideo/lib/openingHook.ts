import type { TrackCard } from "./captionTrack";
import { wordListsFor } from "./language";
import { fullWidthBand, SAFE_ZONE_PRESETS, SafeZonePreset, safeZoneFor } from "./safeZones";

export type HookRect = { left: number; top: number; width: number; height: number };

/** Written copy is independent of spoken words; coordinates are final-frame pixels. */
export type OpeningHookSpec = {
  text: string;
  startMs?: number;
  endMs?: number;
  placement?: "auto" | HookRect;
  /** Measured protected regions across the complete opening interval. */
  avoidRects?: HookRect[];
  color?: string;
  backgroundColor?: string;
};

export type OpeningHookLayout = {
  width: number;
  height: number;
  safeZone?: SafeZonePreset;
  captionBaselineY?: number;
  captionHeight?: number;
  captions?: TrackCard[];
  heroSize?: number;
  sansFont?: string;
  language?: string;
};

export type ResolvedOpeningHook = {
  text: string;
  startMs: number;
  endMs: number;
  rect: HookRect;
  captionRect: HookRect;
  fontSize: number;
  lines: string[];
  padding: number;
  color: string;
  backgroundColor: string;
};

const fail = (message: string): never => { throw new Error(`openingHook: ${message}`); };
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const right = (r: HookRect) => r.left + r.width;
const bottom = (r: HookRect) => r.top + r.height;
const overlaps = (a: HookRect, b: HookRect) => a.left < right(b) && right(a) > b.left && a.top < bottom(b) && bottom(a) > b.top;
const contains = (a: HookRect, b: HookRect) => a.left <= b.left && a.top <= b.top && right(a) >= right(b) && bottom(a) >= bottom(b);
const during = (hook: { startMs: number; endMs: number }, card: TrackCard) => card.showStartMs < hook.endMs && card.endMs > hook.startMs;

function rectangle(value: unknown, label: string): HookRect {
  if (!value || typeof value !== "object") return fail(`${label} must be a rectangle`);
  const r = value as HookRect;
  if (![r.left, r.top, r.width, r.height].every(finite) || r.width <= 0 || r.height <= 0) {
    return fail(`${label} needs finite left/top and positive width/height`);
  }
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function interval(hook: OpeningHookSpec) {
  const startMs = hook.startMs === undefined ? 0 : hook.startMs;
  const endMs = hook.endMs === undefined ? 3000 : hook.endMs;
  if (!finite(startMs) || !finite(endMs) || startMs < 0 || endMs <= startMs) {
    return fail("startMs must be nonnegative and endMs must be after startMs");
  }
  return { startMs, endMs };
}

/** A second headline must not compete with another screen-owning caption. */
export function validateOpeningHookTrack(hook: OpeningHookSpec | ResolvedOpeningHook, cards: TrackCard[]): void {
  const timing = interval(hook);
  if (cards.some((card) => during(timing, card) && (card.kind === "hook" || card.variant !== "simple"))) {
    fail("spoken captions overlapping the independent headline must use simple mode; keep their original words and timestamps");
  }
}

// Original measurements of src/clideo/fonts/Geist.woff2 at weight 700, size 1000.
// ASCII 32..126; SHA256 9b6f5ff45b278c744b5f379a2c4ecbaf858a842b8eaf82ac8d21b699ca16c608.
// A 5% margin covers rounding and kerning. NFD preserves Portuguese accents
// without pretending every narrow letter occupies the width of a capital W.
const GEIST_ADVANCES = [
  0.228, 0.257, 0.39, 0.589, 0.67, 0.825, 0.706, 0.203, 0.323, 0.323, 0.422, 0.57, 0.236, 0.417, 0.236, 0.522,
  0.693, 0.449, 0.653, 0.65, 0.656, 0.671, 0.627, 0.544, 0.664, 0.631, 0.311, 0.311, 0.55, 0.552, 0.55, 0.591,
  0.962, 0.73, 0.703, 0.734, 0.716, 0.622, 0.604, 0.738, 0.721, 0.3, 0.627, 0.689, 0.589, 0.915, 0.75, 0.776,
  0.672, 0.769, 0.697, 0.681, 0.599, 0.703, 0.73, 1.015, 0.688, 0.631, 0.594, 0.39, 0.501, 0.39, 0.461, 0.561,
  0.278, 0.594, 0.634, 0.598, 0.634, 0.605, 0.447, 0.634, 0.611, 0.281, 0.331, 0.647, 0.313, 0.9, 0.611, 0.618,
  0.634, 0.634, 0.425, 0.57, 0.445, 0.607, 0.609, 0.849, 0.65, 0.586, 0.583, 0.408, 0.294, 0.408, 0.523,
];
const measuredWidth = (text: string, fontSize: number, advances: number[], margin: number) => Array.from(text.normalize("NFD")).reduce((sum, c) => {
  if (/\p{Mark}/u.test(c)) return sum;
  return sum + (advances[c.codePointAt(0)! - 32] ?? 1.05) * fontSize * margin;
}, 0);
const textWidth = (text: string, fontSize: number) => measuredWidth(text, fontSize, GEIST_ADVANCES, 1.05);

// Separately measured maximum ASCII advances of the existing caption fallbacks,
// all bold at 1000px, with 8% margin; these are metrics, not copied font bytes.
// /System/Library/Fonts/HelveticaNeue.ttc index 1: f589d70dc741853a336fcb0d11aa1505d1646898fba2340a0f5999ea920406b3
// /System/Library/Fonts/Helvetica.ttc index 1: 658718d77497145281cb0ec45ff2fe7c6e18062b2a38f837d0d792d9be3a9ba3
// /System/Library/Fonts/Supplemental/Arial Bold.ttf: d72db21f9242aedd6b917d8549ad5921766b24d5f8d0becfda2ff4c620b3c2e0
const CAPTION_ADVANCES = [
  0.278, 0.333, 0.474, 0.556, 0.556, 1.0, 0.722, 0.278, 0.333, 0.333, 0.407, 0.6, 0.278, 0.407, 0.278, 0.371,
  0.556, 0.556, 0.556, 0.556, 0.556, 0.556, 0.556, 0.556, 0.556, 0.556, 0.333, 0.333, 0.6, 0.6, 0.6, 0.611,
  0.975, 0.722, 0.722, 0.741, 0.741, 0.667, 0.611, 0.778, 0.741, 0.295, 0.556, 0.722, 0.611, 0.907, 0.741, 0.778,
  0.667, 0.778, 0.722, 0.667, 0.611, 0.741, 0.667, 0.944, 0.667, 0.667, 0.648, 0.333, 0.371, 0.333, 0.6, 0.556,
  0.333, 0.574, 0.611, 0.574, 0.611, 0.574, 0.333, 0.611, 0.611, 0.278, 0.278, 0.574, 0.278, 0.906, 0.611, 0.611,
  0.611, 0.611, 0.389, 0.556, 0.352, 0.611, 0.556, 0.814, 0.556, 0.556, 0.519, 0.389, 0.28, 0.389, 0.6,
];
export const DEFAULT_CAPTION_SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const captionWordWidth = (word: string, fontSize: number, sansFont?: string) =>
  sansFont === undefined || sansFont === DEFAULT_CAPTION_SANS
    ? measuredWidth(word, fontSize, CAPTION_ADVANCES, 1.08)
    : Array.from(word).length * fontSize * 1.05;

const connectorKey = (word: string) => word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

function joinedConnectors(words: string[], trailing: Set<string>): string[] {
  const groups: string[] = [];
  for (let index = 0; index < words.length; index++) {
    let group = words[index];
    while (index + 1 < words.length && trailing.has(connectorKey(words[index]))) {
      group += ` ${words[++index]}`;
    }
    groups.push(group);
  }
  return groups;
}

function linesFor(text: string, fontSize: number, maxWidth: number, language?: string): string[] | null {
  const lines: string[] = [];
  const { connectors, trailing } = wordListsFor(language);
  for (const paragraph of text.split("\n")) {
    const paragraphLines: string[] = [];
    let line = "";
    const groups = joinedConnectors(paragraph.split(/\s+/).filter(Boolean), trailing);
    for (const word of groups) {
      if (textWidth(word, fontSize) > maxWidth) return null;
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next, fontSize) > maxWidth) {
        paragraphLines.push(line);
        line = word;
      } else line = next;
    }
    paragraphLines.push(line);
    // Explicit newlines remain authored boundaries. Automatic wrapping must
    // not create a line made entirely of connectors (including initial articles).
    if (paragraphLines.length > 1 && paragraphLines.some((row) => row.split(/\s+/).every((word) => connectors.has(connectorKey(word))))) return null;
    lines.push(...paragraphLines);
  }
  return lines.length <= 3 ? lines : null;
}

function fit(text: string, r: HookRect, scale: number, language?: string) {
  const padding = 24 * scale;
  for (let size = 104; size >= 64; size -= 2) {
    const fontSize = size * scale;
    const lines = linesFor(text, fontSize, r.width - 2 * padding, language);
    if (lines && lines.length * fontSize * 1.08 + 2 * padding <= r.height) {
      return { fontSize, lines, padding, height: lines.length * fontSize * 1.08 + 2 * padding };
    }
  }
  return null;
}

/** Retain all viable strips, rather than greedily discarding a later usable slot. */
function subtract(r: HookRect, obstacle: HookRect): HookRect[] {
  if (!overlaps(r, obstacle)) return [r];
  return [
    { left: r.left, top: r.top, width: r.width, height: obstacle.top - r.top },
    { left: r.left, top: bottom(obstacle), width: r.width, height: bottom(r) - bottom(obstacle) },
    { left: r.left, top: r.top, width: obstacle.left - r.left, height: r.height },
    { left: right(obstacle), top: r.top, width: right(r) - right(obstacle), height: r.height },
  ].filter((part) => part.width > 0 && part.height > 0);
}

function freeRegions(base: HookRect, obstacles: HookRect[]) {
  let candidates = [base];
  for (const obstacle of obstacles) {
    const parts = candidates.flatMap((candidate) => subtract(candidate, obstacle));
    candidates = parts.filter((part, index) => !parts.some((other, otherIndex) => otherIndex !== index && contains(other, part) && (!contains(part, other) || otherIndex < index)));
  }
  return candidates;
}

function captionHeightFor(hook: { startMs: number; endMs: number }, layout: OpeningHookLayout, maxWidth: number) {
  const scaleY = layout.height / 1920;
  const heroSize = layout.heroSize ?? 170;
  if (!finite(heroSize) || heroSize <= 0) return fail("heroSize must be positive");
  let reserved = 220 * scaleY;
  for (const card of layout.captions ?? []) {
    if (!during(hook, card) || card.kind !== "caption" || card.variant !== "simple") continue;
    const fontSize = heroSize * 0.44;
    let rows = 1;
    let width = 0;
    for (const word of card.caption.words) {
      const next = captionWordWidth(word.word, fontSize, layout.sansFont);
      if (next > maxWidth) return fail("a spoken caption word cannot fit its reserved width; adjust heroSize or verify a different caption font before placing a headline");
      if (width && width + heroSize * 0.13 + next > maxWidth) { rows++; width = next; }
      else width += (width ? heroSize * 0.13 : 0) + next;
    }
    // CaptionCard's line height plus drift, word travel, blur and a clear gap.
    reserved = Math.max(reserved, rows * fontSize * 1.05 + heroSize * 0.22 + fontSize * 0.47 + 24 * scaleY);
  }
  if (layout.captionHeight !== undefined) {
    if (!finite(layout.captionHeight) || layout.captionHeight <= 0) return fail("captionHeight must be positive");
    reserved = Math.max(reserved, layout.captionHeight);
  }
  return reserved;
}

/** Resolve one stable readable position without altering the spoken track. */
export function resolveOpeningHook(hook: OpeningHookSpec, layout: OpeningHookLayout): ResolvedOpeningHook {
  if (!hook || typeof hook !== "object" || typeof hook.text !== "string" || !hook.text.trim()) return fail("text must be a nonempty string");
  if (Array.from(hook.text).length > 160 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(hook.text)) return fail("text must contain at most 160 characters and no control characters");
  if (![layout.width, layout.height].every((n) => finite(n) && n > 0)) return fail("frame width and height must be positive");
  if (layout.language !== undefined && (typeof layout.language !== "string" || !layout.language.trim())) return fail("language must be a nonempty language tag");
  const safeZone = layout.safeZone ?? "instagram-reels";
  if (!SAFE_ZONE_PRESETS.includes(safeZone)) return fail("safeZone is not a preset");
  const timing = interval(hook);
  validateOpeningHookTrack(hook, layout.captions ?? []);
  const z = safeZoneFor(safeZone, layout.width, layout.height);
  const band = fullWidthBand(z, layout.width);
  const scale = Math.min(layout.width / 1080, layout.height / 1920);
  const gap = 24 * scale;
  const baseline = layout.captionBaselineY ?? 1000 * layout.height / 1920;
  if (!finite(baseline) || baseline <= 0 || baseline > layout.height) return fail("captionBaselineY must lie inside the frame");
  const captionHeight = captionHeightFor(timing, layout, band.width);
  const captionRect = { left: 0, top: baseline - captionHeight, width: layout.width, height: captionHeight + gap };
  if (hook.avoidRects !== undefined && (!Array.isArray(hook.avoidRects) || hook.avoidRects.length > 64)) return fail("avoidRects must be an array of at most 64 measured rectangles");
  const avoided = (hook.avoidRects ?? []).map((value, index) => {
    const r = rectangle(value, `avoidRects[${index}]`);
    return { left: r.left - gap, top: r.top - gap, width: r.width + 2 * gap, height: r.height + 2 * gap };
  });
  const obstacles = [captionRect, ...avoided];
  if (z.railTop < z.bottom) obstacles.push({ left: z.railLeft, top: z.railTop, width: layout.width - z.railLeft, height: layout.height - z.railTop });
  obstacles.sort((a, b) => a.top - b.top || a.left - b.left || a.width - b.width || a.height - b.height);
  const base = { left: z.left, top: z.top, width: z.right - z.left, height: z.bottom - z.top };
  const explicit = hook.placement !== undefined && hook.placement !== "auto";
  const candidates = explicit ? [rectangle(hook.placement, "placement")] : freeRegions(base, obstacles);
  if (explicit && (!contains(base, candidates[0]) || obstacles.some((obstacle) => overlaps(obstacle, candidates[0])))) {
    return fail("placement overlaps platform UI, the caption reservation or a measured protected region");
  }
  const fits = candidates.flatMap((rect) => {
    const fitted = fit(hook.text, rect, scale, layout.language);
    return fitted ? [{ rect, ...fitted }] : [];
  }).sort((a, b) => {
    const aboveA = bottom(a.rect) <= captionRect.top ? 0 : 1;
    const aboveB = bottom(b.rect) <= captionRect.top ? 0 : 1;
    return aboveA - aboveB || b.fontSize - a.fontSize || a.rect.top - b.rect.top || b.rect.width - a.rect.width || a.rect.left - b.rect.left;
  });
  if (!fits.length) return fail("no readable slot fits at 64 reference pixels within three lines; reframe the footage, use an opening cover, or shorten the headline");
  const selected = fits[0];
  const color = hook.color ?? "#FFFFFF";
  const backgroundColor = hook.backgroundColor ?? "#15191F";
  if (![color, backgroundColor].every((value) => typeof value === "string" && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value))) return fail("color and backgroundColor must use #RRGGBB or #RRGGBBAA");
  return {
    text: hook.text, ...timing,
    rect: explicit ? selected.rect : { ...selected.rect, height: selected.height },
    captionRect,
    fontSize: selected.fontSize, lines: selected.lines, padding: selected.padding,
    color, backgroundColor,
  };
}
