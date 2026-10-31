# Workflow — raw take to published-ready reel

Stages, in order. **Gates** = stop, show the user, end the turn, wait for approval. Never skip a gate because an earlier "go ahead" was given; approval is per gate. Exception: the user explicitly asks for end-to-end delivery ("edit 100% and leave it on my desktop") — then keep going, write every decision into `edit-plan.md`, and report them at the end.

| # | Stage | Output (in `projects/<reel-id>/`) | Gate |
|---|---|---|---|
| 0 | Preflight | engine ready (`scripts/setup.mjs`), take probed | — |
| 1 | Understand | `artifacts/words.json`, content model notes | — |
| 2 | Edit plan | `artifacts/edit-plan.md`: cut list, caption spec, overlay plan, music/SFX | **Gate 1: approve the plan** |
| 3 | Cut | `renders/cut.mp4` (+ Premiere XML if personal-media) | — |
| 4 | Re-time | `artifacts/words-cut.json` (re-transcribed cut) | — |
| 5 | Captions + overlays | `artifacts/plan.json` (checked), project composition if overlays | — |
| 6 | Render + audio | `renders/final.mp4` | — |
| 7 | QA | `artifacts/qa.md` + contact sheets | **Gate 2: approve the reel** |

Work in `$OPENMONTAGE_DIR/projects/<reel-id>/` (kebab-case id). Put media the renderer reads under `remotion-composer/public/clideo/<reel-id>/`.

## 0. Preflight
- `node <skill>/scripts/setup.mjs` (idempotent; `--skip-make --skip-pip` when already set up).
- Probe the take: `ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate:format=duration -of json <take>`. Note rotation, fps, audio.
- If the take already has burned captions or a watermark, stop and say so (captions would collide).

## 1. Understand (cutting.md §2)
Transcribe (`transcriber`, explicit language), build the speech/silence map and the content model: hook candidates, claims, payoffs, CTA, restarts, overlay cues, doubtful words/facts, face box.

## 2. Edit plan → Gate 1
One short document the user can approve in a minute:
- **Cuts**: kept blocks (in/out, text), removed (reason), target duration.
- **Caption spec**: block ranges with modes — hook (style + palette + keyword), simples, editorial lines (with hero/serif words), CTA (captions.md §1).
- **Stage**: segments `full`/`split` with panel ids and zooms; mode changes on cut points (layouts.md).
- **B-roll per panel**: source, trim, key/capture, the word each key moment lands on (broll.md).
- **Overlays** (full-frame only): line → representation → timing class (motion-overlays.md).
- **Audio**: music source/decision, SFX events, loudness target.
- **Words to confirm**: low-confidence words that will appear in hook/editorial/CTA.
Show it, end the turn.

## 3. Cut (cutting.md §4)
personal-media flow when available, else `silence_cutter` + frame-accurate FFmpeg re-encode. Apply punch-in alternation now (before captions) if planned.

## 4. Re-time
Re-transcribe `cut.mp4` (verifies the edit too) → `words-cut.json`. Compare its text with the planned text; any clipped word or false start → back to stage 3.

## 5. Captions + overlays
- Map the approved caption spec onto `words-cut.json` indices → `spec.json`.
- `node <skill>/scripts/make-plan.mjs --words words-cut.json --spec spec.json --out plan.json --media <cut.mp4>`
- `node <skill>/scripts/check-plan.mjs plan.json` must print `OK`; fix warnings about delayed cards and one-word cards.
- Overlays: copy `templates/ReelWithOverlays.tsx` into `src/clideo/projects/<reel-id>.tsx`, register it, measure the face box, implement the planned overlays.

## 6. Render + audio
- `cd $OPENMONTAGE_DIR/remotion-composer && npx remotion render src/clideo/index.ts <CaptionTrackVideo|reel-id> ../projects/<id>/renders/captioned.mp4 --props=../projects/<id>/artifacts/plan.json`
- Music/SFX/loudness per `audio.md` (mix after captions, normalize once at the end).
- Final encode: `bash <skill>/scripts/finalize.sh captioned.mp4 final.mp4` — two-pass loudnorm to −14 LUFS (TP −1.5 target so AAC stays ≤ −1), H.264 yuv420p (Remotion outputs yuvj420p), AAC 192k, faststart.

## 7. QA → Gate 2 (qa.md)
Run the checks, write `qa.md` with what was actually checked and the numbers, deliver (`~/Desktop/<title> - final.mp4` and `<title> - sem musica.mp4` when music is commercial), open it for the user, end the turn.

## Shortcuts
- **Captions only** (user hands an already-edited reel): stages 1 → 5 → 6 → 7, Gate 1 = the caption spec only.
- **Plan only**: stop after Gate 1.
- **Full OpenMontage production** (generated assets, not an existing take): follow OpenMontage `AGENT_GUIDE.md` pipelines; use this skill's caption track at its compose stage.
