import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SerifFont, serifFace } from "../lib/fonts";

/**
 * A title made of weights, for a phrase about how a model works inside ("os pesos", "parâmetros", "neurônios").
 * The frame blurs and a field of small numbers (weights) scrolls over it; on the keyword the numbers fly in and
 * assemble the word, so the word is literally made of weights; a scalpel of light then cuts across it and a few
 * numbers on the incision flip to the accent colour with new values (the edit); the subline lands in the serif
 * italic; the incision flares and the title leaves. Hide the running captions while it is up (it is the caption).
 * Mount it in a Sequence that spans the phrase; times are seconds from the Sequence start. The successor of
 * `BrushTitle` for tech/AI lines (one title card per reel).
 */
export interface ScalpelTitleProps {
  word: string;
  wordAtS: number; // the spoken keyword starts
  sub?: string;
  subAtS?: number;
  cutAtS: number; // the scalpel crosses
  durationS: number;
  accent?: string;
  size?: number; // word cap height in px (font size)
  centerY?: number;
  serifFont?: SerifFont;
  seed?: number;
}

const MONO = "'SF Mono', Menlo, 'Courier New', monospace";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/** Deterministic hash → 0..1. */
const rnd = (i: number, k = 0) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const weightText = (i: number, k: number) => {
  const v = (rnd(i, k) * 2 - 1) * (rnd(i, k + 3) < 0.15 ? 2.4 : 0.9);
  const s = v.toFixed(rnd(i, k + 7) < 0.5 ? 2 : 3);
  return s.replace("0.", ".");
};

interface Cell {
  x: number;
  y: number;
  sx: number; // scatter start
  sy: number;
  delay: number;
}

const MASKS = new Map<string, Cell[]>();
/** Cells on a fine grid whose centre is inside the word's letterforms. */
function wordCells(word: string, size: number, cx: number, cy: number, w: number, h: number): Cell[] {
  const key = `${word}|${size}|${cx}|${cy}`;
  const hit = MASKS.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  let fs = size;
  while (ctx.measureText(word).width > w * 0.9 && fs > 40) {
    fs -= 4;
    ctx.font = `900 ${fs}px ${SANS}`;
  }
  ctx.fillText(word, cx, cy);
  const data = ctx.getImageData(0, 0, w, h).data;
  const cells: Cell[] = [];
  const sx = 10.5, sy = 12.5;
  let i = 0;
  for (let y = cy - fs * 0.6; y < cy + fs * 0.6; y += sy) {
    for (let x = 0; x < w; x += sx) {
      const px = Math.round(x), py = Math.round(y);
      if (data[(py * w + px) * 4 + 3] > 140) {
        cells.push({ x, y, sx: rnd(i, 1) * w, sy: rnd(i, 2) * h, delay: rnd(i, 4) * 0.22 });
        i++;
      }
    }
  }
  MASKS.set(key, cells);
  return cells;
}

