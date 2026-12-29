[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Editing: cut, frame, reference, languages


## Default for viral talking-head shorts: split-screen edit

Resolve [editing intent](edit-intent.md) first. New narrated viral shorts pair a complementary headline with faithful simple captions; the following posted reference demonstrates the legacy/verbatim opening: hook full-frame with a colour hook, a keyed-character reveal on the music drop, then for each item the problem full-frame and the answer split-screen with real proof (repo page, product clip) and a GitHub badge, captions on one fixed line at the seam, and a close-up editorial CTA. Beats, numbers and the starting files: [`references/viral-split.md`](../../skills/clideo/references/viral-split.md).

## Horizontal take → vertical reel
`clideo reframe take-16x9.mp4 take-9x16.mp4` follows the face like a camera operator: a dead zone keeps the frame still while you talk, eased pans when you move, a new framing at every cut of the source. Your whole face stays inside the platform's safe zone and above the captions: when it needs a punch-in, or a little more room over your head, it gets it. Works on vertical takes too. The path is JSON you can edit and re-render.

`clideo faces final.mp4 --sheet faces.jpg` checks any finished video: it finds the face in every part of it and fails, with a suggested fix, when it is cut by the frame, under the interface of Reels, TikTok or Shorts, or behind the captions.

<p align="center"><img src="../images/tiles/follow-face.gif" width="480" alt="A drawn presenter walks across a wide room and the vertical frame follows her face"></p>
<p align="center"><sub>An original drawn take. The frame is the real output of <code>clideo reframe</code>.</sub></p>

![Left: the 16:9 frame with the moving 9:16 crop; right: the vertical result](../images/reframe.png)

<sub>On a 30 s test with a pan, a fast move and 2 s without a face: eyes in frame 100 % of the time, 0.005 px/frame of jitter while the speaker is still, ~44 fps from 4K on an M5.</sub>

## Long recordings
`clideo deadtime recording.mp4 decisions.json --lang pt --render rough.mp4` removes the waiting from a class, a live or a screen session and hands you a finished rough cut. A silence only goes when the picture is still and nobody speaks; reactions, breaths and quiet demonstrations stay. The JSON explains every cut and lists chapters and the best candidates for shorts.

## Safe zones: Reels, TikTok and Shorts

They are used on every vertical video. The face, the hook and the captions stay inside the area each app leaves free.

![Four phones: without safe zones the app writes over the captions, then Reels, TikTok and Shorts with everything inside the free area](../images/safe-zones.png)

![Reels safe zones: full frame and split screen](../images/reels-safe-zones.png)

- Dead zones on a 1080×1920 frame, measured from the author's reference sheets: **Reels** top 420, bottom 420, button rail x > 840 from y 1100 · **TikTok** top 252, bottom 704, sides 120, rail x > 840 from y 360 · **YouTube Shorts** top 240, bottom 380, left 60, right 120, rail x > 880 from y 720 · **`all-platforms`**, the intersection, for one render posted everywhere. Pick one with `"safeZone"` in the caption spec; nothing readable goes into red.
- **One caption place**: every card sits on the same baseline (y 1000). In full frame that is just under the chin (the face is measured per take); in split screen it is the seam, captions resting on the gradient.
- Editorial cards grow upward only to just under the chin; only an explicitly selected legacy spoken-hook card may cross the face; automatic headlines avoid it.

![The four presets over the same frame: instagram-reels, tiktok, youtube-shorts, all-platforms](../images/safe-zones-platforms.png)

![B-roll and layouts](../images/broll-layouts.png)

Camera moves inside the reel: an eased slide into the split screen, hard punch-ins on the cuts inside a mode, a close-up for the CTA.

![Stage moves: full, eased transition, split, punch-in, close-up](../images/stage-moves.png)

## "Make it like this": measure the reference first
`clideo analyze reference.mp4 ref/` turns a reference video into numbers before any planning: shots and pace (cuts per minute over time), palette, motion, on-screen text (macOS Vision), loudness and BPM, the transcript with its hook and CTA — `report.md`, `analysis.json`, a contact sheet and this timeline:

![Timeline of the calendário 2030 reel: shots, cuts per minute, loudness, speech, captions and type](../images/analyze-timeline.png)

<sub>Cut detection on two hand-labelled films: precision 0.93 / recall 0.87 (a 60 s launch film) and 0.89 / 0.93 (the calendário 2030 reel).</sub>

## Languages

Captions show exactly what was said, in the language it was said — never a translation. The spoken language is set explicitly (transcriber + `"language": "pt-BR"` in the caption spec) and drives the caption layout rules: which words render small as connectors and which ones may not end a card ("no" is a connector in Portuguese and a negation in English).

- **Brazilian Portuguese**: proven on the posted example reel, with notes on English product names inside Portuguese speech, colloquial forms (`pra`, `tá`, `né`), number format and accents in caps.
- **English**: connector lists and tests; first real take still to come.
- **Any other language**: captions work; connector rules are off until its word lists are added (one file, one test).

Details: [`references/language.md`](../../skills/clideo/references/language.md).

## Reconstruct a reference

For "reverse-any-video" or an editable remake, follow [the native reverse workflow](../../skills/clideo/references/reverse.md). It adds source-rate frame/ROI/ink measurement, an editable scene/layer project, local rendering and every-frame comparison of picture, cuts, duration and audio lag. The agent reconstructs the actual content; the start command alone is not a completed remake. The existing analyze command remains useful for palette, OCR, transcript and editorial overview.
