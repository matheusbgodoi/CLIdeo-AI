# Safe zones (vertical 1080×1920)

Presets: `instagram-reels` (default), `tiktok`, `youtube-shorts`, `all-platforms` (the intersection), `none`.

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

## TikTok — preset `tiktok`

Source: Matheus's reference sheet (2026-11-02), drawn at 540×960 — every value doubled to 1080×1920.

| Zone | Rule (1080×1920 px) |
|---|---|
| Top dead zone | y < 252 (Following / For You) |
| Bottom dead zone | y > 1216 (704 px: @name, description, sound, download bar, tab bar) |
| Left margin | x < 120 |
| Right margin | x > 960 down to y 360 |
| Right button rail | x > 840 **and** y > 360 (avatar, like, comment, share, sound disc — 1560 px tall on the sheet) |

The rail starts high, so there is no full-width band: centred text stays within **x 240–840** (600 px around the frame centre), y 252–1216. The bottom zone is the deepest of the three platforms — the caption baseline y 1000 still fits, but a two-line running caption must not grow below 1216.

## YouTube Shorts — preset `youtube-shorts`

Source: Matheus's reference sheet (2026-11-02), 1080×1920.

| Zone | Rule (1080×1920 px) |
|---|---|
| Top dead zone | y < 240 |
| Bottom dead zone | y > 1540 (380 px: title, channel, subscribe) |
| Left margin | x < 60 |
| Right margin | x > 960 |
| Right button rail | x > 880 **and** y > 720 (1200 px tall: like, dislike, comment, share, remix) |

Centred text: **x 200–880** (680 px around the centre), y 240–1540.

## One video for every platform — preset `all-platforms`

The intersection of the three sheets: top 420 (Reels), bottom 1216 and left 120 and the rail x > 840 from y 360 (TikTok), right 960 (TikTok/Shorts). Use it when the same render goes to Reels, TikTok and Shorts; centred text x 240–840, y 420–1216. The stage geometry of `layouts.md` (seam/baseline y 1000, badges at y 446, panel content centred ≈ 650) already sits inside it; what changes is width — keep caption cards, badges and panel text inside x 240–840 (b-roll backgrounds may bleed under the rail, text and logos may not).

Set it in the caption spec: `"safeZone": "tiktok" | "youtube-shorts" | "all-platforms"` (default `instagram-reels`; `clideo plan` rejects other names). Engine: `lib/safeZones.ts` (`SAFE_ZONE_PRESETS`, `fullWidthBand` narrows centred text around the centre when the rail starts in the upper half); the QA overlay paints the side margins too for TikTok, Shorts and all-platforms.

![The four presets over the same frame](../../../docs/images/safe-zones-platforms.png)

## Face box (talking heads)

Captions may cross the speaker's chest; only an explicitly chosen legacy hook card may briefly cover the lower face. Editorial captions and automatic complementary headlines must preserve the measured face box. **Overlays** (motion graphics) must never enter the face box: measure the head (hair + margin) on stills at several timestamps and keep overlays to the side away from the face or in the top/bottom of the safe band (see `motion-overlays.md`).

## Verifying

- Render with `"showSafeZones": true` (red dead zones drawn over the video) and build a contact sheet: `scripts/contact-sheet.sh out.mp4 sheet.png 10`.
- Check the frames where each card is fully built (not only mid-entrance): nothing readable may touch red.
- Faces: `clideo faces out.mp4 --platform reels|tiktok|shorts|all --sheet faces.jpg` finds every face and fails when the main one leaves the zone or meets the captions (qa.md).
- `scripts/check-plan.mjs` validates timing and, when present, `openingHook` geometry against supplied protected rectangles. It cannot detect an unmeasured face or changed crop; verify the actual frames. Other overlays still need their own frame checks.
