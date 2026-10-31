import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { resolveAsset } from "../lib/resolveAsset";

/**
 * B-roll from a real page screenshot (e.g. a GitHub repo captured headless):
 * a slow vertical pan and a spotlight that lights one line of the page — the
 * rest dims and an accent underline sweeps under the line — on the spoken word.
 *
 * Coordinates are image pixels. `view` is the image column shown across the
 * frame width; `stops` are the image y placed at `centerY` over time.
 */
export interface PageHighlight {
  atS: number; // seconds after the b-roll starts
  y: number; // top of the line, image px
  h: number; // line height, image px
  x?: number;
  w?: number;
  holdS?: number; // default: until the end
}

const ease = Easing.bezier(0.65, 0, 0.35, 1);

export const PageBroll: React.FC<{
  src: string;
  view: { x: number; width: number };
  stops: { atS: number; y: number }[];
  centerY: number; // frame y where the current stop lands
  highlights?: PageHighlight[];
  accent?: string;
  background?: string;
}> = ({ src, view, stops, centerY, highlights = [], accent = "#E8825F", background = "#0d1117" }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = frame / fps;
  const scale = width / view.width;

  let y = stops[0].y;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (t >= b.atS) y = b.y;
    else if (t > a.atS) {
      y = a.y + (b.y - a.y) * ease((t - a.atS) / (b.atS - a.atS));
      break;
    } else break;
  }
  const left = -(view.x - view.width / 2) * scale;
  const top = centerY - y * scale;

  const active = highlights.filter((h) => t >= h.atS && (h.holdS === undefined || t <= h.atS + h.holdS));
  const current = active[active.length - 1];
  const p = current
    ? interpolate(t, [current.atS, current.atS + 0.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease })
    : 0;
  const sweep = current
    ? interpolate(t, [current.atS + 0.1, current.atS + 0.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease })
    : 0;
  const hx = current ? left + (current.x ?? view.x - view.width / 2 + 40) * scale : 0;
  const hw = current ? (current.w ?? view.width - 80) * scale : 0;
  const hy = current ? top + current.y * scale : 0;
  const hh = current ? current.h * scale : 0;
  const pad = 14;

  return (
    <AbsoluteFill style={{ background, overflow: "hidden" }}>
      <Img src={resolveAsset(src)} style={{ position: "absolute", left, top, width: undefined, transformOrigin: "0 0", transform: `scale(${scale})` }} />
      {current ? (
        <>
          <div
            style={{
              position: "absolute",
              left: hx - pad,
              top: hy - pad,
              width: hw + pad * 2,
              height: hh + pad * 2,
              borderRadius: 14,
              boxShadow: `0 0 0 4000px rgba(0,0,0,${0.55 * p})`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: hx,
              top: hy + hh + pad - 4,
              width: hw * sweep,
              height: 7,
              borderRadius: 4,
              background: accent,
              opacity: p,
            }}
          />
        </>
      ) : null}
    </AbsoluteFill>
  );
};
