import React from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import { ease } from "../lib/easeWizz";
import { typewriterFace } from "../lib/fonts";
import { rng, typeText, TypeOptions } from "../lib/typewriter";
import { resolveAsset } from "../lib/resolveAsset";

/**
 * B-roll / title: words typed on paper by a typewriter. Letters strike on a fixed grid (a real typewriter advances
 * the same amount for every key), each a little off its baseline, tilted and inked unevenly; the carriage moves so
 * the strike point stays put, the paper jolts on every key and feeds up on a carriage return. Optional marks after
 * the typing: a marker swipe, an underline or a strike-through over part of a line.
 *
 * Sound: lib/brollSfx.ts → typewriterCues(typeText(lines, opts)) — one key sound per strike, a different one for
 * the space bar and the carriage return, from the user's catalogue.
 */
export interface TypeMark {
  atS: number;
  line: number;
  from: number; // first character (column)
  to: number; // last character, inclusive
  kind?: "marker" | "underline" | "strike";
  color?: string;
}

export interface TypewriterProps extends TypeOptions {
  lines: string[];
  fontPx?: number; // letter size (default 9% of the frame width)
  marks?: TypeMark[];
  paper?: string;
  ink?: string;
  machineSrc?: string; // optional picture of the typewriter's front, drawn over the bottom edge
  follow?: boolean; // keep the strike point fixed and move the carriage (default true)
}

const NOISE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.3 0 0 0 0 0.22 0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

export const Typewriter: React.FC<TypewriterProps> = ({
  lines,
  fontPx,
  marks = [],
  paper = "#ece4d2",
  ink = "#1f1b16",
  machineSrc,
  follow = true,
  ...opts
}) => {
  const f = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const t = f / fps;
  const face = typewriterFace();
  const size = fontPx ?? width * 0.09;
  const adv = size * 0.62; // grid advance per character
  const lead = size * 1.45; // line feed
  const typed = typeText(lines, opts);

  // where the carriage is: the last strike (or the start of the next line after a return)
  const done = typed.strikes.filter((s) => s.atS <= t);
  const last = done[done.length - 1];
  const ret = typed.returns.filter((r) => r.atS <= t).pop();
  let line = last ? last.line : 0;
  let col = last ? last.col + 1 : 0;
  let moveP = 1;
  if (ret && (!last || ret.atS > last.atS)) {
    // between a carriage return and the next strike: slide back to column 0 and feed one line
    moveP = ease("expoOut", (t - ret.atS) / 0.45);
    const fromCol = (typed.strikes.filter((s) => s.line === ret.line).pop()?.col ?? 0) + 1;
    col = fromCol * (1 - moveP);
    line = ret.line + moveP;
  }
  const longest = Math.max(...lines.map((l) => l.length));
  const caretX = follow ? width / 2 : width / 2 - (longest * adv) / 2 + col * adv;
  // when the typing is done the carriage glides so the whole text sits centred (the AE opener's end frame)
  const centred = width / 2 - (longest * adv) / 2;
  const settle = ease("inOut", (t - typed.endS - 0.35) / 0.7);
  const originX = (caretX - col * adv) * (1 - settle) + centred * settle; // x of column 0
  const strikeY = height * 0.6;
  const baseY = strikeY - line * lead; // the strike line stays put; the paper feeds up

  // a jolt on each strike (2 frames), a slow push over the whole shot, a light flicker
  const sinceStrike = last ? t - last.atS : 9;
  const jolt = sinceStrike < 2 / fps ? 1 - sinceStrike * fps * 0.5 : 0;
  const push = 1 + 0.06 * ease("inOut", t / (durationInFrames / fps));
  const flicker = 1 + (rng(f + 1)() - 0.5) * 0.04;

  return (
    <AbsoluteFill style={{ background: "#16120e", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${push}) translateY(${jolt * size * 0.03}px)`, filter: `brightness(${flicker})` }}>
        <AbsoluteFill style={{ background: paper }} />
        <AbsoluteFill style={{ backgroundImage: NOISE, opacity: 0.55, mixBlendMode: "multiply" }} />
        {typed.strikes
          .filter((s) => s.atS <= t && s.ch !== " ")
          .map((s, i) => {
            const age = t - s.atS;
            const hit = age < 2 / fps ? 1.14 : 1;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: originX + (s.col + s.dx) * adv,
                  top: baseY + (s.line + s.dy) * lead - size * 0.8,
                  width: adv,
                  textAlign: "center",
                  fontFamily: face.fontFamily,
                  fontSize: size,
                  lineHeight: 1,
                  color: ink,
                  opacity: s.ink,
                  transform: `rotate(${s.rot}deg) scale(${hit})`,
                  textShadow: `0 0 ${size * 0.02}px ${ink}`,
                }}
              >
                {s.ch}
              </div>
            );
          })}
        {marks.map((m, i) => {
          const p = ease("out", (t - m.atS) / 0.4);
          if (p <= 0) return null;
          const x = originX + m.from * adv;
          const w = (m.to - m.from + 1) * adv * p;
          const y = baseY + m.line * lead;
          const kind = m.kind ?? "marker";
          const color = m.color ?? (kind === "marker" ? "rgba(232, 60, 50, 0.38)" : "#c4302b");
          if (kind === "marker")
            return <div key={i} style={{ position: "absolute", left: x - adv * 0.1, top: y - size * 0.85, width: w + adv * 0.2, height: size * 1.05, background: color, mixBlendMode: "multiply", transform: "rotate(-0.6deg)", borderRadius: size * 0.08 }} />;
          const top = kind === "strike" ? y - size * 0.32 : y + size * 0.14;
          return <div key={i} style={{ position: "absolute", left: x, top, width: w, height: Math.max(3, size * 0.06), background: color, borderRadius: size * 0.04, transform: "rotate(-0.5deg)" }} />;
        })}
        {/* the platen roller under the paper, and the type guide at the strike point */}
        <div style={{ position: "absolute", left: 0, right: 0, top: strikeY + size * 0.55, height: height, background: "linear-gradient(180deg, #2b2621 0%, #0f0d0b 18%, #1d1915 40%, #070605 100%)" }} />
        <div style={{ position: "absolute", left: width / 2 - adv * 0.9, top: strikeY + size * 0.28, width: adv * 1.8, height: size * 0.5, background: "linear-gradient(180deg, #8e8a83, #3b3833)", clipPath: "polygon(0 0, 38% 0, 50% 45%, 62% 0, 100% 0, 88% 100%, 12% 100%)" }} />
        {machineSrc ? <Img src={resolveAsset(machineSrc)} style={{ position: "absolute", left: 0, bottom: 0, width }} /> : null}
      </AbsoluteFill>
      {/* lens vignette */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 70% at 50% 45%, transparent 55%, rgba(10,6,2,0.65) 100%)" }} />
    </AbsoluteFill>
  );
};
