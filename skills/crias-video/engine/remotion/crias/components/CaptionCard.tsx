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
 * - "simples": one clean line, uniform weight (CRIAs "Simples Baixo/Cima/...").
 *
 * Every word enters on its own spoken timestamp: fade + blur-to-sharp + a short
 * slide from `enterFrom`. Timing between cards is decided by the caption track.
 */

export type EnterFrom = "baixo" | "cima" | "esquerda" | "direita";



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
  baixo: [0, 1],
  cima: [0, -1],
  esquerda: [-1, 0],
  direita: [1, 0],
};
const SIMPLES_SCALE = 0.44; // running captions sit well below hero size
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
  variant: "editorial" | "simples";
  enterFrom: EnterFrom;
  heroSize: number;
  color: string;
  serif: SerifFace;
  sansFont: string;
  placement: CardPlacement;
  shadow: boolean;
  exitFrame: number | null;
  // When the card appeared, if later than its first word (words already
  // spoken are shown at once).
  originMs?: number;
}> = ({ caption, variant, enterFrom, heroSize: maxHeroSize, color, serif, sansFont, placement, shadow, exitFrame, originMs }) => {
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
  // The block settles while it grows, like the MOGRTs re-centring per word.
  const drift = (1 - revealed) * heroSize * 0.22;
  const exitOpacity =
    exitFrame === null
      ? 1
      : interpolate(frame, [exitFrame - Math.round(EXIT_SECONDS * fps), exitFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  const renderWord = (index: number) => {
    const w = caption.words[index];
    const role: WordRole = variant === "simples" ? "content" : w.role;
    const size = variant === "simples" ? heroSize * SIMPLES_SCALE : heroSize * ROLE_SCALE[role];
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
          lineHeight: variant === "simples" ? 1.05 : ROW_HEIGHT,
          color: w.color ?? color,
          opacity: p,
          filter: p < 1 ? `blur(${(1 - p) * size * 0.12}px)` : undefined,
          transform: `translate(${dx * travel}px, ${dy * travel}px) scale(${role === "hero" ? 1.1 - 0.1 * p : 1})`,
          textShadow: shadow ? "0 0.04em 0.2em rgba(0,0,0,0.35)" : undefined,
        }}
      >
        {w.word}
      </span>
    );
  };

  const rows = variant === "simples" ? [caption.words.map((_, i) => i)] : caption.rows;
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
              flexWrap: variant === "simples" ? "wrap" : "nowrap",
              justifyContent: "center",
              alignItems: "baseline",
              columnGap: heroSize * (variant === "simples" ? 0.13 : 0.1),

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
