# Generated UGC creator reel with a phone POV demo

Status: **approved method** — Matheus posted the "Afiliada, QUERO" Keymatic reel (v8, 2026-11-09) built this way.
Use when the brief is a realistic "real person filmed it on her phone" reel: an AI-generated creator talks to the selfie
camera, then a POV shot shows her thumb operating a phone whose screen is a rendered iOS flow (lock screen,
notifications, Instagram, an app switcher, another app). Production record of the reference piece:
`~/Documents/Keymatic/Design/Marketing/keymatic-motion/02-reel-quero-pov/docs/PIPELINE.md` (on Matheus's machine).

Each rule below cost at least one rejected version. Read the checklist before the first render, not after feedback.

## 1. Shape
| Shot | Picture | Voice |
|---|---|---|
| Hook selfie (≈5 s) | Video model take from an approved start frame | The take's own voice |
| POV demo (≈15 s) | Video model take with a **flat chroma-green phone screen** + real thumb gestures; the UI is rendered and composited | Off-screen; any voice works (no lips) |
| Reaction / CTA selfies | Video model takes from the same room and character | The takes' own voices |

Start frames: one phone, one bed/room, same clothes in every shot; image references = the approved character sheet.
Pass the first take's audio as `audio_references` to every later take so the voice stays the same person.

## 2. Voice — do / never
- **Never time-stretch or pitch-warp a voice to hit lip sync.** It reads as robotic immediately (v4 rejected).
- **Never patch a single word** inside a take's sentence with another voice: residue of the old word stays audible
  ("xóp, Shopee", v5 rejected). If a phrase must be replaced, replace the whole phrase and only where it fits a
  natural silence, unstretched.
- A cloned/TTS voice placed over moving lips still sounds AI to the author even when every word is right. Prefer
  regenerating the selfie take so the video model speaks the line itself; keep clones for off-screen lines.
- Cut cloned speech only on its own silences; a stop-consonant closure (/k/, /p/, /t/) is a clean cut point. Centre a
  shorter cloned word inside the mouth's word rather than aligning onsets, or the following pause feels like a stall.
- Brand words: video models mispronounce English-spelled brands. On 2026-11-09 Seedance 2.5 said "Shopee" as an open
  "xóp" both with the brand spelling and with the Portuguese phonetic spelling "Xôpi" plus a pronunciation note. Tell
  the user before spending: there is no guaranteed fix; budget a retry, or choose a script that avoids the word in
  the lip-synced shots and puts it in an off-screen line or in captions.
- Verify every regenerated line with two recognisers (`clideo transcribe --model medium` and personal-media Apple
  SpeechAnalyzer) and look at the waveform of brand words; recognisers map unknown brands to known ones ("Shop").

## 3. Prompting the selfie takes (Seedance 2.5 `omni_reference`, via Higgsfield)
Pin the language three ways ("native Brazilian Portuguese (pt-BR)", the city accent, "no Spanish, no European
Portuguese, no English accent"); describe delivery as unscripted conversation with a breath before the line and uneven
pacing ("not a voice-over, not announcer-like"); "lip movements match every syllable"; give the line enough duration
(≈3.2 words/s) — a rushed line mangles hard words. Write keyword CTAs in lowercase inside the quote ("comenta quero") so
they are not read as acronyms; the caption track can still show "QUERO".
Observed Higgsfield quotes (heuristic, 2026-11-09): 1080p ≈ 16 credits/s, 720p ≈ 7 credits/s. State the balance and
the cost of one attempt per take before generating; with a thin balance there is no retry.

## 4. The POV phone screen
- **Track, then render from the thumb.** Fit the green quad per frame with RANSAC edge lines that drop edges occluded
  by the thumb, smooth with a centred kernel (no lag), and map the thumb tip into screen UV with the inverse homography.
  Every UI event (unlock, tap, press state, gesture progress) is driven by the measured thumb, never by a fixed clock.
- **Read the plate before mapping a gesture.** Make a numbered contact sheet of the plate frames around each gesture and
  name the moves. The reference app-switcher gesture had three: thumb up (cards shrink only) → thumb repositions (nothing
  moves) → thumb drags sideways (cards slide with it) → tap. Mapping two moves to one animation (v7, v8 draft) was
  rejected twice.
- The previous app sits on the side the thumb drags **from**, and slides with the thumb. While a card is still shrinking
  from full screen, neighbours stay off-screen (position them relative to the shrinking card, not at their final slot).
- iOS push: the new screen slides in **over** the old one (z-order), the old one shifts left and dims.
- Lock-screen notifications: irregular ≈0.4 s spacing, about five arrivals, the last landing during the unlock swipe so
  the flow does not stop dead; each with an iPhone-like two-note glass chime (`clideo sfx gen`), not generic pings.
- Home wallpaper = the lock-screen photo, unblurred; badges outside the clipped icon; no duplicate Dynamic Island when
  the plate's phone has one; app launch grows from the icon with a clip-path, no "jelly" scaling.
- Partial re-renders must use the same device scale factor as the original frames, or compositing fails on shape.
- Composite with the filmed-screen look (colour shift, lifted blacks, bloom, moiré, reflections, ISP sharpening, noise).

## 5. Edit
- Captions: Clideo CaptionTrack, `simple` running captions at one fixed baseline under the faces, `contrast: "outline"`
  over phone/bed footage, plus a few `editorial`/`cta` punch cards on the keywords (≤ 1 per 6–8 s) with one accent
  colour. Locate punch words by their neighbours (`comenta` followed by `quero`), never by first occurrence.
- Remotion only resolves media under the engine workspace `public/`; copy the picture there before `clideo render`.
- When a take is replaced, re-check every per-take setting attached to the old one (crop/reframe, trims, nudges).
- Shutter-burn overlay + shutter/film-burn SFX on cuts, title in Instagram "Classic" boxes, sticker never over captions.

## 6. Delivery checklist
Post caption by the full Instagram method (6–10 hooks → 2–3 finalists → `clideo post-caption … --keyword WORD` OK),
in-app auto-captions off, AI label on, the comment→DM automation live, illustrative numbers labelled on screen.
