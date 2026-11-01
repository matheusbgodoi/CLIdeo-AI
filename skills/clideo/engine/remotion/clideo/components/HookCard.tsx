import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { EditorialWord } from "../lib/segmentation";
import { SerifFace } from "../lib/fonts";
import { LEGACY_PALETTES, englishName } from "../lib/legacyNames";

/**
 * Hook captions — the "diferentonas" CRIAs templates that put one keyword on
 * stage with its own face and colour. One HookSpec = one card.
 *
 * - glow  (Texto 98/100/101): small words spread across the keyword's width;
 *   the keyword is a colour gradient with bloom over a grainy spotlight, and
 *   enters grey before turning to colour.
 * - caps  (Texto 80): UPPERCASE bold that draws as an outline then fills,
 *   small oblique caps spread underneath, a serif accent sliced in by a glitch.
 * - serif (Texto 96): a single giant serif-italic word, optionally tinted.
 * - swap  (Texto 26): a giant serif word, tiny words tucked on its top-right
 *   corner and a word underneath that is replaced on every spoken word.
 *
 * The keyword is the word with `emphasis: "hero"`; in `caps` the serif accent is
 * `emphasis: "serif"`. Words before the keyword sit above it, words after sit
 * below it (`slot` overrides).
 */

export type HookStyle = "glow" | "caps" | "serif" | "swap";
export type HookPalette = "violet" | "red" | "mint" | "gold" | "orange" | "white";
export type HookSlot = "above" | "below" | "swap";

export type HookWord = EditorialWord & { slot?: HookSlot };

export type HookSpec = {
  style: HookStyle;
  words: HookWord[];
  palette?: HookPalette;
};


// [top, bottom] of the keyword's vertical gradient, then the bloom colour.
const PALETTES: Record<HookPalette, [string, string, string]> = {
  violet: ["#EDE4FF", "#8B5CF6", "#A78BFA"],
  red: ["#FFE1E6", "#E11D48", "#FB7185"],
  mint: ["#F2FFF9", "#7FE8C5", "#6EE7B7"],
  gold: ["#FFE48A", "#F5A300", "#FBBF24"],
  orange: ["#FFE3D6", "#D97757", "#E8825F"], // Claude terracotta
  white: ["#FFFFFF", "#E5E5E5", "#FFFFFF"],
};

const ENTER_SECONDS = 0.26;
const KEYWORD_ENTER_SECONDS = 0.42;
const EXIT_SECONDS = 0.16;
// Average glyph advance in em, used to fit the keyword to the frame.
const SANS_ADVANCE = 0.58;
const SERIF_ADVANCE = 0.5;

// background-clip:text only paints inside the element's box; with a tight
// line-height that box cuts descenders ("g") and accents ("Ú"). Pad it and
// pull the layout back so spacing is unchanged.
const GRADIENT_BLEED: React.CSSProperties = { padding: "0.14em 0.06em", margin: "-0.14em -0.06em" };

