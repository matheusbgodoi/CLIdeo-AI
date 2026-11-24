---
name: clideo
description: Edit talking-head footage into finished vertical reels (Instagram Reels, TikTok, Shorts) in any spoken language, Brazilian Portuguese included — understand the take from its transcript, cut to the best moments on measured silences, lay it out full-frame or split-screen with b-roll on top (keyed clips, real page captures, GitHub repo badges, or hand-drawn animation that explains what is said), burn the CRIAs caption track (colour hook, clean running captions, editorial impact lines, editorial CTA) in one fixed place inside the Reels safe zones, level the voice, add a synced music bed and whooshes, and verify. Use when the user asks to edit, cut or tighten a video, make a reel/short/clip from footage, add captions or "legendas", split screen / "tela dividida" / "edição viral", b-roll, chroma key, motion graphics, animated or sketch-style b-roll ("animação"), or check safe zones; and write the post caption that goes with the video for each target platform — Instagram Reels and TikTok (description, hook line, one CTA, topical hashtags, TikTok search wording — "legenda pro post", "legenda do TikTok", "legenda viral", copy). Renders with its own Remotion engine. Also renders realistic 3D b-roll in Blender (Cycles, transparent, procedural models — a GPU exploding, a PC assembling) to lay over the take. Also makes UI motion graphics where one shape morphs through app states on the beat (Morph UI · Mono / · Flood) and typewriter titles in the look of the user's After Effects template. Also reconstructs reference videos (reverse-any-video, recreate, replicate) as measured editable CLIdeo projects with native frame/ROI/ink inspection, local layer rendering and every-frame visual/audio comparison. Also CREATES videos from a brief (create mode): product ads, launch films and explainers with real product screens, 3D devices, kinetic type, narration (ElevenLabs API or website, or local TTS), generated music and per-channel CTAs — use when the user asks to make an ad, "fazer um ad", animate a product, a promo, a Reels for a product, or a video from scratch.
---

# CLIdeo AI

Agent-first video editor and maker. Engine: its own Remotion workspace (`$CLIDEO_ENGINE`, entry `src/clideo/`) + Python tools. Every command below is `clideo <command>` = `node <skill-dir>/scripts/clideo.mjs <command>`, where `<skill-dir>` is the folder of this file (normally `~/.agents/skills/clideo`).
## Mode — decide first
- **Edit** — the user brings footage/takes to cut, caption, reframe or turn into a reel → the workflow below.
- **Create** — no footage: an ad, a product/launch film, an explainer, "a Reels for X" → `references/create.md`.
- **Mixed** — their take plus created scenes → create the scenes, then edit them in as b-roll.
Infer mode and editing intent from the request/profile (`references/edit-intent.md`): viral short, long-form, ad or standard. Explicit requests win; clarify only material ambiguity. Viral Reels/TikTok/Shorts use a complementary visual headline + faithful spoken captions (`references/dual-hook.md`) unless overridden.
For **Noir Cut / Noir**, use `references/noir-cut.md` and `clideo noir-cut`: its native backend has its own preflight and does not use `clideo setup`.
Read the user's profile first when it exists (`$CLIDEO_PROFILE` or `~/.config/clideo/profile.md`, `references/profiles.md`): it sets defaults (brand, voice, CTAs, tone), never permissions.
For **reference reconstruction** ("reverse-any-video", "igual a este vídeo"), follow `references/reverse.md` first: source framing/audio/timing override edit presets. For creation/mixed scenes and autonomous direction, read `references/direction-motion.md` and `references/video-craft.md`; Cinetic motion is subordinate (`references/film.md`), not a competing workflow; study/provenance: `references/hyperframes-study.md`.

