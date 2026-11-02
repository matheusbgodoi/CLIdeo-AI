import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { resolveAsset } from "../lib/resolveAsset";

/**
 * A drawn animation (clideo animate, sketchbook style) shown as a sheet taped over the
 * split panel's backdrop. Sized to sit between the Reels top dead zone (420) and the
 * captions at the seam, so white captions never land on the paper. Settles in over
 * `enterS` and bumps on each time in `hitsS` (the spoken word the animation lands on).
 */
const Tape: React.FC<{ x: number; y: number; rotateDeg: number }> = ({ x, y, rotateDeg }) => (
  <div
    style={{
      position: "absolute",
      left: x - 70,
      top: y - 20,
      width: 140,
      height: 40,
      background: "rgba(239,226,180,0.82)",
      transform: `rotate(${rotateDeg}deg)`,
      boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
    }}
  />
);

export const PaperCard: React.FC<{
  src: string; // the animation's MP4 (clideo animate export), public/-relative or absolute
  width?: number;
  height?: number; // keep the animation's aspect ratio (1230x600 renders -> 860x419)
  top?: number;
  rotateDeg?: number;
  tape?: boolean;
  enterS?: number;
  hitsS?: number[];
}> = ({ src, width = 860, height = 419, top = 428, rotateDeg = -1.2, tape = true, enterS = 0.35, hitsS = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = interpolate(frame, [0, enterS * fps], [0.94, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const hit = Math.max(
    0,
    ...hitsS.map((s) =>
      interpolate(frame, [s * fps, (s + 0.08) * fps, (s + 0.33) * fps], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    ),
  );
  const left = (1080 - width) / 2;
  return (
    <AbsoluteFill
      style={{
        transform: `scale(${enter * (1 + 0.025 * hit)}) rotate(${rotateDeg}deg)`,
        transformOrigin: `540px ${top + height / 2}px`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left,
          top,
          width,
          height,
          borderRadius: 6,
          overflow: "hidden",
          boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
        }}
      >
        <OffthreadVideo src={resolveAsset(src)} muted style={{ width, height }} />
      </div>
      {tape ? (
        <>
          <Tape x={left + 40} y={top + 6} rotateDeg={-28} />
          <Tape x={left + width - 40} y={top + 6} rotateDeg={24} />
        </>
      ) : null}
    </AbsoluteFill>
  );
};
