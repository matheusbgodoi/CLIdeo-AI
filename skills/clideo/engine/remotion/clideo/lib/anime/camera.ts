/**
 * Multiplane camera. Every plane is painted in frame coordinates "at rest"; the camera slides and scales each plane
 * by its parallax factor k (0 = infinitely far, 1 = the focus plane, > 1 = in front of it). A pan moves near planes
 * further than far ones; a push-in scales near planes more — the classic rostrum-camera depth.
 */
import { Ctx } from "./surface";
import { Key, track } from "./motion";

export interface Cam {
  /** pan, px at the focus plane */
  x: number;
  y: number;
  /** push-in (1 = at rest) */
  zoom: number;
  /** small roll, radians (handheld drift) */
  roll?: number;
}

export const REST: Cam = { x: 0, y: 0, zoom: 1 };

/** Run `draw` inside the transform of a plane with parallax factor k. */
export function plane(ctx: Ctx, cam: Cam, k: number, w: number, h: number, draw: () => void): void {
  const s = 1 + (cam.zoom - 1) * k;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (cam.roll) ctx.rotate(cam.roll * k);
  ctx.scale(s, s);
  ctx.translate(-w / 2 - cam.x * k, -h / 2 - cam.y * k);
  draw();
  ctx.restore();
}

/** Map a point painted on plane k to screen space (for placing glows/particles after the fact). */
export function toScreen(cam: Cam, k: number, w: number, h: number, x: number, y: number): [number, number] {
  const s = 1 + (cam.zoom - 1) * k;
  return [w / 2 + (x - w / 2 - cam.x * k) * s, h / 2 + (y - h / 2 - cam.y * k) * s];
}

/** A camera move as keyframed tracks. */
export interface CamMove {
  x?: Key[];
  y?: Key[];
  zoom?: Key[];
  roll?: Key[];
}

export function camAt(t: number, m: CamMove): Cam {
  return {
    x: m.x ? track(t, m.x) : 0,
    y: m.y ? track(t, m.y) : 0,
    zoom: m.zoom ? track(t, m.zoom) : 1,
    roll: m.roll ? track(t, m.roll) : 0,
  };
}

/** Camera shake for impacts: decaying, seeded, deterministic. */
export function shake(t: number, at: number, amp: number, dur = 0.35): { x: number; y: number } {
  if (t < at || t > at + dur) return { x: 0, y: 0 };
  const k = 1 - (t - at) / dur;
  const f = (t - at) * 60;
  return { x: Math.sin(f * 1.7) * amp * k * k, y: Math.cos(f * 2.3) * amp * k * k };
}
