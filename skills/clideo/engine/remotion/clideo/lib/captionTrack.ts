/**
 * Caption track plan — Matheus's caption grammar for a reel:
 *
 *   hook (colour, keyword on stage) -> simple (running captions)
 *   -> editorial on impactful lines -> simple -> cta (always editorial)
 *
 * The plan is a list of blocks in spoken order. Each block chooses a mode;
 * this module turns it into one non-overlapping timeline of cards.
 */
import type { HookPalette, HookSpec, HookStyle, HookWord } from "../components/HookCard";
import {
  EDITORIAL_SEGMENT_CONFIG,
  EditorialCaption,
  SIMPLE_SEGMENT_CONFIG,
  segmentEditorialCaptions,
} from "./segmentation";
import { LEGACY_MODES, englishName } from "./legacyNames";

export { hasWordLists } from "./language";

export type CaptionMode = "hook" | "simple" | "editorial" | "cta";

export type CaptionBlock = {
  mode: CaptionMode;
  words: HookWord[];
  // hook only
  style?: HookStyle;
  palette?: HookPalette;
  // editorial/cta: colour for the hero and serif words (e.g. brand yellow)
  accentColor?: string;
  // BCP-47 tag of the spoken language ("pt-BR", "en-US"); picks the connector lists
  language?: string;
};

// startMs: first spoken word (origin for word animations).
// showStartMs: when the card appears (later than startMs when the previous
// card's minimum hold pushed it; words already spoken appear at once).
type CardTiming = { startMs: number; showStartMs: number; endMs: number; cutToNext: boolean };

// Minimum time on screen so a hook or an impact line can be read.
export const HOOK_HOLD_AFTER_KEYWORD_MS = 1200;
export const EDITORIAL_HOLD_AFTER_LAST_WORD_MS = 350;
const MIN_CARD_MS = 400;

export type TrackCard =
  | (CardTiming & { kind: "hook"; spec: HookSpec })
  | (CardTiming & {
      kind: "caption";
      mode: Exclude<CaptionMode, "hook">;
      variant: "simple" | "editorial";
      caption: EditorialCaption;
    });

type Untimed =
  | { kind: "hook"; startMs: number; naturalEndMs: number; minEndMs: number; spec: HookSpec }
  | {
      kind: "caption";
      startMs: number;
      naturalEndMs: number;
      minEndMs: number;
      mode: Exclude<CaptionMode, "hook">;
      variant: "simple" | "editorial";
      caption: EditorialCaption;
    };

const withAccent = (caption: EditorialCaption, accentColor?: string): EditorialCaption =>
  accentColor
    ? {
        ...caption,
        words: caption.words.map((w) =>
          w.role === "hero" || w.role === "serif" ? { ...w, color: w.color ?? accentColor } : w
        ),
      }
    : caption;

const blockCards = (rawBlock: CaptionBlock, tailPadMs: number): Untimed[] => {
  const block: CaptionBlock = {
    ...rawBlock,
    mode: englishName(rawBlock.mode, LEGACY_MODES) as CaptionMode,
  };
  const words = block.words.filter((w) => w.word.trim());
  if (!words.length) return [];
  if (block.mode === "hook") {
    const spec: HookSpec = { style: block.style ?? "glow", palette: block.palette, words };
    const keyword = words.find((w) => w.emphasis === "hero") ?? words[words.length - 1];
    const minEndMs = keyword.startMs + HOOK_HOLD_AFTER_KEYWORD_MS;
    const naturalEndMs = Math.max(words[words.length - 1].endMs + tailPadMs, minEndMs);
    return [{ kind: "hook", startMs: words[0].startMs, naturalEndMs, minEndMs, spec }];
  }
  const variant = block.mode === "simple" ? "simple" : "editorial";
  const preset = variant === "simple" ? SIMPLE_SEGMENT_CONFIG : EDITORIAL_SEGMENT_CONFIG;
  return segmentEditorialCaptions(words, {}, preset, block.language).map((caption) => ({
    kind: "caption" as const,
    startMs: caption.startMs,
    naturalEndMs: caption.endMs + tailPadMs,
    minEndMs: variant === "editorial" ? caption.endMs + EDITORIAL_HOLD_AFTER_LAST_WORD_MS : caption.startMs,
    mode: block.mode as Exclude<CaptionMode, "hook">,
    variant,
    caption: withAccent(caption, block.accentColor),
  }));
};

/**
 * One timeline for the whole plan: a card holds until the next card appears
 * (hard cut) or until its own tail pad ends (then it fades out). A hook or
 * editorial card keeps the screen for its minimum hold, delaying the next
 * card. Never two cards on screen at once.
 */
export const buildCaptionTrack = (blocks: CaptionBlock[], tailPadMs = 600): TrackCard[] => {
  const cards = blocks.flatMap((b) => blockCards(b, tailPadMs)).sort((a, b) => a.startMs - b.startMs);
  const showStarts: number[] = [];
  cards.forEach((card, i) => {
    const previousMinEnd = i > 0 ? cards[i - 1].minEndMs : -Infinity;
    showStarts.push(Math.max(card.startMs, previousMinEnd, i > 0 ? showStarts[i - 1] + MIN_CARD_MS : -Infinity));
  });
  return cards.map((card, i) => {
    const showStartMs = showStarts[i];
    const nextShow = showStarts[i + 1];
    const naturalEnd = Math.max(card.naturalEndMs, showStartMs + MIN_CARD_MS);
    const cutToNext = nextShow !== undefined && nextShow <= naturalEnd;
    const { naturalEndMs, minEndMs, ...rest } = card;
    return { ...rest, showStartMs, endMs: cutToNext ? nextShow : naturalEnd, cutToNext } as TrackCard;
  });
};
