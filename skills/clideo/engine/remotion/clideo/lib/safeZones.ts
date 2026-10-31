/**
 * Platform safe zones for vertical video, in 1080x1920 reference pixels and
 * scaled to the actual frame.
 *
 * instagram-reels (Matheus's reference sheet, measured 2026-10-31):
 *   - top 420 px dead (account name, audio label)
 *   - bottom 420 px dead (caption, audio, comment bar)
 *   - right rail dead from y=1100 down, x >= 840 (like/comment/share/remix
 *     buttons; measured edge ~853, rounded inward)
 * The sheet labels the safe zone "1700 px", which does not add up
 * (420 + 420 + 1700 > 1920); the usable band is y 420..1500.
 */

export type SafeZonePreset = "instagram-reels" | "none";

export interface SafeZone {
  top: number;
  bottom: number; // y where the bottom dead zone starts
  left: number;
  right: number; // x where the right edge margin starts
  // Right rail: below `railTop`, content must stay left of `railLeft`.
  railTop: number;
  railLeft: number;
}

const REF_W = 1080;
const REF_H = 1920;
const SIDE_MARGIN = 48; // design margin, not a platform dead zone

const PRESETS: Record<SafeZonePreset, SafeZone> = {
  "instagram-reels": {
    top: 420,
    bottom: 1500,
    left: SIDE_MARGIN,
    right: REF_W - SIDE_MARGIN,
    railTop: 1100,
    railLeft: 840,
  },
  none: {
    top: 0,
    bottom: REF_H,
    left: SIDE_MARGIN,
    right: REF_W - SIDE_MARGIN,
    railTop: REF_H,
    railLeft: REF_W,
  },
};

export const safeZoneFor = (preset: SafeZonePreset, width: number, height: number): SafeZone => {
  const z = PRESETS[preset];
  const sx = width / REF_W;
  const sy = height / REF_H;
  return {
    top: z.top * sy,
    bottom: z.bottom * sy,
    left: z.left * sx,
    right: z.right * sx,
    railTop: z.railTop * sy,
    railLeft: z.railLeft * sx,
  };
};

/**
 * The full-width band (above the right rail), where centred captions live:
 * y from `top` to `railTop`, x from `left` to `right`.
 */
export const fullWidthBand = (z: SafeZone) => ({
  top: z.top,
  bottom: Math.min(z.railTop, z.bottom),
  width: z.right - z.left,
  centerY: (z.top + Math.min(z.railTop, z.bottom)) / 2,
});
