/**
 * "Keymatic — no horário certo" ("right on time", scheduled posts): a ~30 s vertical anime short in the Golden Hour Anime style, the
 * sequel to keymatic-anime with the same creator and robot. She pegs a day of posts on a line and goes out; the robot
 * sends each one at its hour while she swings over the valley; the town lights up; a neighbour still posting by hand
 * watches the birds go by; sunset on the rooftop.
 * Render: clideo render keymatic-scheduled plan.json out.mp4 --muted   (plan: {"blocks": [], "durationInSeconds": 30, "fps": 24})
 */
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { finish } from "../lib/anime/post";
import { Ctx, scratch, ctxOf } from "../lib/anime/surface";
import { ShotPainter } from "./keymatic-anime/shots/types";
import { a1 } from "./keymatic-scheduled/shots/a1-cards";
import { a2 } from "./keymatic-scheduled/shots/a2-leave";
import { a3 } from "./keymatic-scheduled/shots/a3-hours";
import { a4 } from "./keymatic-scheduled/shots/a4-swing";
import { a5 } from "./keymatic-scheduled/shots/a5-town";
import { a6 } from "./keymatic-scheduled/shots/a6-neighbour";
import { a7 } from "./keymatic-scheduled/shots/a7-sunset";

interface Shot {
  id: string;
  start: number;
  end: number;
  paint: ShotPainter;
  /** dissolve from the previous shot over this many seconds, centred on `start` (0 = cut) */
  dissolve?: number;
}

/** The film, shot by shot (seconds). Sound cues come from these times and each shot's event table. */
export const TIMELINE: Shot[] = [
  { id: "cards", start: 0, end: 4, paint: a1 },
  { id: "leave", start: 4, end: 7.5, paint: a2 },
  { id: "hours", start: 7.5, end: 12.5, paint: a3, dissolve: 0.7 },
  { id: "swing", start: 12.5, end: 17, paint: a4, dissolve: 0.8 },
  { id: "town", start: 17, end: 20.5, paint: a5 },
  { id: "neighbour", start: 20.5, end: 25, paint: a6 },
  { id: "sunset", start: 25, end: 30, paint: a7, dissolve: 0.9 },
];

function paintShot(ctx: Ctx, shot: Shot, frame: number, fps: number, w: number, h: number, T: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  const tune = shot.paint(ctx, { w, h, fps, frame, T, t: T - shot.start, dur: shot.end - shot.start }) || {};
  finish(ctx, { w, h, frame, fps, ...tune });
}

export function renderFilm(ctx: Ctx, frame: number, fps: number, w: number, h: number): void {
  const T = frame / fps;
  const idx = TIMELINE.findIndex((s) => T >= s.start && T < s.end);
  const cur = idx >= 0 ? TIMELINE[idx] : TIMELINE[TIMELINE.length - 1];
  const ci = idx >= 0 ? idx : TIMELINE.length - 1;
  // a dissolve straddles the cut: before it, the next shot fades in over the current; after it, the previous fades out
  const next = TIMELINE[ci + 1];
  let a: Shot | null = null;
  let b: Shot = cur;
  let k = 1;
  if (next?.dissolve && T >= next.start - next.dissolve / 2) {
    a = cur;
    b = next;
    k = (T - (next.start - next.dissolve / 2)) / next.dissolve;
  } else if (cur.dissolve && T < cur.start + cur.dissolve / 2 && ci > 0) {
    a = TIMELINE[ci - 1];
    b = cur;
    k = (T - (cur.start - cur.dissolve / 2)) / cur.dissolve;
  }
  if (!a) {
    paintShot(ctx, cur, frame, fps, w, h, T);
    return;
  }
  const keep = scratch("dissolve-a", w, h);
  const kc = ctxOf(keep);
  paintShot(ctx, a, frame, fps, w, h, T);
  kc.setTransform(1, 0, 0, 1, 0, 0);
  kc.globalAlpha = 1;
  kc.globalCompositeOperation = "copy";
  kc.drawImage(ctx.canvas, 0, 0);
  kc.globalCompositeOperation = "source-over";
  paintShot(ctx, b, frame, fps, w, h, T);
  const e = k * k * (3 - 2 * k);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1 - e;
  ctx.drawImage(keep, 0, 0);
  ctx.globalAlpha = 1;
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
