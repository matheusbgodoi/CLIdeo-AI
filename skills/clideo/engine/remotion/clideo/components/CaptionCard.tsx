import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { EditorialCaption, WordRole } from "../lib/segmentation";
import { SerifFace } from "../lib/fonts";

/**
 * One caption card in the CRIAs Captions style.
 *
 * - "editorial": stacked block, one hero word, small connectors, optional
 *   serif-italic accent, rows cascading to the right with tight overlap
 *   (CRIAs "Texto NN" templates).
 * - "simple": one clean line, uniform weight (the CRIAs "Simples" templates).
 *
 * Every word enters on its own spoken timestamp: fade + blur-to-sharp + a short
 * slide from `enterFrom`. Timing between cards is decided by the caption track.
 */

export type EnterFrom = "bottom" | "top" | "left" | "right";


const ROLE_SCALE: Record<WordRole, number> = {
  hero: 1,
  serif: 1.08,
  content: 0.52,
  connector: 0.34,
};
const ROLE_WEIGHT: Record<WordRole, number> = {
  hero: 700,
  serif: 400,
  content: 700,
  connector: 500,
};
const ROLE_TRACKING: Record<WordRole, string> = {
  hero: "-0.045em",
  serif: "-0.02em",
  content: "-0.03em",
  connector: "-0.01em",
};
const DIRECTION: Record<EnterFrom, [number, number]> = {
  bottom: [0, 1],
  top: [0, -1],
  left: [-1, 0],
  right: [1, 0],
};
const SIMPLE_SCALE = 0.44; // running captions sit well below hero size
const ENTER_SECONDS = 0.24;
const EXIT_SECONDS = 0.14;
const CASCADE_STEP = 0.24; // row offset in hero-size units
const MAX_BLOCK_WIDTH = 0.84; // of frame width
const CHAR_WIDTH = 0.5; // average glyph advance in em, tight-tracked Helvetica
const ROW_HEIGHT = 0.8; // line-height of editorial rows

/** Where a card sits: centred on `y`, or with its bottom edge on `y`. */
export interface CardPlacement {
  y: number;
  align: "center" | "bottom";
  maxWidth: number;
  maxHeight: number;
}

const cascadeUnits = (rowCount: number) => CASCADE_STEP * Math.min(1, 3 / rowCount);

/**
 * Largest hero size (<= maxHeroSize) whose block fits the placement box:
 * widest row plus its staircase offset, and the stacked row heights.
 */
const fitHeroSize = (caption: EditorialCaption, maxHeroSize: number, maxWidth: number, maxHeight: number) => {
  const middle = (caption.rows.length - 1) / 2;
  const step = cascadeUnits(caption.rows.length);
  const widthUnits = Math.max(
    ...caption.rows.map((row, r) => {
      const text = row.reduce((sum, i) => {
        const w = caption.words[i];
        return sum + (w.word.length * CHAR_WIDTH + 0.1) * ROLE_SCALE[w.role];
      }, 0);
      return text + 2 * Math.abs(r - middle) * step;
    })
  );
  const heightUnits = caption.rows.reduce(
    (sum, row) => sum + ROW_HEIGHT * Math.max(...row.map((i) => ROLE_SCALE[caption.words[i].role])),
    0
  );
  return Math.min(maxHeroSize, maxWidth / widthUnits, maxHeight / heightUnits);
};

