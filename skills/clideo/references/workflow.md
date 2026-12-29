# Workflow — raw take to published-ready reel

Stages, in order. **Gates are internal checkpoints** for a requested finished video: write decisions into `edit-plan.md`, inspect/correct the result and deliver with evidence. The agent owns routine production choices. Pause at the plan only when the user requests plan review or an indispensable fact/authorization is missing. See `direction-motion.md`; a plan-only request stops after the plan, and delivery never implies publication.

`clideo <command>` = `node <skill-dir>/scripts/clideo.mjs <command>` (SKILL.md). Work in `$CLIDEO_ENGINE/reels/<reel-id>/` (kebab-case id; default workspace `~/Developer/clideo-engine`); run `clideo mix` from there (audio-plan paths are relative to the current directory). Put media the renderer reads under `$CLIDEO_ENGINE/public/clideo/<reel-id>/`.

| # | Stage | Output (in the reel's folder) | Gate |
|---|---|---|---|
| 0 | Preflight | engine ready, take probed | — |
| 1 | Understand | `artifacts/words_raw.json`, speech blocks, content model notes | — |
| 2 | Edit plan | `artifacts/edit-plan.md`: cuts, stage, caption spec, b-roll, audio | **Gate 1: resolve and validate the plan** |
| 3 | Cut | `assets/cut_video.mp4`, `assets/audio/cut_voice.wav` (+ Premiere XML with personal-media) | — |
| 4 | Re-time | `artifacts/words_cut.json`, `artifacts/spec.json`, `artifacts/plan.json` (checked) | — |
| 5 | Assets | keyed WebMs, page captures, music, SFX (under `public/clideo/<reel-id>/` and `assets/`) | — |
| 6 | Compose + render | `src/clideo/projects/<reel-id>.tsx`, `renders/video-muted.mp4` | — |
| 7 | Audio + QA | `assets/mix.wav`, `renders/final.mp4`, `review/` | **Gate 2: inspect, fix and deliver** |
| 8 | Post caption(s), one per target platform | `artifacts/post-caption-<platform>.txt` (checked), `~/Desktop/<title> - legenda <platform>.txt` | shown first with the video |

## 0. Preflight
- Resolve intent and constraints (`edit-intent.md`): explicit request > profile > video type/platform. For a new viral short, plan a complementary headline and faithful spoken captions; persist `editingIntent`, `hookStrategy` and `openingHook` as documented in `dual-hook.md`. Ads, long-form and caption-only work do not inherit viral pacing automatically.
- Run `clideo doctor --for plan|render|transcribe|mix --json` for the next stage (choose one workflow; add `--media` for planning with media duration, `--transcriber mlx` for that backend). Resolve only reported missing dependencies. First installation uses `clideo setup`; refresh engine sources with `clideo setup --skip-pip` only when an engine update is needed and the shared workspace is safe to modify. Ordinary preflight does not rewrite engine sources.
- A long recording (a class, a live, a screen session, anything where minutes of nothing separate the good parts): `clideo deadtime REC decisions.json --lang pt --render rough.mov` first. It needs no review, and its chapters and short candidates say where to work (cutting.md §8). Continue with `rough.mov` as the take.
- A horizontal (16:9) take for a vertical reel, or a vertical one whose face leaves the safe zone: `clideo reframe` first (reframe.md), before cutting. Audible room noise: `clideo denoise` before the voice chain (denoise.md). A reference video from the user: `clideo analyze` and read its report before planning (analyze.md).
- Probe the take: `ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate:format=duration -of json <take>`. Note rotation, fps, audio.
- If the take already has burned captions or a watermark, stop and say so (captions would collide).

## 1. Understand (cutting.md §2, language.md)
- Identify the spoken language. Transcribe with it set explicitly (`clideo transcribe take.wav words_raw.json --lang pt`).
- Speech/silence map: personal-media MCP `edit_plan` + `edit_transcribe_blocks` when available; otherwise `clideo silences take.wav silences.json --words words_raw.json` (cutting.md §4).
- Content model: hook candidates, claims, payoffs, CTA, restarts, overlay cues, doubtful words/facts. Check spoken facts against their sources. Measure the face (layouts.md §3).