## Hard rules
1. **Never invent a cut point.** Cuts land on speech-block edges or measured silence valleys (≤ −38 dB), never mid-word; final cuts re-encode frame-exact.
2. **Caption what was said, in the language it was said.** A separate visual headline may complement the speech; never put its copy into transcript words or `script`. Not the script, not a translation. Set the spoken language explicitly (transcriber + spec `language`). Confirm low-confidence words in hook, editorial or CTA cards with a second transcription. On-screen facts only from the transcript or the source page; check spoken claims.
3. **One caption place, never on the face.** All cards sit on one baseline (Reels: y 1000); editorial cards grow up only to just under the chin; only an explicitly chosen legacy spoken-hook card may cover the face; automatic headlines must avoid it.
4. **Safe zones always**, per platform (Reels: top 420, bottom 420, rail x > 840 below y 1100; TikTok: top 252, bottom 704, sides 120, rail x > 840 below y 360; Shorts: top 240, bottom 380, left 60, right 120, rail x > 880 below y 720; `all-platforms` = the intersection; `references/safe-zones.md`). Overlays never cover the face.
5. **Own production decisions** — a finished-video request delegates planning, capability choice, building and internal review. Record decisions in `edit-plan.md`, correct failures, deliver with QA; pause only for requested plan review, indispensable facts or authorization outside scope (`references/direction-motion.md`).
6. **The recording is not altered** beyond cuts, reframes and punch-ins; voice processing is leveling/compression only. Report only checks you ran; surface tool errors verbatim.
## Defaults
**Default preset for viral talking-head shorts: viral split-screen edit** (`references/viral-split.md`, approved and posted by the author 2026-11-01) — use it for that intent unless the user names another style; ads and long-form follow their own brief. Its retention rules (§6, from the posted "calendário 2030" reel): when a demonstration needs it, what the hook points at plays alone for ~3 s; after the hook something on screen always explains the line; panels open with their content; `BrushTitle` for a sketchbook title phrase, `ScalpelTitle` for Spot Ink model-internals lines (`references/spot-ink.md`); no dead air (breaths at block heads trimmed).
Captions in the spoken language (`references/language.md`) · viral opening `openingHook` + `simple` speech; explicit verbatim/legacy track `hook → simple`; then `editorial (impact) → simple → cta` · `serifFont: "chamberi"` · full-frame on the problem, split screen (b-roll on top, gradient seam) when the speaker points up / says "this one" · CTA close-up · "with animation" ("com animação") → drawn panels: on tech/AI topics **Spot Ink v2** (isometric 3D in boiling ink, two spot colours, energy entities, ease-and-whizz cameras; `references/spot-ink.md`, approved 2026-11-03), otherwise sketchbook (`references/animated-broll.md`); an explicitly requested sketch style keeps sketchbook · GitHub mark + `owner / name` badges for repos (never URLs) · voice leveled, music as a **constant bed** (never ducked or automated; `references/audio.md`) with the drop on the biggest beat · −14 LUFS · deliver to `~/Desktop` plus a no-music version, file names and hand-off in the user's language.

## Workflow (details: references/workflow.md)
0. **Preflight** — `clideo doctor --for plan|render|transcribe|mix --json` for the next stage (choose one; `--media` adds ffprobe; `--transcriber mlx` selects that backend). Read-only: no setup, downloads or browsers. Fix reported dependencies only; setup refreshes shared sources, so never repeat it over another active workspace. First installation: `clideo setup` (pinned engine, Python venv, fonts, type-check). `clideo version --check` checks releases (references/releases.md). Probe the take; stop if it has burned captions/watermarks.
1. **Understand** — transcribe with an explicit language; speech blocks from the personal-media MCP (`edit_plan`, `edit_transcribe_blocks`) when it is available, otherwise `clideo transcribe` + `clideo silences` (measured valleys, cutting.md); content model (hook, claims, payoffs, CTA, restarts, overlay cues); verify facts; measure the face (layouts.md §3).
2. **Edit plan** — cuts, stage segments (full/split, panels, zooms on cut points), caption spec, b-roll per panel, audio plan, intent and retention map (complementary opening, early useful answer, motivated changes, proof, send moment, ending/loop — `references/edit-intent.md`, `references/retention.md`). Choose approved motion from narrative function (`references/approved-motion.md`), record what/why/when; no extra effect is a valid choice.
3. **Cut** — validated cut list (personal-media `edit_build_sequence` when available) → frame-exact FFmpeg trim to `cut_video.mp4` (≥ 1.5× delivery size) + lossless `cut_voice.wav`.
4. **Re-time** — re-transcribe the cut → `words_cut.json`; build `spec.json`; `clideo plan` → `clideo check` (must print OK).
5. **Assets** — `clideo lut` (log → Rec.709 and looks, on the cut before compositing), `clideo key` (green/black/white), `clideo capture` (pages) → `Screen3D` 3D camera b-roll, `Typewriter` titles (broll-effects.md), `clideo animate` (drawn panels), `clideo motion` (approved scenes/private assets; approved-motion.md), music via the `youtube-downloader` MCP / yt-dlp, SFX from the user's library (`clideo sfxlib`, sfx.md), generated with ElevenLabs (`clideo sfx gen`; Sonilo optional) or `clideo sfx`.
6. **Compose** — per-reel composition in `src/clideo/projects/` (start from `examples/five-repos/`, or `examples/calendario-2030/` for drawn panels, full-screen b-roll and `BrushTitle`); QA render `--scale=0.4` with `showSafeZones`; full render `--muted`.
7. **Audio + deliver** — `clideo broll-sfx` cues + `clideo mix` → mux → `clideo finalize`; re-transcribe the final and diff; `clideo retention` (content-engineering check, retention.md); contact sheet; copy to Desktop; open it.
8. **Post caption, per target platform** (`references/post-caption.md` routes): Reels → Instagram caption (`post-caption-instagram.md`); TikTok → TikTok caption (`post-caption-tiktok.md`: search wording, 2–5 relevant tags as an editorial default, no DM promise unless tested on TikTok); `all-platforms` → both, each written for its platform. One promise, one CTA that exists there, nothing the video does not show; `clideo post-caption FILE --platform instagram|tiktok` must print OK; `~/Desktop/<title> - legenda <platform>.txt`, shown first in the hand-off.

