# Create mode — a finished ad or product film from a brief

Use when there is no footage to edit: "make an ad", "animate my product", "a 30 s Reels for X", "a launch video".
Edit mode (the rest of this skill) is for footage the user recorded; mixed requests (their take + created scenes)
use both: create the scenes here, then cut them in as b-roll (`broll.md`).

The method comes from a product ad the author approved after three review rounds (sources.md, "create"); every
rule below replaced something a draft got wrong. Quality bar and motion values: `create-direction.md`.

## 0 · Intake (ask only what changes the film)
Resolve intent first (`edit-intent.md`): a narrated generated viral short defaults to a complementary opening unless overridden; a sound-only film has a visual opening without a fictional spoken channel, and an ad or long-form film follows its own brief. For generated speech the script may be rewritten before TTS; an existing recording’s words stay faithful. Read the user profile first (`profiles.md`): it may already answer brand, voice, CTA per channel, tone and tools.
Then settle, in as few questions as possible: product + the one thing the film proves · audience · channels and
formats (9:16 Reels/TikTok/Shorts, 16:9 YouTube/site) · narrated, sound-only or both · length (a range is fine:
the picture and the voice decide the exact length) · CTA per channel · approved claims (only what the brand
already says publicly — a free tier, "no card" etc. go in verbatim) · real product screens available or not.

## 1 · Script and beat map
- No script supplied (only a topic/niche)? Run `create-script.md` first (research, claims ledger, hook choice, script),
  then continue with the beat map below. Hooks: `hook-library.md`.
- One idea per sentence; the product moment named in the order it happens on screen (if the real flow is
  keyword → post → message, the voice says it in that order).
- Keep the brand's must-say lines (e.g. "start free, no credit card") — users notice when they disappear.
- CTA differs per channel: a comment keyword where comments trigger DMs (Instagram), a URL where they do not
  (YouTube/Shorts), an action line on the site (the viewer is already there). The body stays identical so one
  picture serves every variant.
- Beat map: one row per beat — time range, picture, motion, text on screen, voice, SFX. Keep it as an internal
  checkpoint for a requested finished video; show it before building only when plan review was requested. Follow `direction-motion.md` for autonomous capability mixing and primary-clock selection.
- Select approved motion by the beat's meaning (`approved-motion.md`): record the catalog ID, why it helps,
  content source, reserved caption/face areas and sound event. Choose none when the picture already explains
  the line. Approval of a reusable effect does not establish that a depicted result or audience comment is true.

## 2 · Voice (narrated cut) — `create-voice.md`
Generate one continuous take per channel ending (same voice, same settings; `clideo create tts` or `eleven_web`),
transcribe it, check names and the CTA word, then `clideo create align`.

## 3 · Picture
- Source-backed motion: `clideo film` (`film.md`) provides an isolated editable Cinetic/Remotion project. Choose its type/seams/camera/3D only when they serve the beat; keep voice anchors and existing brand/real-UI/safe-zone rules. Return silent scenes and picture events to this workflow, then mix through existing audio tools.
- Start from `templates/create/timeline.html` + `create/kit/` (copy both into the project). Deterministic:
  `seek(t)` is a pure function of t; every beat keyed to a narration word (`at('word')`), never to fixed seconds.
- Real product, never a reconstruction: capture the real app (a production build against a mock with plausible
  data) into state images + element boxes; play them with `Walkthrough` + `AppCard` (a flat browser card that lifts
  off the device screen, eased crops, real cursor targets, a step row with one progress line).
- Devices: `kit/devices.js` (`Studio`, `device(glb, {screen})`, `setFrame`, `point`, `shot`/`mix` camera) — real 3D
  models only when licensed for the use (store/AR models are often not; never commit them); screens as textures
  *inside* the glass, never an HTML screen floating over a model. Screen pages are captured per frame with
  `clideo create frames PAGE frames/<device> --fn setT --fps 60 --scale 2`.
- Safe zones in every format (Reels dead zones; YouTube overlay box) — the template draws them with `&guides=1`.
- For an approved reusable scene, `clideo motion render SPEC OUT.mp4` produces an opaque, silent clip plus
  frame-derived events. Composite it as a scene or cropped panel, then use `clideo motion cues` for the approved
  sounds in the existing mix; see `approved-motion.md` for placement, trimming and private asset resolution.
- **AI-generated scenes (`gflow-cli`):** when the beat needs non-UI visual scenes, backgrounds, or character shots (`@Name`), `gflow image t2i|i2i` (0 Flow credits) or `gflow video t2v|i2v` (Veo 3.1 / Omni, bills Flow credits) can generate assets to composite into the timeline (keep real product screens real). Load the `gflow-cli` skill before invoking.
- Captions for the narrated cut sit in the headline zone; the sound-only cut gets kinetic headlines instead.

## 4 · Fit the voice to the picture
`clideo create retime` adds silence ONLY in existing pauses (sentence ends, real comma pauses) until every
on-screen step has its minimum time; `--fit` lets the picture's own schedule ask for each 0.1 s. Channel
variants: `--tail-take/--tail-words/--tail-from` swap only the CTA sentence. Film length = last word + ~2.3 s hold.

## 5 · Music and SFX — `create-music.md`
A generated or licensed track, extended by whole bars to the film length (`clideo create extend_music`), a
constant bed under the voice (`clideo mix` with `"bedLuUnderVoice": 16`, no ducking), SFX placed on picture
events. −14 LUFS integrated, ≤ −1 dBTP.

## 6 · Render, check, deliver
- Preview first: `clideo create frames … --fps 12 --scale .5` + the mix → a low-res MP4 the user can judge.
- Final: `clideo create frames … --fps 240` (loop until `complete`), `clideo create finish FRAMES 240 MIX OUT.mp4`
  (tmix motion blur → 60 fps → grade → master + `_upload.mp4`).
- `clideo create qc OUT.mp4 …`: size/fps/duration, LUFS/true peak, black stretches, the last 9 s transcribed.
  Look at a contact sheet of every format before reporting.
- Deliver: only the `_upload.mp4` files in the channel folders; masters and alternates in `others/`. For
  Instagram and TikTok also write each channel's own caption as a `.txt` next to its video (profile tone; claims from
  the brand only), following `post-caption.md` (routes to `post-caption-instagram.md` / `post-caption-tiktok.md`) and
  checked with `clideo post-caption --platform instagram|tiktok`. A comment → DM CTA goes only where that automation
  exists (TikTok: only when tested there).
- Hand-off: paths, duration, numbers from qc, what was checked, licences that limit use (voice plan, SFX,
  models) and 2–3 optional changes.

## Artefacts
`project/source/` (timeline.html, kit/, vo/ takes + words + narration, mix/), `assets/` (app states, models, music,
sfx), `frames/` (screen textures), `final/<channel>/…_upload.mp4` + caption.txt, `final/others/`, `review/`.