## 2. Edit plan → Gate 1
One short internal decision record, shown early only when requested:
- **Cuts**: kept blocks (in/out, text), removed (reason), target duration.
- **Stage**: segments `full`/`split` with panel ids and zooms; mode changes on cut points (layouts.md).
- **Opening**: spoken hook, independently authored visual headline (or explicit verbatim/none override), why they complement, promise/proof source, first useful answer time, measured face/proof exclusions and reading hold (`dual-hook.md`).
- **Caption spec**: block ranges with modes — legacy/verbatim hook (style + palette + keyword), simple under a complementary opening, editorial lines (hero/serif words), CTA (captions.md §1).
- **B-roll per panel**: source, trim, key/capture, the word each key moment lands on (broll.md); for a drawn panel, what is drawn and the word each beat lands on (animated-broll.md).
- **Overlays** (full-frame only): line → representation → timing class (motion-overlays.md).
- **Approved motion** (`approved-motion.md`): choose autonomously from the line's narrative job, then record ID or `none`, what it explains, exact sourced copy, slot/face exclusion, reveal/hold anchor and sound event. Reuse an approved style without asking the user to remember its name. The current take still follows this plan/QA workflow; pending Envato variants are not approved by family association.
- **Audio**: music source/decision and drop target, SFX events, loudness target.
- **Retention map for viral intent** (retention.md §2), each with its planned time in the cut: the topic said by 3 s and the hook complete by 6 s (first frame already content); the longest planned stretch without an interrupt (≤ 3 s: cut, punch-in, b-roll, panel or graphic) and no bursts of 3+ cuts under 0.8 s; a real turn if useful (40–55 % is only a review prompt), the first useful answer early and deeper proof afterwards; the one "send moment"; the ending (≤ 1.5 s after the last word; loop back into the first line or frame when the material allows); the target length (25–45 s for a talking head). A rule the take cannot meet is named in the plan with the reason (e.g. a deliberate silent hook hold).
- **Words to confirm**: low-confidence words that will appear in hook/editorial/CTA.
Write it in the user's language and go on to the cut. Stop here only when the user asked to see the plan, or a fact or a yes that nobody else can give is missing.

## 3. Cut (cutting.md §4)
- Validated cut list: personal-media `edit_build_sequence` (checks every cut point, writes Premiere XML) when available; else cut points from `silence_cutter` / measured valleys.
- Frame-exact re-encode from the original take (never `-c copy`): `cut_video.mp4` at ≥ 1.5× the delivery size (4K source → 1620×2880, so stage zooms stay sharp) and the voice losslessly: `cut_voice.wav` (`pcm_s24le`, 48 kHz).
- Punch-ins are not baked: the stage zooms at render time (layouts.md §4).

## 4. Re-time
- Re-transcribe the cut (it also verifies the edit) → `words_cut.json`. Any clipped word or false start → back to stage 3.
- Map the approved caption spec onto `words_cut.json` indices → `spec.json` (captions.md §2; `language` required).
- `clideo plan --words words_cut.json --spec spec.json --out plan.json --media ../assets/cut_video.mp4`
- With a stage, put its measured geometry and segments in the spec as `stage` (layouts.md §4): the check then also fails when a zoom would push the face under the interface or behind the captions, before anything is rendered.
- `clideo check plan.json` must print `OK`; fix warnings about delayed cards, one-word cards and languages without connector lists.

## 5. Assets (broll.md, audio.md)
`clideo key` for green/black/white backgrounds (check `--preview`), `clideo capture` for pages, `clideo animate` for drawn panels (animated-broll.md), cleared or original music (studio-score.md), `clideo sfx` for whooshes/impacts.

For an approved motion selection, write its spec from the **cut** transcript, `clideo motion render SPEC OUT`, and preserve the generated event sidecar. `clideo motion resolve ID` supplies an approved private asset; if absent, import the exact source with `clideo motion import ID SOURCE`. `clideo motion cues EVENTS --at S --out CUES.json` maps visible click/typing events into existing mixer entries. Missing assets are explicit errors. For viral edit intent, the split-screen plan, early hook answer and fixed caption place remain the structure; render only effects that earned a place in the plan.