## Commands
```bash
clideo setup [--skip-pip] [--engine DIR]
clideo transcribe take.wav words_raw.json --lang pt --model medium
clideo silences take.wav silences.json --words words_raw.json
clideo denoise take.mp4 take-clean.mp4 [--strength 12]    # AI noise reduction, before the voice chain
clideo reframe take-16x9.mp4 take-9x16.mp4 [--zoom 1.4]   # face-tracking crop of a horizontal take
clideo analyze reference.mp4 ref/ [--vision 256m|500m]     # measured breakdown, optional local SmolVLM2
clideo dub prepare|voice|words|mix ...                     # the edit in another language
clideo plan --words words_cut.json --spec spec.json --out plan.json --media cut_video.mp4
clideo check plan.json
clideo key clip.mp4 clip.webm --mode green --start 0.2 --preview check.png
clideo capture https://github.com/<owner>/<repo> page.png
clideo render <reel-id|CaptionTrackVideo> plan.json video.mp4 --muted --crf=16
clideo lut apply cut.mp4 graded.mp4 --look Venice [--log apple] [--strength 0.8]   # LUT library (lut.md)
clideo sfxlib index "<sfx folder>" · find "whoosh short" · stats                     # the user's SFX catalogue (sfx.md); `clideo sfx gen "PROMPT" OUT.wav --dur S` = ElevenLabs SFX
clideo render Screen3D|Typewriter props.json clip.mp4 --muted                         # b-roll effects (broll-effects.md)
clideo broll-sfx screen3d|typewriter props.json --at S --plan audio-plan.json         # their sound cues
clideo motion list · render SPEC OUT · import ID SOURCE · resolve ID · cues EVENTS --out CUES   # approved motion (approved-motion.md)
clideo film list|new|setup|check|render|still|inspect|events|cues ...  # isolated source-backed motion; direction-motion.md, film.md
clideo mix audio-plan.json mix.wav        # voice leveling + constant music bed + clips + sfx (catalogue ids, aligned)
clideo retention final.mp4 --words words_final.json --lang pt   # hook, pace, pauses, re-hook, length
clideo finalize muxed.mov final.mp4        # -14 LUFS, yuv420p, faststart
clideo sheet final.mp4 sheet.png 10
clideo post-caption post-caption-tiktok.txt --platform tiktok --search "repositórios do GitHub"   # per-platform caption rules
clideo animate build|still|export <piece-dir> ...  # drawn b-roll (animate/ toolkit)
clideo paint new|render <piece-dir> ...              # painted storybook characters (paint/ kit)
clideo noir-cut check|render|sound ...               # native 16:9 Noir Cut title/b-roll style, no browser
clideo beatgrid song.mp3 --json beats.json           # BPM, first beat, bars (Morph UI, beat edits)
clideo blender render scene.py frames/ · encode frames/ overlay.mov · comp take.mp4 overlay.mov out.mov   # 3D b-roll (blender-broll.md)
clideo typewriter-pack "<template assets>" --name typewriter-x   # a typewriter template → a local pack
clideo create tts|eleven_web|music|align|retime|extend_music|frames|finish|qc ...  # create mode (references/create.md)
```
Every flag: `references/engine.md`. Engine workspace: `$CLIDEO_ENGINE` (default `~/Developer/clideo-engine`).

