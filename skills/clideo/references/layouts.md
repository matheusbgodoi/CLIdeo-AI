# Layouts — the stage, split screen and the fixed caption place

Status: **default** for talking-head reels (set by Matheus, 2026-10-31). The full recipe that uses these layouts is `viral-split.md`.

## 1. Two modes
| Mode | Picture | Use for |
|---|---|---|
| `full` | Speaker fills the frame, zoomed around the face and pushed up (video bottom on frame bottom) | Hook, the pain line of each item, CTA |
| `split` | Top panel (b-roll) down to the seam, fading into the speaker through a vertical gradient; speaker slides down so the hair starts just under the seam | When the speaker points up / says "this one here", explanations, proof |

Default rhythm for list videos: `full` on the problem ("Se você…" — "If you…"), `split` on the answer ("use esse aqui" — "use this one"), `full` again on the next problem. Open full (frame 1 = face + hook text); close full (CTA close-up).

## 2. One caption place (hard rule)
- Every caption card's **bottom edge sits on one baseline** for the whole video — never sometimes top, sometimes bottom (it tires the viewer even inside the safe zone).
- Reels default: **baseline = seam = y 1000** (1080×1920). In `full` mode that is just below the middle, under the chin; in `split` mode it is the seam, captions sitting on the gradient like the split-screen reference.
- Captions never cover the face (at most a hook may). Editorial/CTA cards grow upward from the baseline only as far as the chin allows: `captionTopAt()` = chin + 26 px in `full`, `splitCaptionTop` (650) in `split`.
- Implementation: `<CaptionTrack anchor={{ baselineY: GEO.seamY, minTopAt: (ms) => captionTopAt(SEGMENTS, ms, GEO) }} />`.

## 3. Measure the face first (per take)
1. Extract 4–5 frames across the take scaled to 1080×1920 with a 100 px grid: `ffmpeg -ss T -i take.mp4 -frames:v 1 -vf "scale=1080:1920,drawgrid=w=1080:h=100:t=2:c=red@0.5" f.png`.
2. Read hair top, face centre and chin (worst case across frames, include gestures that raise the head). Example take: hair 480, centre 725, chin 970.
3. Geometry (`lib/stage.ts` `StageGeometry`): `width 1080`, `height 1920`, `face {x,y,top,bottom}`, `seamY 1000`, `fadePx 230`, `headGap 18`, `transitionMs 450`, `chinGap 26`, `splitCaptionTop 650`.
4. Full-mode placement (`poseFor`): the face sits **as low as the caption room allows** — chin at `seamY − captionRoom (80) − chinGap` — clamped so the video still covers the frame. Before 0.5 the video was bottom-aligned, which pushes the face up with every zoom step: on the "5 repos" take z 1.25 put the eyes at ≈ y 370, inside the top dead zone, and the author saw half his face cut off. `fullAnchor: "bottom"` keeps the old placement for reels already posted.
5. Check every zoom you use (the eyes are the face): eyes ≥ ≈ 520 (clear of the 420 dead zone), forehead/hairline ≥ ≈ 380, chin + `chinGap` ≤ caption top. When both cannot hold, lower the zoom; with a big face (framed close, hair at ≈ 300) full mode stays at 1.10–1.15 and the editorial lines go on split or full-screen b-roll moments, where cards have room.
6. Split mode with a big face: a negative `headGap` tucks the hair under the panel so eyes..chin sit between the seam and the bottom dead zone (1500). Example "calendário 2030" take (hair 300, eyes 705, chin 1040): `seamY 1040`, `headGap −265` → eyes ≈ 1180, chin ≈ 1515; full z 1.10 → eyes ≈ 584, chin ≈ 952.

For TikTok, Shorts or one render for all three (`safeZone` presets, safe-zones.md): the same seam, baseline and badge heights work; keep caption cards, badges and panel text inside x 240–840 (TikTok, all-platforms) or 200–880 (Shorts), because their button rails start at y 360 / 720.

Shoot / cut at ≥ 1.5× the delivery size (4K source → 1620×2880 intermediate) so zooms up to 1.5 stay sharp.

## 4. Segments
```ts
const SEGMENTS: StageSegment[] = [
  { fromMs: 0, mode: "full", zoom: 1.15 },
  { fromMs: 2980, mode: "split", panel: "naked" },
  { fromMs: 4200, mode: "split", panel: "superman", enter: "cut" },   // flash inside the panel hides the swap
  { fromMs: 7700, mode: "full", zoom: 1.25 },                          // punch-in alternation 1.15 / 1.25
  { fromMs: 39410, mode: "split", panel: "security", zoom: 1.07 },     // same panel: no remount, hard punch
  { fromMs: 51550, mode: "full", zoom: 1.32 },                          // CTA close-up
];
```
- Give the same objects to the plan, so that the framing is checked before the render: `"stage": {"geometry": GEO, "segments": SEGMENTS}` in `spec.json` passes through to `plan.json`, and `clideo check` fails on a segment whose zoom puts the forehead under the top bar or the chin behind the captions, with the largest zoom that fits. The composition can read `props.stage` instead of repeating the numbers. `"faceException": "why"` on a segment leaves it out on purpose.
- Mode changes ease (cubic in-out) over `transitionMs`; the panel slides down from the top edge and back up on exit. Pair each with a whoosh (audio.md).
- **Hide jump cuts**: put a mode change exactly on a cut point; where a cut falls inside a mode, change the zoom there (hard punch 1.00→1.07 in split, 1.15↔1.25 in full).
- A new panel inside a continuous split enters with a 0.35 s rise + fade (`enter: "rise"`), or `enter: "cut"` when the panel brings its own transition (flash).
- Do not start a split while a hook card is on screen if the panel has a subject in the caption's way — start it when the hook leaves (the example split starts at the hook's end, 2 980 ms).

## 5. The top panel
- Visible content band: y 420 (dead zone) → ~880 (gradient). Put badges at y ≈ 446, subjects centred ≈ 650.
- Backgrounds may bleed into the top dead zone; text and logos may not.
- For keyed subjects (no background), use the speaker's own room enlarged + blurred (`scale 1.35, blur 30px, brightness .62`) — clean and continuous with the shot.
- Components: `SpeakerStage` (stage + panel mounting), `PageBroll`, `GitHubBadge`, `SafeSlot` (overlays in `full` mode, with face avoidance). See `broll.md`.

### `SpeakerStage` props
| Prop | Type | Meaning |
|---|---|---|
| `src` | path | The cut (`cut_video.mp4`), cover-fitted. Always played **muted** — the voice comes from `clideo mix`. |
| `segments` | `StageSegment[]` | `{fromMs, mode: "full" \| "split", zoom?, panel?, enter?: "rise" \| "cut"}`; each lasts until the next. Default zoom: full 1.15, split 1.0. |
| `geometry` | `StageGeometry` | `{width, height, face: {x, y, top, bottom}, seamY, fadePx, headGap, transitionMs, chinGap, splitCaptionTop, captionRoom?, fullAnchor?}` (§3) |
| `panels` | `Record<id, PanelRenderer>` | Content of the top panel per `panel` id |

`PanelRenderer` = `React.FC<{durationInFrames, height}>`: rendered inside a `Sequence` that starts when its segment starts (frame 0 = panel start), `height` = the panel height (`seamY`). Consecutive segments with the same `panel` id share one mount (no remount on a punch-in). Caption placement: `<CaptionTrack anchor={{ baselineY: GEO.seamY, minTopAt: (ms) => captionTopAt(SEGMENTS, ms, GEO) }} />` (§2).
