import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Ctx } from "../lib/anime/surface";
import { Clock } from "../lib/spotink";

/**
 * A canvas painted every frame by a Spot Ink scene (lib/spotink.ts). `paint` gets a clean context of
 * `width` x `height` and the clock relative to the Sequence it is mounted in (t = 0 at its first frame).
 */
export const SpotCanvas: React.FC<{
  width?: number;
  height?: number;
  paint: (ctx: Ctx, c: Clock, w: number, h: number) => void;
  style?: React.CSSProperties;
}> = ({ width, height, paint, style }) => {
  const frame = useCurrentFrame();
  const { fps, width: vw } = useVideoConfig();
  const w = width ?? vw;
  const h = height ?? 1000;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d") as Ctx | null;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    paint(ctx, { t: frame / fps, frame, fps }, w, h);
  }, [frame, fps, w, h, paint]);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", ...style }}>
      <canvas ref={ref} width={w} height={h} style={{ width: w, height: h }} />
    </AbsoluteFill>
  );
};
