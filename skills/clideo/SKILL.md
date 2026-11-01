---
name: clideo
description: Edit talking-head footage into finished vertical reels (Instagram Reels, TikTok, Shorts) — understand the take from its transcript, cut to the best moments on measured silences, lay it out full-frame or split-screen with b-roll on top (keyed clips, real page captures, GitHub repo badges), burn the CRIAs caption track (colour hook, clean running captions, editorial impact lines, editorial CTA) in one fixed place inside the Reels safe zones, level the voice, add a synced music bed and whooshes, and verify. Use when the user asks to edit, cut or tighten a video, make a reel/short/clip from footage, add captions or "legendas", split screen / tela dividida, b-roll, chroma key, motion graphics, or check safe zones. Renders with Remotion through OpenMontage.
---

# Clideo

Agent-first video editor. Engine: OpenMontage tools + a separate Remotion entry (`src/clideo/`) installed by `clideo setup`; CLI `bin/clideo.mjs` (alias below: `clideo`).

## Hard rules
1. **Never invent a cut point.** Cuts land on speech-block edges or measured silence valleys (≤ −38 dB), never mid-word; final cuts re-encode frame-exact.
2. **Caption what was said, not the script.** Confirm low-confidence words that land in hook, editorial or CTA cards with a second transcription. On-screen facts only from the transcript or the source page; check spoken claims.
3. **One caption place, never on the face.** All cards sit on one baseline (Reels: y 1000); editorial cards grow up only to just under the chin; only a hook may cover the face.
4. **Safe zones always** (Reels: top 420 px, bottom 420 px, right rail x > 840 below y 1100). Overlays never cover the face.
5. **Two gates** — edit plan before rendering, finished reel with QA numbers — unless the user explicitly authorises end-to-end delivery (then record decisions in `edit-plan.md` and report them).
6. **The recording is not altered** beyond cuts, reframes and punch-ins; voice processing is leveling/compression only. Report only checks you ran; surface tool errors verbatim.

## Defaults (Matheus)
**Default preset: viral split-screen edit** (`references/viral-split.md`, approved and posted 2026-11-01) — use it unless the user names another style.
Portuguese captions as spoken · track `hook → simples → editorial (impact) → simples → cta` · `serifFont: "chamberi"` · full-frame on the problem, split screen (b-roll on top, gradient seam) when he points up / "use esse aqui" · CTA close-up · GitHub mark + `owner / name` badges for repos (never URLs) · voice leveled, music bed ducked ~12.5 LU under the voice with the drop on the biggest beat · −14 LUFS · deliver to `~/Desktop` plus a no-music version.

## Workflow (details: references/workflow.md)
0. **Preflight** — `clideo setup --skip-make --skip-pip`; probe the take; stop if it has burned captions/watermarks.
1. **Understand** — transcribe (explicit language) + personal-media `edit_plan`/`edit_transcribe_blocks`; content model (hook, claims, payoffs, CTA, restarts, overlay cues); verify facts; measure the face (layouts.md §3).
2. **Edit plan** — cuts, stage segments (full/split, panels, zooms on cut points), caption spec, b-roll per panel, audio plan.
3. **Cut** — blocks + valleys → `edit_build_sequence` (validates every cut) → frame-exact FFmpeg trim to a ≥ 1.5× intermediate + lossless voice WAV.
4. **Re-time** — re-transcribe the cut; build `spec.json`; `clideo plan` → `clideo check` (must print OK).
5. **Assets** — `clideo key` (green/black/white), `clideo capture` (pages), music via `youtube-downloader` MCP / yt-dlp, `clideo sfx`.
6. **Compose** — per-reel composition in `src/clideo/projects/` (start from `examples/cinco-repos/`); QA render `--scale=0.4` with `showSafeZones`; full render `--muted`.
7. **Audio + deliver** — `clideo mix` → mux → `clideo finalize`; re-transcribe the final and diff; contact sheet; copy to Desktop; open it.

## Commands
```bash
clideo plan --words words_cut.json --spec spec.json --out plan.json --media cut_video.mp4
clideo check plan.json
clideo key clip.mp4 clip.webm --mode green --start 0.2 --preview check.png
clideo capture https://github.com/<owner>/<repo> page.png
clideo render <reel-id|CaptionTrackVideo> plan.json video.mp4 --muted --crf=16
clideo mix audio-plan.json mix.wav        # voice leveling + ducked music + clips + sfx
clideo finalize muxed.mov final.mp4        # -14 LUFS, yuv420p, faststart
clideo sheet final.mp4 sheet.png 10
```

## Read when
| Need | Read |
|---|---|
| The default edit recipe (beats, values, how to start from the example) | `references/viral-split.md` |
| Stage-by-stage procedure, artifacts, delivery | `references/workflow.md` |
| Choosing moments, cut rules, pacing, cut engines | `references/cutting.md` |
| Full vs split stage, face measurement, the fixed caption place | `references/layouts.md` |
| Caption track, modes, roles, hook styles, fonts, word fixes | `references/captions.md` |
| B-roll sources, keying, page captures, GitHub badges, clip timing | `references/broll.md` |
| Dead zones and verification | `references/safe-zones.md` |
| Motion overlays in full-frame (A/B/C, representation, timing) | `references/motion-overlays.md` |
| Voice chain, music + drop sync, SFX, loudness | `references/audio.md` |
| QA checklist and hand-off | `references/qa.md` |
| Setup, CLI, OpenMontage tools, components, props | `references/engine.md` |
| Where each rule came from; resolved conflicts | `references/sources.md` |

## Output contract
`$OPENMONTAGE_DIR/projects/<reel-id>/`: `artifacts/` (words, edit-plan.md, spec.json, plan.json, audio-plan.json, Premiere XML), `assets/` (cut, voice, b-roll, music, sfx), `renders/` (final.mp4, final-sem-musica.mp4), `review/` (contact sheets). Final: H.264 yuv420p 1080×1920, AAC, −14 LUFS. Hand-off: path (opened), duration, what was cut and why, layout/b-roll per segment, caption highlights, audio numbers, facts checked, what was not verified, 2–3 optional changes.
