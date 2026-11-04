import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DISPLAY, displayFonts } from "../lib/displayFonts";

/**
 * Punch captions — the aggressive viral caption look (Matheus, 2026-11-03): big condensed caps (Big Shoulders Black)
 * in white with a thick black outline and a hard drop shadow; highlight words switch to the wide impact face (Akira)
 * in one accent colour; every word pops in on its own timestamp (scale + blur + rise, ease-out-back), the word being
 * spoken stays a touch bigger. Cards are bottom-anchored on one fixed baseline (they grow upwards, never move down).
 * Cards: { start, end, hook?, words: [{ text, start, end, hl }] } in seconds; `hide` windows blank the track
 * (title cards, b-roll alone).
 */
export interface PunchWord {
  text: string;
  start: number;
  end: number;
  hl?: boolean;
}
export interface PunchCard {
  start: number;
  end: number;
  hook?: boolean;
  words: PunchWord[];
}

displayFonts();

const outBack = Easing.bezier(0.34, 1.56, 0.64, 1);
const outExpo = Easing.bezier(0.16, 1, 0.3, 1);

const Word: React.FC<{ w: PunchWord; t: number; size: number; accent: string; hook: boolean }> = ({ w, t, size, accent, hook }) => {
  const k = interpolate(t, [w.start - 0.04, w.start + 0.16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: outBack });
  const o = interpolate(t, [w.start - 0.04, w.start + 0.03], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const blur = interpolate(t, [w.start - 0.04, w.start + 0.1], [8, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: outExpo });
  const speaking = t >= w.start && t < w.end + 0.05;
  const hl = !!w.hl;
  const fs = hl ? size * 0.74 : size;
  const font = hl ? DISPLAY.impact : DISPLAY.condensed;
  const stroke = Math.max(8, fs * (hl ? 0.13 : 0.11));
  const scale = (1.4 - 0.4 * k) * (speaking ? 1.05 : 1);
  const style: React.CSSProperties = {
    fontFamily: font,
    fontSize: fs,
    lineHeight: hl ? 1.18 : 0.98,
    letterSpacing: hl ? "-0.01em" : "0.005em",
    whiteSpace: "nowrap",
  };
  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        margin: `0 ${size * (hl ? 0.3 : 0.14)}px`,
        opacity: o,
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        transform: `translateY(${(1 - k) * size * 0.25}px) scale(${scale}) rotate(${hl ? -2.5 : 0}deg)`,
        transformOrigin: "50% 80%",
        verticalAlign: "bottom",
      }}
    >
      {/* outline + hard shadow layer */}
      <span aria-hidden style={{ ...style, position: "absolute", left: 0, top: 0, color: "#000", WebkitTextStroke: `${stroke}px #000`, textShadow: `0 ${fs * 0.07}px 0 #000, 0 ${fs * 0.1}px ${fs * 0.22}px rgba(0,0,0,0.55)` }}>
        {w.text}
      </span>
      {hl && !hook ? (
        <span aria-hidden style={{ ...style, position: "absolute", left: fs * 0.035, top: fs * 0.05, color: "#0B1E66", WebkitTextStroke: `${stroke * 0.5}px #000` }}>
          {w.text}
        </span>
      ) : null}
      <span style={{ ...style, position: "relative", color: hl ? accent : "#FFFFFF" }}>{w.text}</span>
    </span>
  );
};

export const PunchCaptions: React.FC<{
  cards: PunchCard[];
  hide?: [number, number][];
  baselineY: number;
  accent?: string;
  size?: number;
  hookSize?: number;
  maxWidth?: number;
  showSafeZones?: boolean;
}> = ({ cards, hide = [], baselineY, accent = "#1F5BFF", size = 112, hookSize = 122, maxWidth = 940 }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = frame / fps;
  if (hide.some(([a, b]) => t >= a && t < b)) return null;
  const card = cards.find((c) => t >= c.start && t < c.end);
  if (!card) return null;
  const sz = card.hook ? hookSize : size;
  const cardIn = interpolate(t, [card.start, card.start + 0.12], [0.92, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: outExpo });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: (width - maxWidth) / 2,
          width: maxWidth,
          bottom: 1920 - baselineY,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "flex-end",
          textAlign: "center",
          rowGap: sz * 0.02,
          transform: `scale(${cardIn})`,
          transformOrigin: "50% 100%",
        }}
      >
        {card.words.map((w, i) => (
          <Word key={i} w={w} t={t} size={sz} accent={accent} hook={!!card.hook} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