## Read when
| Need | Read |
|---|---|
| Autonomous direction/capability mixing; Cinetic motion; prompt intent, opening and protected placement | `references/direction-motion.md`; `references/film.md`; `references/edit-intent.md` → `references/dual-hook.md` (+ `references/dual-hook-evidence.md`) |
| Default edit recipe; stage-by-stage procedure, artifacts and delivery; "edit farm aura" (cinematic letterboxed founder edit); **Graffiti Cut** (group/event story on farm aura: tracked sketch, spray, halftone, cut-outs, polaroids, real-clock timer) | `references/viral-split.md`; `references/workflow.md`; `references/farm-aura.md`; `references/graffiti-cut.md` |
| Spoken language, pt-BR specifics, adding a language | `references/language.md` |
| Choosing moments, cut rules, pacing; horizontal take → vertical face tracking | `references/cutting.md`; `references/reframe.md` |
| Full vs split stage, face measurement, the fixed caption place | `references/layouts.md` |
| Caption track, spec fields, modes, hook styles, fonts, word fixes | `references/captions.md` |
| The post caption ("legenda pro post"): which platform gets which caption, shared method, delivery | `references/post-caption.md` |
| Instagram Reels caption: facts, shape, ≤ 5 hashtags, comment → DM, rubric, evals | `references/post-caption-instagram.md` |
| TikTok caption: For You vs Search, hooks, TikTok SEO, hashtags, CTAs, rubric, analytics, sources | `references/post-caption-tiktok.md` (+ `post-caption-tiktok-evals.md`) |
| B-roll sources, keying, page captures, GitHub badges, clip timing | `references/broll.md` |
| Drawn/animated b-roll in the split panel (styles incl. painted storybook, timing, `PaperCard`) | `references/animated-broll.md` |
| 3D screen camera over a page capture (ease and wizz, highlights), typewriter titles (the AE opener look with the user's pack), their SFX | `references/broll-effects.md` |
| 3D b-roll in Blender: scene contract, look rules (ease and whizz, lighting black hardware, 9:16 frame), render settings, the approved example | `references/blender-broll.md` |
| Morph UI · Mono / · Flood: one shape morphing through app states on a beat grid (product demos, ads, b-roll) | `references/morph-ui.md` |
| Golden Hour Anime: a hand-painted anime film look for character stories (library, look rules, example) | `references/golden-hour-anime.md` |
| Noir Cut / Noir: dark grainy paper, brief opening burst and focused organic morphs (native 16:9) | `references/noir-cut.md` |
| Spot Ink: the "com animação" look for tech/AI reels — look, rig, motion, panel geometry, scene contract, parallel scene agents, `ScalpelTitle`/`ImpactTitle`, his caption/SFX/music rules | `references/spot-ink.md` (+ `spot-ink-api.md`) |
| The user's SFX library: catalogue, what each sound is for, alignment, levels; generated SFX on request | `references/sfx.md`; "gere os sfx" (spotting, prompts, cue sheet, takes, checks, levels): `references/sfx-design.md` |
| LUTs: log vs normal, looks, strength | `references/lut.md` |
| Content engineering: hook, pace, re-hook, loop, length — rules with sources and the check | `references/retention.md` |
| Dead zones and verification | `references/safe-zones.md` |
| Motion overlays in full-frame (A/B/C, representation, timing) | `references/motion-overlays.md` |
| Automatically choose approved search, comment, title, shutter and typing/click treatments: what, why, when, specs and pending families | `references/approved-motion.md` |
| Voice chain, audio plan, music/drop sync and loudness; noise reduction engines and strength | `references/audio.md`; `references/denoise.md` |
| QA checklist and hand-off; setup, every CLI flag, transcription, components, props | `references/qa.md`; `references/engine.md` |
| Create mode: intake → script (from a bare topic: research, claims ledger, hooks) → voice → picture → fit → music → render → deliver | `references/create.md`; `references/create-script.md`; `references/hook-library.md` |
| Create mode look: kinetic type, clean lines, real UI cards, what was rejected; generated UGC creator reel with a thumb-driven phone POV | `references/create-direction.md`; `references/ugc-phone-pov.md` |
| Narration engines (ElevenLabs API/website, local TTS), writing for TTS, fitting the take | `references/create-voice.md` |
| Music generation, extending by bars, SFX, the constant-bed mix | `references/create-music.md` |
| User/brand profile: where it lives, what it holds | `references/profiles.md` |
| Reference reconstruction, frame/ROI/ink measurement, native layer render and comparison | `references/reverse.md`; `references/analyze.md`; `references/video-craft.md`; `references/hyperframes-study.md` |
| Dubbing / localization of an edit | `references/dub.md` |
| Versions, `clideo update`, cutting a release | `references/releases.md` |
| Where each rule came from; resolved conflicts | `references/sources.md` |

## Output contract
`$CLIDEO_ENGINE/reels/<reel-id>/`: `artifacts/` (words_raw.json, words_cut.json, edit-plan.md, spec.json, plan.json, audio-plan.json, Premiere XML), `assets/` (cut_video.mp4, audio/cut_voice.wav, b-roll, music, sfx), `renders/` (final.mp4, final-no-music.mp4), `review/` (contact sheets), `artifacts/post-caption-<platform>.txt`. Final: H.264 yuv420p 1080×1920, AAC, −14 LUFS. Hand-off, in the user's language: the post caption(s) first (ready to paste, labelled by platform), then path (opened), duration, what was cut and why, layout/b-roll per segment, caption highlights, audio numbers, facts checked, what was not verified, 2–3 optional changes.
