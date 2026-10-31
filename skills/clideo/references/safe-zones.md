# Safe zones (vertical 1080×1920)

## Instagram Reels — preset `instagram-reels` (default)

Source: Matheus's reference sheet "Reels", measured in pixels on 2026-10-31.

| Zone | Rule (1080×1920 px) |
|---|---|
| Top dead zone | y < 420 (account name, audio label) |
| Bottom dead zone | y > 1500 (caption text, audio, comment bar) |
| Right button rail | x > 840 **and** y > 1100 (like / comment / share / remix) — measured edge ≈ 853, rounded inward |
| Side margin (design, not platform) | 48 px each side |

The sheet labels the safe zone "1700 px", which does not add up (420 + 420 + 1700 > 1920). The usable band is **y 420–1500**, narrowed to **x ≤ 840 below y 1100**. Measured drawing: top ≈ 384 px, bottom ≈ 374 px — the labelled 420 px is used (more conservative).

With a speaker, captions use the **fixed baseline** (y 1000, the split seam) from `layouts.md`; repo badges sit at y ≈ 446, just under the top dead zone.

Derived placement bands used by the engine (`lib/safeZones.ts`) when no anchor is set:
- **Full-width band:** y 420–1100, x 48–1032 → hooks, editorial, CTA centred at y ≈ 760; running captions sit with their bottom edge at y ≈ 1076.
- **Lower band:** y 1100–1500, x 48–840 → only left-aligned or narrow elements (lower thirds, small overlays). Never centred captions.

Other platforms: not measured yet. Use `instagram-reels` for TikTok and YouTube Shorts too (conservative) until a measured sheet exists; record the measurement in this file when it does.

## Face box (talking heads)

Captions may cross the speaker's chest; hook and editorial cards may briefly cover the lower face. **Overlays** (motion graphics) must never enter the face box: measure the head (hair + margin) on stills at several timestamps and keep overlays to the side away from the face or in the top/bottom of the safe band (see `motion-overlays.md`).

## Verifying

- Render with `"showSafeZones": true` (red dead zones drawn over the video) and build a contact sheet: `scripts/contact-sheet.sh out.mp4 sheet.png 10`.
- Check the frames where each card is fully built (not only mid-entrance): nothing readable may touch red.
- `scripts/check-plan.mjs` validates timing, not geometry — geometry is checked on frames.