const ramp = (frame: number, startFrame: number, frames: number) =>
  interpolate(frame, [startFrame, startFrame + frames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'>" +
  "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter>" +
  "<rect width='100%' height='100%' filter='url(%23n)' opacity='0.55'/></svg>\")";

type Placed = { word: HookWord; index: number };

const splitSlots = (words: HookWord[]) => {
  let keyword = words.findIndex((w) => w.emphasis === "hero");
  if (keyword < 0) keyword = words.length - 1;
  const slotOf = (w: HookWord, i: number): HookSlot => w.slot ?? (i < keyword ? "above" : "below");
  const pick = (slot: HookSlot) =>
    words.map((word, index) => ({ word, index })).filter(({ word, index }) => index !== keyword && slotOf(word, index) === slot);
  return { keyword, above: pick("above"), below: pick("below"), swap: pick("swap") };
};

export const HookCard: React.FC<{
  spec: HookSpec;
  serif: SerifFace;
  sansFont: string;
  centerY: number;
  // when set, the card's bottom edge sits here (anchored caption layout) instead of centring on centerY
  bottomY?: number;
  maxWidth: number;
  keywordSize: number;
  exitFrame: number;
}> = ({ spec, serif, sansFont, centerY, bottomY, maxWidth, keywordSize, exitFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const startMs = spec.words[0].startMs;
  const localStart = (w: HookWord) => ((w.startMs - startMs) / 1000) * fps;
  const enter = (w: HookWord, seconds = ENTER_SECONDS) => ramp(frame, localStart(w), Math.round(seconds * fps));

  const { keyword, above, below, swap } = splitSlots(spec.words);
  const palette = englishName(spec.palette, LEGACY_PALETTES);
  const key = spec.words[keyword];
  const [top, bottom, bloom] = PALETTES[palette ?? (spec.style === "serif" ? "gold" : "violet")];
  const serifKeyword = spec.style === "serif" || spec.style === "swap";
  const keyText = spec.style === "caps" ? key.word.toUpperCase() : key.word;
  const advance = serifKeyword ? SERIF_ADVANCE : SANS_ADVANCE;
  const scale = spec.style === "caps" ? 0.8 : serifKeyword ? 1.25 : 1;
  const K = Math.min(keywordSize * scale, maxWidth / (keyText.length * advance));
  const kp = enter(key, KEYWORD_ENTER_SECONDS);
  const exit = interpolate(frame, [exitFrame - Math.round(EXIT_SECONDS * fps), exitFrame], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const small = (placed: Placed, size: number, extra: React.CSSProperties = {}) => {
    const p = enter(placed.word);
    return (
      <span
        key={placed.index}
        style={{
          display: "inline-block",
          whiteSpace: "nowrap",
          fontFamily: sansFont,
          fontSize: size,
          fontWeight: 400,
          letterSpacing: "-0.01em",
          lineHeight: 1,
          color: "#FFFFFF",
          opacity: p,
          filter: p < 1 ? `blur(${(1 - p) * size * 0.15}px)` : undefined,
          transform: `translateY(${(1 - p) * size * 0.4}px)`,
          ...extra,
        }}
      >
        {spec.style === "caps" ? placed.word.word.toUpperCase() : placed.word.word}
      </span>
    );
  };

  // Small words spread across the keyword's width, at most 4 per row.
  const SPREAD_MAX = 4;
  const spreadRow = (placed: Placed[], size: number, extra: React.CSSProperties = {}) => {
    if (!placed.length) return null;
    const rows: Placed[][] = [];
    for (let i = 0; i < placed.length; i += SPREAD_MAX) rows.push(placed.slice(i, i + SPREAD_MAX));
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: size * 0.18 }}>
        {rows.map((row, r) => (
          <div key={r} style={{ display: "flex", justifyContent: row.length > 1 ? "space-between" : "center", gap: size * 0.4 }}>
            {row.map((p) => small(p, size, extra))}
          </div>
        ))}
      </div>
    );
  };

  const keywordStyle: React.CSSProperties = {
    display: "block",
    whiteSpace: "nowrap",
    fontSize: K,
    lineHeight: 0.9,
    textAlign: "center",
  };

  let keywordNode: React.ReactNode;
  if (spec.style === "glow") {
    keywordNode = (
      <span
        style={{
          ...keywordStyle,
          fontFamily: sansFont,
          fontWeight: 700,
          letterSpacing: "-0.045em",
          ...GRADIENT_BLEED,
          backgroundImage: `linear-gradient(180deg, ${top} 18%, ${bottom} 82%)`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          opacity: kp,
          transform: `scale(${1.06 - 0.06 * kp})`,
          filter:
            `grayscale(${1 - kp}) blur(${(1 - kp) * K * 0.06}px) ` +
            `drop-shadow(0 0 ${K * 0.08}px ${bloom}${Math.round(kp * 140).toString(16).padStart(2, "0")}) ` +
            `drop-shadow(0 0 ${K * 0.3}px ${bloom}${Math.round(kp * 70).toString(16).padStart(2, "0")})`,
        }}
      >
        {keyText}
      </span>
    );
  } else if (spec.style === "caps") {
    const fill = interpolate(kp, [0.45, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    keywordNode = (
      <span
        style={{
          ...keywordStyle,
          fontFamily: sansFont,
          fontWeight: 700,
          letterSpacing: "-0.015em",
          color: `rgba(255,255,255,${fill})`,
          WebkitTextStroke: `${Math.max(1, K * 0.012)}px rgba(255,255,255,${Math.min(1, kp * 2.5)})`,
        }}
      >
        {keyText}
      </span>
    );
  } else {
    const tinted = spec.style === "serif" && palette !== "white";
    keywordNode = (
      <span
        style={{
          ...keywordStyle,
          fontFamily: serif.fontFamily,
          fontWeight: serif.fontWeight,
          fontStyle: "italic",
          letterSpacing: "-0.03em",
          lineHeight: 0.85,
          ...(tinted
            ? {
                ...GRADIENT_BLEED,
                backgroundImage: `linear-gradient(180deg, ${top} 20%, ${bottom} 80%)`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }
            : { color: "#FFFFFF" }),
          opacity: kp,
          filter: kp < 1 ? `blur(${(1 - kp) * K * 0.05}px) saturate(${kp})` : undefined,
          transform: `translateY(${(1 - kp) * K * 0.12}px)`,
        }}
      >
        {keyText}
      </span>
    );
  }

  // caps: the serif accent is sliced in with a horizontal glitch.
  const accentIndex = spec.style === "caps" ? below.findIndex((b) => b.word.emphasis === "serif") : -1;
  const capsSmall = accentIndex >= 0 ? below.slice(0, accentIndex) : below;
  const capsTail = accentIndex >= 0 ? below.slice(accentIndex + 1) : [];
  const accentNode = (() => {
    if (accentIndex < 0) return null;
    const placed = below[accentIndex];
    const p = enter(placed.word, KEYWORD_ENTER_SECONDS);
    const size = K * 0.62;
    const bands: Array<[number, number, number]> = [
      [0, 34, -0.22],
      [34, 66, 0.16],
      [66, 100, -0.08],
    ];
    return (
      <div style={{ position: "relative", alignSelf: "flex-end", marginRight: K * 0.05 }}>
        {bands.map(([from, to, shift], b) => (
          <span
            key={b}
            style={{
              position: b === 0 ? "relative" : "absolute",
              left: 0,
              top: 0,
              display: "block",
              whiteSpace: "nowrap",
              fontFamily: serif.fontFamily,
              fontWeight: serif.fontWeight,
              fontStyle: "italic",
              fontSize: size,
              lineHeight: 0.95,
              letterSpacing: "-0.02em",
              color: "#FFFFFF",
              opacity: p > 0 ? Math.min(1, p * 3) : 0,
              clipPath: `inset(${from}% 0 ${100 - to}% 0)`,
              transform: `translateX(${(1 - p) * shift * size}px)`,
            }}
          >
            {placed.word.word.toUpperCase()}
          </span>
        ))}
      </div>
    );
  })();

  // swap: only the latest spoken swap word is on screen.
  const currentSwap = [...swap].reverse().find((s) => frame >= localStart(s.word));

  const spotlight =
    spec.style === "glow" ? (
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: K * 6,
          height: K * 3.2,
          transform: "translate(-50%, -50%)",
          opacity: kp,
          background: "radial-gradient(ellipse at center, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.035) 38%, rgba(255,255,255,0) 68%)",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: GRAIN,
            mixBlendMode: "screen",
            opacity: 0.16,
            WebkitMaskImage: "radial-gradient(ellipse at center, black 0%, transparent 65%)",
            maskImage: "radial-gradient(ellipse at center, black 0%, transparent 65%)",
          }}
        />
      </div>
    ) : null;

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: bottomY ?? centerY,
          transform: bottomY === undefined ? "translate(-50%, -50%)" : "translate(-50%, -100%)",
          display: "flex",
          justifyContent: "center",
        }}
      >
        {spotlight}
        <div style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "stretch" }}>
          {spec.style === "swap" ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", marginBottom: -K * 0.08, marginRight: -K * 0.02, gap: 0 }}>
              {above.map((p) => small(p, K * 0.13, { fontWeight: 700, lineHeight: 0.85 }))}
            </div>
          ) : (
            spreadRow(above, K * (spec.style === "glow" ? 0.27 : 0.2), { marginBottom: K * 0.02 })
          )}
          {keywordNode}
          {spec.style === "caps" ? (
            <>
              <div style={{ height: K * 0.12 }} />
              {spreadRow(capsSmall, K * 0.21, { fontStyle: "oblique", fontFamily: sansFont })}
              {accentNode}
              {capsTail.length ? (
                <div style={{ alignSelf: "flex-end", marginRight: K * 0.2 }}>{capsTail.map((p) => small(p, K * 0.14))}</div>
              ) : null}
            </>
          ) : spec.style === "swap" ? (
            <div style={{ display: "flex", justifyContent: "center", height: K * 0.3, marginTop: K * 0.06 }}>
              {currentSwap ? small(currentSwap, K * 0.2, { fontWeight: 700 }) : null}
            </div>
          ) : below.length ? (
            <div style={{ display: "flex", justifyContent: "flex-end", gap: K * 0.08, marginTop: K * 0.04, marginRight: K * 0.08 }}>
              {below.map((p) => small(p, K * 0.2))}
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
