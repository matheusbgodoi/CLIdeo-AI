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
 *
 * tiktok (Matheus's sheet, drawn at 540x960, doubled; 2026-11-02):
 *   - top 252 dead (Following / For You), bottom 704 dead (y >= 1216: name,
 *     description, sound, download bar, tab bar)
 *   - left 120; right 120 down to y 360, then the button rail: x >= 840 below y 360
 * youtube-shorts (Matheus's sheet, 1080x1920; 2026-11-02):
 *   - top 240, bottom 380 (y >= 1540), left 60, right 120 (x >= 960)
 *   - button rail: x >= 880 below y 720 (1200 px tall)
 * all-platforms: the intersection, for one video posted to all three.
 */

export type SafeZonePreset = "instagram-reels" | "tiktok" | "youtube-shorts" | "all-platforms" | "none";
export const SAFE_ZONE_PRESETS: SafeZonePreset[] = ["instagram-reels", "tiktok", "youtube-shorts", "all-platforms", "none"];

export interface SafeZone {
  top: number;
  bottom: number; // y where the bottom dead zone starts
  left: number;
  right: number; // x where the right edge margin starts
  // Right rail: below `railTop`, content must stay left of `railLeft`.
  railTop: number;
  railLeft: number;
  sidesDead: boolean; // left/right margins are platform UI (drawn in QA), not only design margins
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
    sidesDead: false,
  },
  tiktok: {
    top: 252,
    bottom: 1216,
    left: 120,
    right: 960,
    railTop: 360,
    railLeft: 840,
    sidesDead: true,
  },
  "youtube-shorts": {
    top: 240,
    bottom: 1540,
    left: 60,
    right: 960,
    railTop: 720,
    railLeft: 880,
    sidesDead: true,
  },
  // Reels top, TikTok bottom/left/rail, Shorts right: safe on all three
  "all-platforms": {
    top: 420,
    bottom: 1216,
    left: 120,
    right: 960,
    railTop: 360,
    railLeft: 840,
    sidesDead: true,
  },
  none: {
    top: 0,
    bottom: REF_H,
    left: SIDE_MARGIN,
    right: REF_W - SIDE_MARGIN,
    railTop: REF_H,
    railLeft: REF_W,
    sidesDead: false,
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
    sidesDead: z.sidesDead,
  };
};

/**
 * The band where centred captions live (centred on the frame's middle).
 * When the right rail starts in the lower half (Reels): y from `top` to
 * `railTop`, full width. When it runs down most of the frame (TikTok, Shorts):
 * y from `top` to `bottom`, as wide as the frame centre allows without
 * entering the rail or the side margins.
 */
export const fullWidthBand = (z: SafeZone, frameWidth = REF_W) => {
  if (z.railTop >= (z.top + z.bottom) / 2) {
    const bottom = Math.min(z.railTop, z.bottom);
    return { top: z.top, bottom, width: z.right - z.left, centerY: (z.top + bottom) / 2 };
  }
  const cx = frameWidth / 2;
  return { top: z.top, bottom: z.bottom, width: 2 * Math.min(cx - z.left, z.railLeft - cx, z.right - cx), centerY: (z.top + z.bottom) / 2 };
};
