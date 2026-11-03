import type { Ctx } from "../../../lib/anime/surface";
import type { FinishSpec } from "../../../lib/anime/post";

/** What a shot painter receives each frame. `t` is the time inside the shot (s); `T` the film time. */
export interface ShotEnv {
  w: number;
  h: number;
  fps: number;
  frame: number;
  t: number;
  T: number;
  /** shot length (s) */
  dur: number;
}

/** A shot paints the whole frame and may tune the film finish (bloom, sun position for the split tone…). */
export type ShotPainter = (ctx: Ctx, env: ShotEnv) => Partial<FinishSpec> | void;