const progressFor = (frame: number, startFrame: number, enterFrames: number) =>
  interpolate(frame, [startFrame, startFrame + enterFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

export const CaptionCard: React.FC<{
  caption: EditorialCaption;
  variant: "editorial" | "simple";
  enterFrom: EnterFrom;
  heroSize: number;
  color: string;
  serif: SerifFace;
  sansFont: string;
  placement: CardPlacement;
  shadow: boolean;
  /** "outline": a thin dark outline under the fill + a denser shadow, so white words read on white paper panels too. */
  contrast?: "soft" | "outline";
  exitFrame: number | null;
  // When the card appeared, if later than its first word (words already
  // spoken are shown at once).
  originMs?: number;
  /** Legacy: let the whole block drift into place while it fills. Off by default (fixed caption place). */
  settle?: boolean;
}> = ({ caption, variant, enterFrom, heroSize: maxHeroSize, color, serif, sansFont, placement, shadow, contrast = "soft", exitFrame, originMs, settle = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const heroSize =
    variant === "editorial"
      ? fitHeroSize(caption, maxHeroSize, placement.maxWidth, placement.maxHeight)
      : maxHeroSize;
  const enterFrames = Math.max(1, Math.round(ENTER_SECONDS * fps));
  const [dx, dy] = DIRECTION[enterFrom];

  const progress = caption.words.map((w) =>
    progressFor(frame, ((w.startMs - (originMs ?? caption.startMs)) / 1000) * fps, enterFrames)
  );
  const revealed = progress.reduce((a, b) => a + b, 0) / progress.length;
  // Fixed place (Matheus, 2026-11-04): the card never moves as it fills; only each word rises into its slot.
  // The old MOGRT-style settle (the whole line climbing a little with every word) stays available via `settle`.
  const drift = settle ? (1 - revealed) * heroSize * 0.22 : 0;
  const exitOpacity =
    exitFrame === null
      ? 1
      : interpolate(frame, [exitFrame - Math.round(EXIT_SECONDS * fps), exitFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  const OUTLINE_SHADOW =
    "0 0 0.035em rgba(0,0,0,0.85), 0 0.05em 0.02em rgba(0,0,0,0.55), 0 0.06em 0.28em rgba(0,0,0,0.6)";
  const renderWord = (index: number) => {
    const w = caption.words[index];
    const role: WordRole = variant === "simple" ? "content" : w.role;
    const size = variant === "simple" ? heroSize * SIMPLE_SCALE : heroSize * ROLE_SCALE[role];
    const p = progress[index];
    const travel = (1 - p) * size * 0.35;
    const isSerif = role === "serif";
    return (
      <span
        key={index}
        style={{
          display: "inline-block",
          whiteSpace: "nowrap",
          fontFamily: isSerif ? serif.fontFamily : sansFont,
          fontStyle: isSerif ? "italic" : "normal",
          fontWeight: isSerif ? serif.fontWeight : ROLE_WEIGHT[role],
          fontSize: size,
          letterSpacing: ROLE_TRACKING[role],
          lineHeight: variant === "simple" ? 1.05 : ROW_HEIGHT,
          color: w.color ?? color,
          opacity: p,
          filter: p < 1 ? `blur(${(1 - p) * size * 0.12}px)` : undefined,
          transform: `translate(${dx * travel}px, ${dy * travel}px) scale(${role === "hero" ? 1.1 - 0.1 * p : 1})`,
          textShadow: !shadow ? undefined : contrast === "outline" ? OUTLINE_SHADOW : "0 0.04em 0.2em rgba(0,0,0,0.35)",
          WebkitTextStroke: shadow && contrast === "outline" ? "0.045em rgba(8,8,12,0.9)" : undefined,
          paintOrder: shadow && contrast === "outline" ? "stroke fill" : undefined,
        }}
      >
        {w.word}
      </span>
    );
  };

  const rows = variant === "simple" ? [caption.words.map((_, i) => i)] : caption.rows;
  const middle = (rows.length - 1) / 2;
  // Tall stacks cascade less so the staircase stays inside the frame.
  const cascade = cascadeUnits(rows.length) * heroSize;
  const alignShift = placement.align === "center" ? "-50%" : "-100%";

  return (
    <AbsoluteFill style={{ opacity: exitOpacity }}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          width: placement.maxWidth,
          marginLeft: -placement.maxWidth / 2,
          top: placement.y,
          transform: `translate(${dx * drift}px, calc(${alignShift} + ${dy * drift}px))`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {rows.map((row, r) => (
          <div
            key={r}
            style={{
              display: "flex",
              flexWrap: variant === "simple" ? "wrap" : "nowrap",
              justifyContent: "center",
              alignItems: "baseline",
              columnGap: heroSize * (variant === "simple" ? 0.13 : 0.1),

              transform:
                variant === "editorial" ? `translateX(${(r - middle) * cascade}px)` : undefined,
            }}
          >
            {row.map(renderWord)}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