## 6. Compose + render
- Captions over the plain take: render `CaptionTrackVideo` (no composition needed).
- Stage, b-roll or overlays: copy `examples/five-repos/five-repos.tsx` (full/split stage) or `templates/ReelWithOverlays.tsx` (overlays in full frame) into `src/clideo/projects/<reel-id>.tsx`, register it in `projects/index.ts` (engine.md), measure the face, implement the plan.
- Approved motion MP4s are opaque standalone scenes: compose as deliberate covers or cropped/scaled panel sources, below captions, and verify the final slot/face geometry. They are not transparent overlays or a replacement for the take. Add event cues to the audio plan with the same composition offset and trim.
- QA render first: `"showSafeZones": true` in a copy of `plan.json`, `clideo render <id> plan-qa.json qa.mp4 --scale=0.4`; contact sheet; fix.
- Final render, muted (audio is mixed separately): `clideo render <id> plan.json ../renders/video-muted.mp4 --muted --crf=16`.

## 7. Audio, deliver, QA → Gate 2 (audio.md, qa.md)
- `clideo mix audio-plan.json mix.wav`.
- Mux: `ffmpeg -i video-muted.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a pcm_s24le muxed.mov` → `clideo finalize muxed.mov final.mp4` (−14 LUFS, TP −1.5 target so AAC stays ≤ −1, H.264 yuv420p, AAC 256k, faststart). For verified H.264 yuv420p picture add `--copy-video` to keep the existing video stream.
- `clideo faces final.mp4 --plan plan.json --sheet review/faces.jpg` must exit 0 when a person is on camera (qa.md). Fix the framing and render again until it does.
- Re-transcribe `final.mp4` and diff against `words_cut.json`; measure loudness; contact sheet into `review/`.
- Deliver one finished mix to the requested location in the user’s language. Include the result, evidence and limitations from SKILL.md.

## 8. Post caption per target platform (post-caption.md)
- Which caption(s): from the request or the spec's `"safeZone"` — `instagram-reels` → Instagram (`post-caption-instagram.md`), `tiktok` → TikTok (`post-caption-tiktok.md`), `all-platforms` → both, each written for its platform (post-caption.md §1).
- From the transcript and the edit plan: promise → one primary goal → 6–10 hook drafts → body checked against the video → one CTA that exists on that platform → the subject in searchable words + topical hashtags (Instagram ≤ 5, a platform limit; TikTok 2–5 relevant, an editorial default).
- `clideo post-caption artifacts/post-caption-<platform>.txt --platform <platform> [--lang pt|en] [--keyword WORD] [--search "TERM"]` must print OK; copy to `~/Desktop/<title> - legenda <platform>.txt`.
- In the hand-off each caption comes first, labelled by platform, as it will be pasted (plain text), then ≤ 3 lines of diagnosis and one alternative angle. When the user asks only for a caption (any video, even one not edited here), run only this stage.

## Shortcuts
- **Captions only** (user hands an already-edited reel): stages 1 → 4 → 6 with `CaptionTrackVideo` rendered **without** `--muted` (the take's own audio plays) → `clideo finalize` → QA. Gate 1 = the caption spec only.
- **Plan only**: stop after Gate 1.
- **No take at all** (an ad or a film from a brief): create mode (`create.md`); mixed requests create the scenes there and edit them in here.

## Multi-clip story edits (lessons of the Graffiti Cut reel, 2026-11-11) [practice]
When lines from many clips are re-placed on a music grid, the word times of the raw transcripts no longer describe the
film. Before rendering captions, **force-align each captioned line on the audio that is actually placed in the mix**
(`clideo create align LINE.wav LINE.txt OUT.json --lang pt`, wording checked by ear). After the render, three measured
checks are part of delivery (`examples/graffiti-cut/source/verify.py`): every line and narration re-transcribed from the
final and compared with the plan; each music drop against the picture cut it belongs to (same frame); the offset between
caption words and the words heard (median ≤ ~0.15 s). Remove superseded review stills as soon as a fix is rendered: the
user opens that folder and will judge an old frame.
