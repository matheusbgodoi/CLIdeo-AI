import React from "react";
import { useVideoConfig } from "remotion";
import { SafeZonePreset, safeZoneFor } from "../lib/safeZones";

/**
 * Named regions for motion-graphic overlays, derived from the platform safe
 * zone so overlays never land in dead zones or under the button rail.
 *
 * - stage:      full-width area above the running captions (y 420–960 on
 *               Reels). Overlays here coexist with `simple` captions only;
 *               hook/editorial/cta cards own the screen.
 * - lower-left: left of the button rail, below the running captions
 *               (x 48–840, y 1100–1500 on Reels) — lower thirds, small chips.
 * - full:       the whole frame, for opaque covers (B-roll, UI, diagrams).
 *
 * The speaker's face box is project-specific: measure it on stills and pass it
 * as `avoid`; the slot then shrinks to its largest part that does not touch
 * the face (above, below, left or right of it).
 */
export type SlotName = "stage" | "lower-left" | "full";

export interface SlotRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const STAGE_BOTTOM = 960; // reference px: top of a two-line running caption

export const slotRect = (slot: SlotName, preset: SafeZonePreset, width: number, height: number): SlotRect => {
  if (slot === "full") return { left: 0, top: 0, width, height };
  const z = safeZoneFor(preset, width, height);
  const stageBottom = STAGE_BOTTOM * (height / 1920);
  // a rail that starts above the stage's bottom (TikTok, Shorts) narrows the stage instead of cutting it short
  const highRail = z.railTop < stageBottom;
  if (slot === "stage") {
    return { left: z.left, top: z.top, width: (highRail ? z.railLeft : z.right) - z.left, height: stageBottom - z.top };
  }
  const top = highRail ? stageBottom : z.railTop;
  return { left: z.left, top, width: z.railLeft - z.left, height: z.bottom - top };
};

const AVOID_GAP = 24; // px kept between an overlay region and the avoided box

/** Largest part of `r` that does not intersect `avoid` (plus a gap). */
export const carveAround = (r: SlotRect, avoid: SlotRect): SlotRect => {
  const a = {
    left: avoid.left - AVOID_GAP,
    top: avoid.top - AVOID_GAP,
    right: avoid.left + avoid.width + AVOID_GAP,
    bottom: avoid.top + avoid.height + AVOID_GAP,
  };
  const right = r.left + r.width;
  const bottom = r.top + r.height;
  if (a.right <= r.left || a.left >= right || a.bottom <= r.top || a.top >= bottom) return r;
  const parts: SlotRect[] = [
    { left: r.left, top: r.top, width: r.width, height: a.top - r.top },
    { left: r.left, top: a.bottom, width: r.width, height: bottom - a.bottom },
    { left: r.left, top: r.top, width: a.left - r.left, height: r.height },
    { left: a.right, top: r.top, width: right - a.right, height: r.height },
  ].filter((p) => p.width > 0 && p.height > 0);
  return parts.reduce((best, p) => (p.width * p.height > best.width * best.height ? p : best), {
    left: r.left,
    top: r.top,
    width: 0,
    height: 0,
  });
};

export const SafeSlot: React.FC<{
  slot: SlotName;
  preset?: SafeZonePreset;
  // e.g. the speaker's face box in frame pixels
  avoid?: SlotRect;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ slot, preset = "instagram-reels", avoid, style, children }) => {
  const { width, height } = useVideoConfig();
  const base = slotRect(slot, preset, width, height);
  const r = avoid ? carveAround(base, avoid) : base;
  return (
    <div style={{ position: "absolute", left: r.left, top: r.top, width: r.width, height: r.height, ...style }}>
      {children}
    </div>
  );
};
