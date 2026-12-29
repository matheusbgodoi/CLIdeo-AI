# QA — verify before showing the reel

Report only checks you actually ran, with numbers. Write findings, not verdicts — never "looks great" without having opened the frames.

| Check | Pass | How |
|---|---|---|
| Spec | 1080×1920, H.264, yuv420p, audio present, fps as planned, duration ±5% of plan | `ffprobe -v error -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate:format=duration -of json final.mp4` |
| Timeline | `check-plan.mjs` prints OK; no delayed card > 1.5 s; no one-word running cards | `node scripts/check-plan.mjs plan.json` |
| Safe zones | nothing readable touches a dead zone or the button rail on fully-built cards | render once with `"showSafeZones": true`; `scripts/contact-sheet.sh qa.mp4 sheet.png 10` |
| **Face in the safe zone** (required with a person on camera) | `clideo faces` exits 0: no span where the main face is cut by the frame, under the interface or behind the captions | `clideo faces final.mp4 --plan plan.json --sheet review/faces.jpg`; open the sheet; see below |
| Caption text | every spoken-caption word is what is said; independent headline checked separately against its promise/source; low-confidence words confirmed | read `plan.json` blocks against the re-transcription |
| Caption sync | each card appears on its first word (±0.1 s) unless delayed by a hold | stills at word starts (`ffmpeg -ss <t> -i final.mp4 -frames:v 1`) |
| Cuts | no clipped word, false start or dangling phrase; no flash frame; no same-scale jump | re-transcribe `final.mp4` (`clideo transcribe final.mp4 words_final.json --lang pt`) and diff against the plan; stills at each cut −0.1 / 0 / +0.1 s |
| Opening headline | same truthful topic, complementary angle (unless explicitly overridden); visible/readable at frame 0 and throughout hold; no collision with captions, face or proof | `clideo check plan.json`, muted/audio-only/together review, measured final-frame rectangles; `dual-hook.md` |
| Overlays | face never covered; facts correct; literalness pass; under captions | stills at each anchor −0.12 / +0.06 / +0.30 s |
| Audio | −14 LUFS ±1, TP ≤ −1, no clicks at cuts, music under voice | `ffmpeg -i final.mp4 -af ebur128=peak=true -f null -` (read the summary) |
| Retention | the retention map of the edit plan holds: every rule PASS, or its WARN explained (a deliberate beat) | `clideo retention final.mp4 --words words_final.json --lang pt` — put its table in the Gate 2 report (retention.md §3) |
| Single frames | no frame that differs from both neighbours, no empty frame between two beats | `python <skill-dir>/examples/blender-broll/flicker.py final.mp4`; look at each frame it names |
| Phone pass | readable at ~390 px wide | scale a contact sheet to 390 px width and look |

**When `clideo faces` fails**, fix the framing, not the check: each span comes with a crop, a shift or a smaller zoom. Correct the stage zoom or run `clideo reframe` on the take, render again, check again. `--ignore 12.5-15` is only for a frame that is meant to be like that (an extreme close-up as a joke), and goes in the hand-off. The check already lets pass: frames without a face, faces under 8 % of the width, split layouts whose eyes clear the bottom text, slides under 0.5 s and short cutaways of other people (all [H], listed under `notes`). It cannot see a face that is wholly outside the picture: read the `lost` notes. `--captions none` for a video without captions.

Rounds: fix one or two concrete issues per round (frame, problem, fix), two to four rounds. If a check fails, fix it in the stage that owns it (cut → stage 3, words → plan, overlay → project composition, audio → mix).

Hand-off to the user (Gate 2): where the file is, duration, what was cut and why (1–2 lines), caption plan summary (hook / editorial lines / CTA), overlays, audio numbers, what was **not** verified, and 2–3 optional changes.

## A transparent insert (no voice, no music)
The table above is for a finished reel. For an insert check instead: ProRes 4444 or HEVC with alpha, size and frame count (`ffprobe`); alpha open at the corners and closed on the subject **in the player or editor it is for**; the edges over a light and a dark plate; `flicker.py` on the master; `clash.py` on the scene when it is 3D; effects around −16 LUFS with peaks at or under −1 dBTP, to be set again under the voice (practice, 2026-12-28); no baked music.

## Drawn marks, labels and people (Graffiti Cut reel, 2026-11-11) [practice]
- Every arrow, loop, bubble or number drawn over footage: place it from a gridded reference frame, track it to its
  target, and look at a rendered still of that mark before the film. One still per mark, not one per scene.
- Every label: read it against the shot under it (no green on greenery, no text over a sign).
- Every frame of the person who asked for the edit, and every freeze frame of anyone: flattering, facing the camera,
  not mid-blink; reframe or pick another.
- One introduction per person; a clip shown once unless repeated on purpose.
- In the hand-off, separate what was measured, what was looked at in stills, and what nobody watched or heard.
