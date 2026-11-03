/**
 * "Keymatic — golden hour": a ~20 s vertical anime short of the Keymatic robot and the creator, painted per frame on a
 * canvas with the Golden Hour Anime painter library (lib/anime, look rules in references/golden-hour-anime.md).
 * Render: clideo render keymatic-anime plan.json out.mp4 --muted   (plan: {"blocks": [], "durationInSeconds": 20, "fps": 24})
 */
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { finish } from "../lib/anime/post";
import { Ctx } from "../lib/anime/surface";
import { ShotPainter } from "./keymatic-anime/shots/types";
import { s1 } from "./keymatic-anime/shots/s1-skycity";
import { s2 } from "./keymatic-anime/shots/s2-bench";
import { s3 } from "./keymatic-anime/shots/s3-swamp";
import { s4 } from "./keymatic-anime/shots/s4-wake";
import { s5 } from "./keymatic-anime/shots/s5-flock";
import { s6 } from "./keymatic-anime/shots/s6-delivery";
import { s7 } from "./keymatic-anime/shots/s7-rooftop";

interface Shot {
  id: string;
  start: number;
  end: number;
  paint: ShotPainter;
}

/** The film, shot by shot (seconds). Sound cues are taken from these times and the per-shot event tables. */
export const TIMELINE: Shot[] = [
  { id: "sky-city", start: 0, end: 3, paint: s1 },
  { id: "bench", start: 3, end: 5, paint: s2 },
  { id: "swamp", start: 5, end: 7, paint: s3 },
  { id: "wake", start: 7, end: 9, paint: s4 },
  { id: "flock", start: 9, end: 13, paint: s5 },
  { id: "delivery", start: 13, end: 16, paint: s6 },
  { id: "rooftop", start: 16, end: 20, paint: s7 },
];

export function renderFilm(ctx: Ctx, frame: number, fps: number, w: number, h: number): void {
  const T = frame / fps;
  const shot = TIMELINE.find((s) => T >= s.start && T < s.end) ?? TIMELINE[TIMELINE.length - 1];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  const tune = shot.paint(ctx, { w, h, fps, frame, T, t: T - shot.start, dur: shot.end - shot.start }) || {};
  finish(ctx, { w, h, frame, fps, ...tune });
}

export const Reel: React.FC<CaptionTrackVideoProps> = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) renderFilm(ctx as Ctx, frame, fps, width, height);
  }, [frame, fps, width, height]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={ref} width={width} height={height} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};
