# Changelog

## Unreleased — approved local style

- Add Noir Cut / Noir to the main README and guide index, with an approved MATHEUS preview. Record the user’s composition correction: one brief opening explosion, followed by focused organic morphs and clear negative space. Mark Pulso as a rejected cluttered experiment; preserve its source and earlier technical validation.

- Register the user-approved `clideo noir-cut` native style workflow with dependency/font checks and documented render/sound commands. Refine Noir Cut V2 with measured inward fragment motion and per-frame typography contours, material-specific grain and halo calibration, and the dynamic original “Pulso” morph film and sound. Keep the rejected “Caos vira caminho” study as history. Preserve V1 deliveries under `old`; record Matheus’s explicit V2 style approval. Audio-only finalization plus picture stream copy preserves the calibrated grain.

- Initial V1: add the then-unapproved Noir Cut study under `skills/clideo/experiments/noir-cut`: native deterministic title and metaphor renderers, original sound synthesis, measured reference envelope, local tests and style documentation. No active CLI command, default preset or pipeline registration changed.


## 0.15.2 — 2026-11-03
- Golden Hour Anime cast (rig v2), after the user's review of the second Keymatic anime film: limbs are one silhouette from shoulder to fingertips (the ink of every part stroked first, the union filled on top, shaded through a nonzero clip — `cel()`'s even-odd crescents left stripes in fingers and a ring at the wrist); real hands (palm, four fingers of different lengths as phalanx chains with round tips, nails, joint creases); sleeves that grow out of the tee without a seam; sitting with the lap behind the knees; the wave rocks the forearm at the elbow (`waveArm`, `botWaveArm` — the robot's forearm goes up and out so the mitten clears its head).
- Hands: the thumb's side follows anatomy, never the wrist's position (`thumbSide`: palm to the camera and fingers up → towards her midline; flips for fingers down, the left hand and the back of the hand) — before, it swapped sides when a hand crossed the body. Grips wrap what they hold: `hold` (a phone shown to us, the wrist turning it upright, the thumb on the near edge, three fingers round the far one), `grip` + `holdAngle` (a fist round a rope, the thumb over the index, the rope through the fist), `pinch` (a card or stack by its edge), `cradle` (a phone seen from its back, held to type), `flat` (palm down on a surface); `herReach(..., { elbow: "down" })`.
- New example approved by the user: **"Keymatic — no horário certo"** ("right on time", `examples/golden-hour-anime/keymatic-scheduled`): a 30 s sequel about scheduled posts with the same cast — seven shots, three dissolves, a clothesline of painted post cards with clocks, a time-lapse launch on each hour, a rope swing over the valley, a neighbour posting by hand at a window; it reuses the first film's cast and sets. Docs: a guide section with its GIF, the film with its effects and the rig sheet.
- `props2.ts`: post cards, pegs and line, wall clock, sunhat, upright phone, rope swing. `keymatic-rig-sheet.tsx`: wave, phone in hand, sitting, the swing and a right × left hand matrix — render it after any change to the cast. A 6.5-head "realistic" body was tried and rejected by the user; the proportions stay as approved (`references/golden-hour-anime.md`, Character rig rules). The example film's shot files keep their original staging.

## 0.15.1 — 2026-11-03
- `clideo update` without a version now reads the latest release from GitHub when it runs; the background check's cache is only a fallback when GitHub cannot be reached, and it never installs a release older than or equal to the installed one (ask for a version to downgrade on purpose). Before, it installed whatever the cache held: a cache stuck at v0.10.0 replaced an installed 0.15.0 with 0.10.0. Test: the update target in the stale-cache case (91 pass).

## 0.15.0 — 2026-11-03
- **3D b-roll in Blender** — realistic hardware and product shots rendered in Blender Cycles with a transparent background and laid over the take. `clideo blender probe | render | encode | comp`: a scene is one Python script that builds and animates everything (the scene contract, `references/blender-broll.md` §2); `render` builds it and renders RGBA PNG frames on this machine's best GPU (OptiX > CUDA > HIP > Metal > oneAPI > CPU, resumable with `--resume`, the studio HDRI downloaded from Poly Haven, CC0); `encode` makes a ProRes 4444 master with alpha and reports the measured alpha range; `comp` lays the overlay over the take from a time, sized to it, with SFX and/or the take's audio.
- Example approved by the user: **"Meu servidor de IA local"** (`examples/blender-broll/servidor-ia-local/`) — an RTX 3090 flies in, explodes into its layers, the camera closes on the GPU die and its 12 GDDR6X chips, it closes with fans spinning and the light bar on, then the PC assembles Transformers-style (motherboard, CPU, RAM, 360 mm AIO, PSU, the GPU into its slot, case fans, an aquarium case), powers on and turns; all parts procedural at real dimensions; 540 frames at 1080×1920 in 35 min on an RTX 3090. `examples/blender-broll/starter.py` is the minimal scene to copy.
- Look rules learned on it (`blender-broll.md` §4): render the full 9:16 frame so parts enter through the real edges, the object below the chin (`shift_y`); ease and whizz `cubic-bezier(0.9, 0, 0.1, 1)` baked per frame; black hardware lit from above and the sides with the key hidden from glossy rays; fan speeds clear of wagon-wheel stalls; parts leaving for a close-up go far off.
- Docs: a guide section with a GIF, frames over the take and the clip with sound; README gallery tile. Tests: frame specs, HDRI sources, install paths, and encode/comp through real ffmpeg on generated RGBA frames (90 pass).

## 0.14.3 — 2026-11-03
- Typewriter (pack look): every letter now appears exactly where its typebar hits the paper. 0.14.2 printed letters at the line's end (x ≈ 1555 at 1920) while the photographed typebar strikes at x ≈ 625, about 100 px above the print line, so letters and the striking piece were out of step (reported by the user). The geometry now comes from the template's project file (`Typewriter CC (16.x).aep`, a copy read as a RIFX container: layer parenting, transforms, expressions, the text document): machine frames 22.2 % low, the print line 34.1 % below the plate's top, Cutive Mono with the template's −25 tracking, a line feed of 1.667 type sizes, the bail riding the carriage but not the feed, and the template's ending — a line feed, then a linear slide that centres the text. The carriage moves the paper one column left as each typebar falls (1.5 frames after the impact), so the line grows to the left from the strike point; the type size shrinks only as far as keeps every typed letter inside the frame (the template lets long lines run off the left edge). Portrait slides the machine sideways so the strike point sits where the text fits.
- `clideo typewriter-pack` measures each strike sequence's impact frame (soundeleon: 2, 2, 3; it was 2 for all, so one key showed the letter a frame early) and the strike point (0.325 of the width; `--strike-x` overrides). Packs made before keep working with the measured default.
- Pack typing defaults: `returnS` 0.7 (the template's 10-frame line feed and 10-frame slide), shared by picture and sound (`PACK_TYPING`). A frame-rounding slip that sometimes showed the frame before the impact is fixed.
- Geometry moved to `lib/typewriterCarriage.ts` (pure); tests: every letter is centred on the strike point at its impact, no letter leaves the frame at any instant, the text ends centred (16:9 and 9:16, one to three lines); the importer's measurements (84 pass).

## 0.14.2 — 2026-11-03
- Typewriter (pack look) now moves exactly as the After Effects template does (measured on the template's own playback): the line's end stays at a fixed strike point while the carriage — paper, text and the bail together — moves one column left per letter, so the text grows to the left and ends centred, readable the whole time; the machine stays still. 0.14.1 struck every letter at the machine's type guide, which carried long lines off the screen (reported by the user). A carriage return never carries a typed line out of the frame; the final carriage return is gone (the bell stays).

## 0.14.1 — 2026-11-03
- Typewriter (pack look): the carriage now follows the writing like the machine and the After Effects template — every letter is struck at the type guide and the paper moves one column after each impact; a carriage return slides it back and feeds a line; the bell after the last letter returns the carriage so the line starts at the guide (or only as far as keeps a long line inside the frame). Before, the letters appeared in their final place away from the striking typebar (reported by the user). `follow: false` keeps the old still, centred text; `endBell: false` skips the final return and its sound.

## 0.14.0 — 2026-11-03
- **Golden Hour Anime** — a new animation style approved by the user: a hand-painted golden-hour anime film painted per frame in code (low sun, painted cloud bands, multiplane depth with aerial haze, foliage of leaf dabs, cel-shaded characters with a warm wobbling ink line, bloom, split tone, grain), deterministic and cached per render worker (~25 s for a 20 s 1080×1920 film on an M5). `engine/remotion/clideo/lib/anime/` (the generic painter library: sky, clouds, town, foliage, brush, cel, ink, light, camera, fx, finish), `references/golden-hour-anime.md` (look rules, techniques, how to make a film), `examples/golden-hour-anime/` ("Keymatic — golden hour": the robot and the creator, 7 shots). The look was studied from the short film "The Moss Keeper"; no code, frames or assets were copied.
- Docs: 12 named animation styles (grid GIF with Golden Hour Anime, table, guide section with a GIF and the film with sound), README gallery tiles for Golden Hour Anime and Painted Storybook, a use case.
- Test: the anime library's seeded randomness (77 pass).

## 0.13.0 — 2026-11-03
- **Morph UI · Mono and · Flood** — a new animation style: one UI shape, never cut, morphing through app states on a song's beat grid, cursor-driven (clicks, direct-manipulation drags, liquid two-edge indicators), the camera zooming per state, looping. `engine/remotion/clideo/lib/morph.ts` (closed-form springs, cyclic tracks — any frame renders alone and the loop's last frame equals its first —, colour floods from the cursor), `references/morph-ui.md` (rules, workflow: state list on the grid first, one frame per beat, 240 fps + 4-subframe blend to 60 fps), `examples/morph-ui/` (Mono: button → … → toast; Flood: Keymatic's real flow, `variant` and `startBeat` props). Geist/Geist Mono via `clideo setup`, `uiFaces()`. Credit: the open template by @twoclipping; all code is CLIdeo's.
- **`clideo beatgrid`** — BPM, first beat, bar starts and where the song reaches full level (spectral flux, kick-weighted so off-beat hi-hats cannot shift the grid, frame times at window centres). Measured: 125.0 BPM on the reference track; a generated 120 BPM kick track within 20 ms.
- **Typewriter, the After Effects opener look** — `Typewriter` gets a pack mode that matches soundeleon's "Typewriter" opener frame for frame with that template's own assets: photographed typebar strikes (a sequence per letter, the letter on its impact frame, the space bar's sequence on spaces), paper and ink textures, the paper bail, a measured grade (paper ≈ RGB 159, ink ≈ 88, corners ≈ 38 %, machine framed 22.8 % low), flicker, grain, weave, paper jolt; 16:9 as the template and 9:16 with a carriage-return paper feed. **`clideo typewriter-pack`** turns the template's assets into a local pack (never shipped). Cutive Mono (the template's face) is the default font; the bell after the last letter is a new cue.
- **`clideo finalize`** — loudness by a measured gain, with a tanh soft clip and a 4×-oversampled limiter only when the gain would push peaks past the ceiling; the encoded AAC is re-measured and corrected until true peak ≤ −1 dBTP (≤ 5 rounds, best kept). AAC 256k, AudioToolbox `aac_at` when available. Fixes spiky SFX-only clips that came out at +0.8 dBTP (now −2.8 at −14.3 LUFS); voice reels unchanged (−14.1 / −2.1).
- **Docs** — the 11 animation styles named in one place (grid GIF + table: the 8 drawn styles, Painted Storybook, Morph UI · Mono, Morph UI · Flood); the README gallery's duplicated "Drawn b-roll" tile replaced by Morph UI; typewriter and Morph UI sections in the guides; use cases for both.
- Tests: Morph UI tracks and floods, beatgrid, typewriter-pack, the end-bell cue (76 pass).

## 0.12.1 — 2026-11-03
- Content engineering now drives the edit, not only the final check: the edit plan carries a **retention map** (topic by 3 s, ≤ 3 s without an interrupt, re-hook ~40–55 %, payoff 60–85 %, send moment, ending/loop, length — each with its planned time; a rule the take cannot meet is named with the reason) — SKILL.md step 2, `workflow.md` §2; `qa.md` adds the `clideo retention` table to the Gate 2 report.

## 0.12.0 — 2026-11-03
- **TikTok post captions** — `references/post-caption-tiktok.md` from the author's TikTok research dossier: evidence levels (official / historical / ads guidance / practice), For You vs Search, five layers, anatomy and length classes, 20 hook mechanisms, a TikTok search method (Creator Search Insights, content gaps), 2–5 relevant hashtags as an editorial default (not a TikTok rule; no `#fyp`), CTAs with no comment → DM promise unless tested on TikTok, retention coupling, Instagram → TikTok adaptation, a 100-point rubric (85 to pass, critical failures), analytics without false causality, sources O01–O13. `post-caption-tiktok-evals.md`: the 18 acceptance cases, adversarial and maturity tests, pt-BR examples with glosses, a worked demo on the "5 repos" reel (`examples/five-repos/post-caption-tiktok-{search,saves,comments}.txt`).
- **Per-platform pipeline** — `post-caption.md` is now the shared method and router: the delivery target (`safeZone` or the request) decides the caption(s): Reels → Instagram, TikTok → TikTok, `all-platforms` → both, each written for its platform; files `artifacts/post-caption-<platform>.txt` and `~/Desktop/<title> - legenda <platform>.txt`; response modes (caption only, variants, complete, research). The Instagram rules moved unchanged to `post-caption-instagram.md`. SKILL.md step 8, workflow, create mode and language notes updated.
- **`clideo post-caption --platform instagram|tiktok`** — TikTok: hashtag count and length are warnings (editorial default, unverified limit), a comment → DM promise is an error without `--dm-verified`, `--search TERM` checks the opening, `--allow-trend-tag` for a video about a trend tag; both platforms: engagement bait and unverifiable/template claims are warned.
- `sfx.md`: a sound must be the same kind of thing as its event (no UI clicks as footsteps, no phone ping for an idea); generate the right foley when the library lacks it.
- **Docs for agents** — `tests/docs.test.mjs`: every CLI command in the engine.md table and the CLI guide, every reference reachable from SKILL.md, SKILL.md short, no dead links (found `clideo paint` missing from the CLI guide). Use cases renumbered (were duplicated) with the TikTok caption case; English glosses on pt-BR data in the caption references.

## 0.11.0 — 2026-11-03
- **SFX library** — `clideo sfxlib index|find|pick|stats`: a private catalogue of the user's own sound packs (files stay in place; licensed packs are never copied), measured (onset, loudest 10 ms, attack, brightness, hits) and tagged; classified by file name, then folder, then the sound itself; music only when the name says so. `references/sfx.md`: what each category is for, alignment, levels, sources (library → ElevenLabs sound generation → synthesized).
- **Mixer** — `sfx` entries by catalogue id or `find` query + category fallback + `seed`, landed on the picture event by their onset, peak or end (`align`), levelled by their loudest moment (`peakDb`), with `rate`, `durS` and fades; `voice` is optional (animations, b-roll).
- **3D screen camera** — `Screen3D`: a page capture on a plane in 3D, camera keys or presets (`tilt-in`, `push-in`, `flyover`, `orbit`, `throw`), named eases incl. "whizz" (`lib/easeWizz.ts`), depth of field, browser frame, marker/underline/box/circle highlights drawn on the page.
- **Typewriter** — `Typewriter`: letters struck on a fixed grid with seeded misalignment and ink, carriage and paper feed, marks afterwards; Special Elite (Apache 2.0) fetched by `setup`.
- **`clideo broll-sfx screen3d|typewriter`** — sound cues computed from the same props as the render (whoosh at each camera move's fastest moment, marker/pop on highlights, one key per letter with rate jitter, bell on the carriage return), appended to the audio plan. `references/broll-effects.md`.
- **`clideo lut`** — LUT library: index (log per camera vs normal looks), list, detect (a hint, not a verdict), compare (before | after still), apply with `--log CAMERA`, `--strength`, `--prores`. `references/lut.md`.
- **`clideo retention`** — content-engineering check of a finished reel: first visual change, speech start, the first 3 s, words/s, longest stretch without an interrupt, cut bursts, pauses, a mid-reel turn, end after the last word, loop, length — each with its source tag. `references/retention.md` (platform facts vs creator heuristics, from a research pass on 2026-11-03).
- **Painted storybook style** — `clideo paint new|render`: the ClaudeAnimationBase kit vendored in `paint/` (MIT, `paint/UPSTREAM.md`), runtime installed by `setup` (`--skip-paint`).
- `clideo finalize`: spiky audio (SFX-only, typing) goes through an oversampled peak limiter before the linear loudnorm, up to 3 passes — a typewriter clip went from −16.7 LUFS / +3.3 dBTP to −14.3 / −1.5; `LC_ALL=C` so decimals survive a pt-BR locale.
- **README reorganised**: a short overview with a gallery; one guide per topic in `docs/guide/` (captions, editing, effects, audio, animation, retention, create, CLI); short videos with sound in `docs/videos/`; use cases 18–22.
- Tests: `broll`, `sfxlib`, `lut`, `retention` (64 pass).

## 0.10.1 — 2026-11-02
- `examples/animation-styles/`: the eight drawing styles as split-screen b-roll in a real take (paper looks on `PaperCard`, dark looks as a panel band) and its README GIF.
- `clideo update`: a 404 from the releases API (a release still propagating) is no longer cached for a day.

## 0.10.0 — 2026-11-02 (first release)
- **`clideo denoise`** — AI voice noise reduction, local: DeepFilterNet3 (MIT/Apache-2.0) in its own venv, RNNoise fallback; gentle 12 dB default, `--report` with measured noise-floor/speech changes; video in → video out. `references/denoise.md`.
- **`clideo reframe`** — horizontal → vertical with a face-tracking virtual camera (YuNet, MIT): dead zone, eased pans, eyes at a set height in the safe area, hold-then-centre without a face, two-person modes, an editable JSON path, frame-accurate render. `references/reframe.md`.
- **`clideo analyze`** — a measured breakdown of a reference video: shots and pace, palette, motion, on-screen text (macOS Vision), loudness/BPM, transcript with hook/CTA → report.md, analysis.json, contact sheet, timeline. `references/analyze.md`.
- **`clideo dub`** — the same edit in another language: phrase timing, translation slots for the agent, TTS per phrase fitted to its slot, the original music kept (edit stems or MossFormer2 separation, Apache-2.0), captions rebuilt. `references/dub.md`.
- **Releases and updates** — `clideo version [--check]`, `clideo update [vX.Y.Z]`, a daily non-blocking notice, the agent offers updates at preflight; `skills/clideo/VERSION`; `references/releases.md`.
- **Eight drawing styles** documented with a gallery GIF and when to use each (`animated-broll.md` §2, README).
- README: visual use cases for every new tool; `docs/use-cases.md` 13–17.

## 0.9.1 — 2026-11-02
- `clideo silences`: `valleys` lists every clean gap (≤ −38 dB, ≥ 30 ms) with its deepest point, labelled with the words around it. Checked on the "calendário 2030" raw take: all 26 cut points of the posted edit fall inside gaps it reports (the 0.9.0 output covered 7). Whisper word edges can be ~0.3 s off, so the envelope decides the cut and the words only label it.

## 0.9.0 — 2026-11-02
- **Standalone engine**: `clideo setup` builds CLIdeo's own Remotion workspace (`$CLIDEO_ENGINE`, default `~/Developer/clideo-engine`) from `engine/remotion/package.json` (pinned remotion, react, typescript, esbuild, three), downloads Playfair Display Italic (OFL) from Google Fonts, and creates a Python venv (`$CLIDEO_VENV`, default `~/.cache/clideo/venv`). Nothing is cloned. `--from-old DIR` copies compositions (with their registry), `public/clideo/` and local fonts from a previous workspace once (APFS clones). `clideo render`, `check`, the tests and every Python command use it (`scripts/paths.mjs`).
- New `clideo transcribe` (faster-whisper, or mlx-whisper with `--engine mlx`; word probabilities; low-confidence words listed) and `clideo silences` (10 ms RMS envelope: silences with their measured valley `cutAt`, speech blocks, never inside a word).
- Create mode: `clideo create tts` (ElevenLabs API — v4 through Text to Dialogue, older models through Text to Speech, `--list` voices; macOS `say` drafts; any local TTS via `--cmd`), `clideo create music` (ACE-Step 1.5 on this machine or a GPU host over ssh/WSL, installed only with `--install`, aborts on a busy GPU, files copied back), `create/kit/devices.js` (studio, GLB devices with the screen as a texture inside the glass, screen points, camera shots).
- `create frames` falls back to full Chromium, then the installed Chrome, when Playwright's headless shell is missing.
- Docs: every workflow step uses CLIdeo's own commands; work folders live in `$CLIDEO_ENGINE/reels/<reel-id>/`.

## 0.8.0 — 2026-11-02
- **TikTok and YouTube Shorts safe zones** from the author's reference sheets: presets `tiktok` (top 252, bottom 704, sides 120, rail x > 840 from y 360; drawn at 540×960, doubled), `youtube-shorts` (top 240, bottom 380, left 60, right 120, rail x > 880 from y 720) and `all-platforms` (the intersection). Spec `"safeZone"`; `clideo plan` rejects unknown names.
- Engine: `fullWidthBand` narrows centred text around the frame centre when a rail starts in the upper half (600 px on TikTok, 680 on Shorts; Reels unchanged); `SafeSlot` keeps a full-height stage left of a high rail; the QA overlay paints platform side margins.
- `safe-zones.md` per platform with a figure of the four presets over the same frame; SKILL.md hard rule 4, layouts, captions, engine docs; README section "Safe zones: Reels, TikTok and Shorts"; use case 13; tests in `tests/safezones.test.mjs`.

## 0.7.0 — 2026-11-02
- **Post caption** (new pipeline stage 8): the text published with the reel — `references/post-caption.md` (platform facts with dates and sources kept apart from practice and hypotheses; procedure: promise → one goal → hook drafts → body checked against the video → one CTA that exists → keywords + ≤ 5 topical hashtags; shape, length bands, rubric, what to reject, 10 evals). Delivered as `~/Desktop/<title> - legenda.txt` and shown first in the hand-off; create mode's caption `.txt` follows it too.
- New `clideo post-caption CAPTION.txt [--lang pt|en] [--keyword WORD] [--json]`: fails on > 2,200 characters, > 5 hashtags, repeated or topic-less tags (`#viral`, `#fyp`…), Markdown, reach promises; warns on a long first line, stacked CTAs, emojis, caps, a missing comment keyword. Tests in `tests/post-caption.test.mjs`.
- `language.md`: in pt-BR "legenda" is either the burned captions or the post caption. README section "Post caption" with the posted reel's caption; use case 12; `examples/calendario-2030/post-caption.txt`.

## 0.6.0 — 2026-11-02
- **Create mode**: the skill now also makes videos from a brief (ads, product/launch films). `SKILL.md` decides the mode first (edit / create / mixed; one question when unclear) and reads the user's private profile (`~/.config/clideo/profile.md` or `$CLIDEO_PROFILE`).
- New references: `create.md` (intake → script → voice → picture → fit → music → render → deliver), `create-direction.md` (the approved look and every rejected pattern), `create-voice.md`, `create-music.md`, `profiles.md`; `profiles/example.json`.
- New kit `create/kit/` (`walkthrough.js` shared schedule of real app states, `appcard.js` flat browser card with eased crops, cursor and step row, `motion.js` curves/kinetic type/clean lines, `grade.txt`) and `templates/create/timeline.html` (deterministic starter with safe zones for 9:16 and 16:9).
- New `clideo create <tool>`: `align` (script words with Whisper times), `retime` (silence only in existing pauses; `--fit` lets the picture ask for time; per-channel CTA tails), `extend_music` (measured BPM, whole bars), `eleven_web` (ElevenLabs website in the user's Safari, download via history), `frames` (resumable deterministic renderer), `finish` (motion blur, grade, master + `_upload`), `qc`.
- `clideo mix`: `music.bedLuUnderVoice` sets a constant bed measured against the voice (no ducking).
- Validated by reproducing the approved ad's narration timing with the generic `retime` (identical word times).
- README section "Create mode: an ad from a brief" with a 12-moment strip, a walkthrough GIF and the 9:16 vs 16:9 comparison; use case 12; `examples/create-ad/` (beat map, the notes of each review round, delivered numbers, `fit.example.mjs`).
- `eleven_web` acts only in an exact `https://elevenlabs.io/app` tab and checks the page origin before running anything.

## 0.5.0 — 2026-11-02
- **New approved example `examples/calendario-2030/`** (posted by the author): a comparison reel where something on screen explains every line — composition, caption spec, audio plan and a beat table with the notes that shaped v1 → v3. README section with a 10-frame strip and the brush-title GIF; use case 11.
- **`BrushTitle`** engine component: a cinematic title card (blurred, darkened frame; dry-brush strokes with bristles that run out, rough edges and splatter; serif words landing on their spoken times).
- Four more sketchbook panels in `examples/animated-broll/`: `calendario`, `codigo`, `resultados`, `trofeu`.
- `viral-split.md` §6 retention rules; `cutting.md`: reorder whole sentences when the hook's payoff comes late, splice a cleaner retake into a stalled phrase, trim breaths at block heads.
- **Face placement fix** (full mode): the speaker's face now sits as low as the caption room under the chin allows (`captionRoom`, default 80), instead of the video's bottom edge on the frame's bottom. Bottom-aligned zooms pushed the face up with every zoom step (eyes at ≈ y 370 at 1.25 on the "5 repos" take, inside the top dead zone). `fullAnchor: "bottom"` keeps the old placement for reels already posted. `layouts.md` §3: check the eyes per zoom; negative `headGap` tucks the hair under the panel for a large face.
- **Voice chain**: a breath gate before a gentler leveller (`dynaudnorm` max gain 4×, was 8×): breaths and room noise between words sit ~9 dB lower (−49.8 vs −41 dB on the "calendário 2030" take) with phrase-to-phrase spread 1.96 dB (was 1.79). `audio.md`: check camera audio for clipping and rebuild the voice through `adeclip` with blocks matched to the median loudness.
- `viral-split.md`: full-screen b-roll moments (the speaker leaves the frame) alongside full and split.

## 0.4.2 — 2026-11-02
- README: caption styles section (animated hooks GIF; the 4 hook styles × 6 palettes; editorial, accent and CTA cards; simple captions), a "Cut, voice and music" figure from the example reel's real audio, and a stage-moves strip (eased split transition, punch-ins, CTA close-up).
- New `examples/caption-gallery/` (render props for every caption look on black).

## 0.4.1 — 2026-11-02
- Display name **CLIdeo AI** (README, `SKILL.md` title, Codex `display_name`); the skill id, CLI and repository stay `clideo`, so installs and links keep working.
- Repository renamed to **matheusbgodoi/CLIdeo-AI** (GitHub redirects the old `matheusbgodoi/clideo` URLs); install commands updated.
- Logo and README banner: an SD card with a pencil drawing the cut and an AI sparkle, drawn with the vendored sketchbook kit (`docs/logo/`, reproducible).

## 0.4.0 — 2026-11-02
- **Animated b-roll**: the procedural animation toolkit [cth9191/animate](https://github.com/cth9191/animate) (MIT, commit `7e5eb56`) is vendored in `skills/clideo/animate/` with its license (`UPSTREAM.md`; `SKILL.md` renamed `ANIMATE.md` so installers do not list it as a second skill). New `clideo animate <tool>` runs its tools; `clideo setup` installs `playwright-core` into `~/.cache/clideo/animate` and a shim drives the installed Chrome (`--skip-animate` to skip).
- New engine component `PaperCard` (a drawn animation taped in the split panel, clear of the captions and the top dead zone; settle-in and bumps on payoff words).
- New `references/animated-broll.md` (when, styles, gates inside a reel, geometry 1230×600 → 860×419 at top 428, timing to words, build, compose, QA); `viral-split.md` variant "with animation"; broll/workflow/engine/sources updated.
- Example `examples/animated-broll/superpoderes/` — the "Eu dei superpoderes" panel approved by the author (2026-11-02); README section with GIF and beat strip; use case 9.
- Tests: the vendored toolkit builds the example piece.

## 0.3.0 — 2026-11-01
- **Languages**: the caption spec requires `language` (BCP-47); every block carries it and the engine picks connector lists per language (`lib/language.ts`: `pt`, `en`; other languages caption with the connector rules off). `check-plan` warns about languages without lists and pre-0.3 plans. New `references/language.md` (pt-BR specifics, English, adding a language).
- **English option names**: mode `simple` (was `simples`), hook palettes `violet`/`red`/`mint`/`gold`/`orange`/`white`, `enterFrom` `bottom`/`top`/`left`/`right`; Portuguese values from 0.2 plans still render (`lib/legacyNames.ts`). Example renamed `examples/five-repos/` (panel `naked`).
- **CLI inside the skill**: `skills/clideo/scripts/clideo.mjs`, so an installed skill runs its own commands (`node <skill-dir>/scripts/clideo.mjs`); `bin/clideo.mjs` forwards to it. `install` refuses to overwrite itself from the installed copy.
- **Docs**: workflow rewritten around the real pipeline (muted render → mix → mux → finalize) and file names; spec field table (captions.md), audio-plan schema (audio.md), every CLI flag (engine.md), `SpeakerStage`/`PageBroll`/`GitHubBadge`/`SafeSlot` props, project registration, update/uninstall, Claude Code (`/clideo`) and Codex (`$clideo`) usage, Codex metadata (`agents/openai.yaml`), README demo GIF and documentation map.
- `mix.py`: music `gainDb` default −7 (the documented value; was −9).
- Tests: 13 (language lists, required language, 0.2 names).

## 0.2.1 — 2026-11-01
- New default preset **viral split-screen edit** (`references/viral-split.md`): the beat structure, fixed values and build steps of the "5 repos" reel, approved and posted by the author.
- `SKILL.md` and README point to it as the default.

## 0.2.0 — 2026-10-31 — Clideo
- Renamed `crias-video` → **Clideo** (skill `clideo`, CLI `clideo`, engine entry `src/clideo`, media under `public/clideo/`).
- Layouts: `SpeakerStage` with `full`/`split` modes (face-anchored zoom, top panel with gradient seam, eased transitions, hard punch-ins, panel grouping, `enter: cut`), `lib/stage.ts` geometry + `captionTopAt`.
- Captions: `CaptionTrack anchor` — one fixed baseline for every card, editorial height limited to the chin; hook small words wrap to rows of 4; `laranja` palette; caption track is now the **default**.
- B-roll: `key-clip.py` (green dominance keyer, timed black key, preview), `capture-page.sh` (headless Chrome, dark, 2x), `PageBroll` (pan + spotlight + underline), `GitHubBadge` (official mark).
- Audio: `mix.py` (voice leveling chain, sidechain-ducked music with configurable ratio/threshold, clips, SFX), `sfx.py` (whoosh/impact/pop); `make-plan` `join`/`fixesAt`.
- CLI `bin/clideo.mjs`: install, setup, plan, check, render, key, capture, sfx, mix, finalize, sheet.
- References: new `layouts.md`, `broll.md`; rewritten `audio.md`, `engine.md`; example `examples/cinco-repos/`.
- Tests: stage geometry and make-plan join/fixesAt (10 total).

## 0.1.0 — 2026-10-31
- First version of the `clideo` skill: workflow with two approval gates, cutting rules, CRIAs caption track (hook / simples / editorial / cta), Instagram Reels safe zones, motion-overlay rules, audio and QA references.
- Engine: separate Remotion entry `src/clideo` for OpenMontage — caption track timeline with minimum holds, hook cards (glow, caps, serif, swap), editorial cards fitted to the safe band, `SafeSlot` regions with face avoidance, per-reel overlay compositions.
- Scripts: `setup.mjs`, `make-plan.mjs`, `check-plan.mjs`, `finalize.sh` (−14 LUFS two-pass, yuv420p), `contact-sheet.sh`; installer `bin/clideo.mjs`.
- Caption track status: proposed default, pending approval of the 2026-10-31 example render.