export const ScalpelTitle: React.FC<ScalpelTitleProps> = ({
  word, wordAtS, sub, subAtS = wordAtS + 0.8, cutAtS, durationS, accent = "#2F6BFF", size = 250, centerY = 820, serifFont = "chamberi", seed = 3,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const t = frame / fps;
  const f = (s: number) => Math.round(s * fps);
  const ease = Easing.bezier(0.16, 1, 0.3, 1);
  const p = (a: number, d: number) => interpolate(t, [a, a + d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const blur = p(0, 0.3);
  const out = interpolate(frame, [f(durationS) - 6, f(durationS)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    // 1) the field of weights, scrolling up
    const fieldA = 0.3 * p(0, 0.35) * (1 - 0.6 * p(wordAtS, 0.4));
    ctx.font = `500 17px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cols = 18, rows = 60, stepX = width / cols, stepY = 34;
    const scroll = (t * 24) % stepY;
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const i = r * cols + q;
        const a = fieldA * (0.45 + 0.55 * rnd(i, seed));
        if (a < 0.02) continue;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillText(weightText(i, Math.floor(t * 6 + rnd(i, 9) * 6)), (q + 0.5) * stepX + (r % 2) * 14, r * stepY - scroll);
      }
    }
    // 2) the word, assembled from weights
    const cells = wordCells(word, size, width / 2, centerY, width, height);
    const cutK = interpolate(t, [cutAtS, cutAtS + 0.24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
    const cutY = (x: number) => centerY + 6 + (x - width / 2) * -0.07;
    // the edited cells: the few nearest the incision, spread along it
    const edited = new Set<number>();
    const byDist = cells.map((c, i) => [i, Math.abs(c.y - cutY(c.x)), c.x] as [number, number, number]).filter((d) => d[1] < 7);
    for (let k = 0; k < 9 && byDist.length; k++) edited.add(byDist[Math.floor((k / 9) * byDist.length)][0]);
    ctx.font = `800 11.5px ${MONO}`;
    cells.forEach((c, i) => {
      const k = p(wordAtS - 0.08 + c.delay, 0.5);
      if (k <= 0) return;
      const x = c.sx + (c.x - c.sx) * k, y = c.sy + (c.y - c.sy) * k;
      const isEdited = edited.has(i) && cutK > 0 && x <= 40 + cutK * (width - 80);
      const settled = k > 0.98;
      const val = weightText(i, settled ? (isEdited ? 99 : 1) : Math.floor(t * 20));
      if (isEdited) {
        const pulse = 1 + 0.6 * Math.max(0, 1 - (t - cutAtS) * 3);
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18;
        ctx.fillStyle = accent;
        ctx.font = `900 ${13 * pulse}px ${MONO}`;
        ctx.fillText(val, x, y);
        ctx.restore();
        ctx.font = `800 11.5px ${MONO}`;
      } else {
        ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * k})`;
        ctx.fillText(val, x, y);
      }
    });
    // a faint solid word behind, so it reads at phone size
    const solid = 0.3 * p(wordAtS + 0.35, 0.4);
    if (solid > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-over";
      ctx.font = `900 ${size}px ${SANS}`;
      let fs = size;
      while (ctx.measureText(word).width > width * 0.9 && fs > 40) {
        fs -= 4;
        ctx.font = `900 ${fs}px ${SANS}`;
      }
      ctx.fillStyle = `rgba(255,255,255,${solid})`;
      ctx.fillText(word, width / 2, centerY);
      ctx.restore();
    }
    // 3) the scalpel of light
    if (cutK > 0) {
      const x1 = 40 + cutK * (width - 80);
      const flare = interpolate(t, [durationS - 0.32, durationS - 0.12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = 26 + 40 * flare;
      ctx.strokeStyle = flare > 0 ? "#fff" : accent;
      ctx.lineWidth = 3.5 + 10 * flare;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(40, cutY(40));
      ctx.lineTo(x1, cutY(x1));
      ctx.stroke();
      ctx.restore();
      if (cutK < 1) {
        // the blade at the head of the cut
        const a = Math.atan2(cutY(x1 + 10) - cutY(x1), 10);
        ctx.save();
        ctx.translate(x1, cutY(x1));
        ctx.rotate(a);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.moveTo(-10, -9);
        ctx.lineTo(34, -2);
        ctx.lineTo(40, 6);
        ctx.lineTo(-10, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillRect(-70, -6, 60, 12);
        ctx.restore();
      }
    }
  });

  const subP = p(subAtS - 0.06, 0.45);
  const serif = serifFace(serifFont);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ backdropFilter: `blur(${24 * blur}px) brightness(${1 - 0.62 * blur}) saturate(${1 - 0.4 * blur})` }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% ${centerY}px, rgba(10,14,40,${0.35 * blur}) 0%, rgba(0,0,0,${0.25 * blur}) 70%)` }} />
      <canvas ref={ref} width={width} height={height} style={{ position: "absolute", width, height }} />
      {sub ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: centerY + size * 0.62, textAlign: "center", fontFamily: serif.fontFamily, fontStyle: "italic", fontWeight: serif.fontWeight, fontSize: 92, color: "#fff", lineHeight: 1,
          opacity: subP, filter: `blur(${(1 - subP) * 12}px)`, letterSpacing: `${(1 - subP) * 0.1}em`, transform: `translateY(${(1 - subP) * 24}px)`, textShadow: "0 8px 40px rgba(0,0,0,0.6)" }}>
          {sub}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
