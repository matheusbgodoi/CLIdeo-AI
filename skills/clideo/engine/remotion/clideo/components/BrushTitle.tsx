import React from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { SerifFont, serifFace } from "../lib/fonts";

/**
 * A cinematic title painted over the frame: the picture behind blurs and darkens, dry-brush
 * strokes (bristles that run out early, rough edges, splatter) paint across, and the words land
 * one by one in the serif italic (tracking closes, blur clears). Use it for the one phrase that
 * should feel like a title card ("estado da arte"); hide the running captions while it is up.
 * Mount it in a Sequence that spans the phrase; times are seconds from the Sequence start.
 */
export interface BrushStroke {
  d: string; // SVG path in frame pixels (1080x1920)
  width: number;
  color: string;
  atS: number;
  durS: number;
}

export interface BrushWord {
  text: string;
  atS: number; // when the spoken word starts
  size: number;
}

export const DEFAULT_STROKES: BrushStroke[] = [
  { d: "M 70 900 C 260 850, 520 960, 760 880 S 1000 860, 1030 905", width: 190, color: "#7d1712", atS: 0.0, durS: 0.32 },
  { d: "M 120 1010 C 330 990, 600 1040, 980 985", width: 70, color: "#121010", atS: 0.18, durS: 0.28 },
  { d: "M 140 800 C 380 780, 640 815, 900 790", width: 34, color: "#a8251b", atS: 0.26, durS: 0.24 },
];

const ease = Easing.bezier(0.16, 1, 0.3, 1);

export const BrushTitle: React.FC<{
  words: BrushWord[];
  durationS: number;
  top?: number; // y of the first word's top
  strokes?: BrushStroke[];
  splatter?: { count: number; colors: string[]; box: [number, number, number, number] }; // box: x, y, w, h
  serifFont?: SerifFont;
  blurPx?: number;
}> = ({
  words,
  durationS,
  top = 760,
  strokes = DEFAULT_STROKES,
  splatter = { count: 22, colors: ["#121010", "#7d1712", "#7d1712"], box: [80, 760, 920, 330] },
  serifFont = "chamberi",
  blurPx = 22,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const f = (s: number) => Math.round(s * fps);
  const prog = (fromS: number, durS: number, easing = ease) =>
    interpolate(frame, [f(fromS), f(fromS + durS)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
  const serif = serifFace(serifFont);
  const blur = prog(0, 0.25);
  const out = interpolate(frame, [f(durationS) - 5, f(durationS)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const zoom = interpolate(frame, [0, f(durationS)], [1.06, 1]);
  const [sx, sy, sw, sh] = splatter.box;
  const splats = Array.from({ length: splatter.count }, (_, i) => ({
    x: sx + random(`sx${i}`) * sw,
    y: sy + random(`sy${i}`) * sh,
    r: 3 + random(`sr${i}`) ** 2 * 18,
    atS: 0.22 + random(`sa${i}`) * 0.25,
    color: splatter.colors[i % splatter.colors.length],
  }));
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ backdropFilter: `blur(${blurPx * blur}px) brightness(${1 - 0.5 * blur}) saturate(${1 - 0.5 * blur})` }} />
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <svg width={width} height={height} style={{ position: "absolute" }}>
          <defs>
            <filter id="brush-rough" filterUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
              <feTurbulence type="fractalNoise" baseFrequency="0.035 0.22" numOctaves={3} seed={7} />
              <feDisplacementMap in="SourceGraphic" scale={30} />
            </filter>
          </defs>
          {strokes.map((b, i) => {
            const n = Math.max(6, Math.round(b.width / 5)); // bristles
            return (
              <g key={i} filter="url(#brush-rough)">
                {Array.from({ length: n }, (_, k) => {
                  const dy = (k / (n - 1) - 0.5) * b.width;
                  const reach = 0.72 + 0.28 * random(`br${i}${k}`); // dry bristles run out early
                  const p = prog(b.atS + random(`bd${i}${k}`) * 0.06, b.durS, Easing.out(Easing.cubic)) * reach;
                  return (
                    <path key={k} d={b.d} transform={`translate(0 ${dy})`} fill="none" stroke={b.color} strokeWidth={5 + random(`bw${i}${k}`) * (b.width / 9)}
                      strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={0.55 + 0.45 * random(`bo${i}${k}`)} />
                  );
                })}
              </g>
            );
          })}
          {splats.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * prog(s.atS, 0.12)} fill={s.color} opacity={0.9} />
          ))}
        </svg>
        <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", flexDirection: "column", alignItems: "center" }}>
          {words.map((w, i) => {
            const p = prog(w.atS - 0.06, 0.4);
            return (
              <div key={i} style={{ fontFamily: serif.fontFamily, fontStyle: "italic", fontWeight: serif.fontWeight, fontSize: w.size, color: "#fff", lineHeight: 0.95,
                letterSpacing: `${(1 - p) * 0.12}em`, opacity: p, filter: `blur(${(1 - p) * 14}px)`, transform: `translateY(${(1 - p) * 30}px)`, textShadow: "0 8px 40px rgba(0,0,0,0.55)" }}>
                {w.text}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
