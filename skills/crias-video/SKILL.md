---
name: crias-video
description: Edit talking-head footage into vertical reels (Instagram Reels, TikTok, Shorts) — understand the take from its transcript, cut to the best moments, burn the CRIAs caption track (colour hook, clean running captions, editorial impact lines, editorial CTA) inside the Reels safe zones, add motion-graphic overlays that illustrate what is said, mix audio, and verify. Use when the user asks to edit, cut or tighten a video, make a reel/short/clip from footage, add captions or "legendas", make captions viral/editorial, add motion graphics or B-roll to a talking head, or check safe zones. Renders with Remotion through OpenMontage.
---

# crias-video

Turn a raw talking-head take into a finished 1080×1920 reel with Matheus's caption look. Engine: OpenMontage tools + a separate Remotion entry (`src/crias/`) installed by `scripts/setup.mjs`.

## Hard rules
1. **Never invent a cut point.** Cut only at speech-block edges or measured silence valleys, never mid-word. Final cuts re-encode (keyframe-snapped `-c copy` is not allowed).
2. **Never ship unheard words.** Captions come from word timestamps; confirm low-confidence words that appear in hook, editorial or CTA cards. Facts on screen only from the transcript or the user.
3. **Safe zones always** (Reels: top 420 px, bottom 420 px, right rail x > 840 below y 1100). Overlays never cover the face.
4. **Two gates**: show the edit plan before cutting/rendering; show the finished reel with QA numbers. End the turn at each gate. Approval does not carry over.
5. **Never alter the recording's voice or picture content** — captions and overlays are layers; cuts, punch-ins and reframes are the only picture edits.
6. Report only checks you ran. Surface tool errors verbatim; do not install substitute tools without asking.

## Defaults (Matheus)
Captions in Portuguese as spoken · caption track `hook → simples → editorial (impact lines) → simples → cta (editorial)` · `serifFont: "chamberi"` · `safeZone: "instagram-reels"` · one hook palette per video · loudness −14 LUFS / TP −1 · reach reels 15–30 s, value reels 45–90 s.

## Workflow (details: references/workflow.md)
0. **Preflight** — `node <skill>/scripts/setup.mjs --skip-make --skip-pip` (full run on a new machine). Probe the take; stop if it already has burned captions/watermark.
1. **Understand** — transcribe with word timestamps (explicit language), speech/silence map, content model: hook candidates, claims, payoffs, CTA, restarts, overlay cues, face box.
2. **Edit plan → Gate 1** — cuts (kept/removed + reasons, target duration), caption spec (modes per word range, hook style/palette/keyword, editorial hero/serif words), overlays (line → representation → timing), audio, words to confirm.
3. **Cut** — personal-media MCP (`edit_guide` first) when available, else `silence_cutter` + frame-accurate FFmpeg; punch-ins baked now.
4. **Re-time** — re-transcribe the cut; diff its text against the plan.
5. **Captions + overlays** — `make-plan.mjs` → `check-plan.mjs` (must print OK); overlays as a per-reel composition from `templates/ReelWithOverlays.tsx`.
6. **Render + audio** — Remotion render, mix music/SFX, normalize once.
7. **QA → Gate 2** — checks in `references/qa.md`, open the file for the user.

## Commands
```bash
S=<this skill dir>; OM=${OPENMONTAGE_DIR:-~/Developer/OpenMontage}
node $S/scripts/make-plan.mjs --words words.json --spec spec.json --out plan.json --media cut.mp4
node $S/scripts/check-plan.mjs plan.json
cd $OM/remotion-composer && npx remotion render src/crias/index.ts CaptionTrackVideo out.mp4 --props=plan.json
bash $S/scripts/finalize.sh out.mp4 final.mp4               # after music/SFX: -14 LUFS, yuv420p, faststart
bash $S/scripts/contact-sheet.sh final.mp4 sheet.png 10    # add "showSafeZones": true to plan.json for a QA render
```
Spec format and block modes: `references/captions.md` §2. Example: `examples/spec.json`.

## Read when
| Need | Read |
|---|---|
| Stage-by-stage procedure, artifacts, shortcuts | `references/workflow.md` |
| Choosing moments, cut rules, pacing, cut engines | `references/cutting.md` |
| Caption track, modes, roles, hook styles, fonts | `references/captions.md` |
| Dead zones, placement bands, verification | `references/safe-zones.md` |
| Overlays: A/B/C treatment, representation, timing, layout | `references/motion-overlays.md` |
| Music, SFX, loudness | `references/audio.md` |
| Verification checklist and hand-off | `references/qa.md` |
| Setup, tool calls, gotchas, render, props, punch-ins | `references/engine.md` |
| Where each rule came from; resolved conflicts | `references/sources.md` |

## Output contract
- Project folder `$OM/projects/<reel-id>/`: `artifacts/` (words, edit-plan.md, spec.json, plan.json, qa.md), `renders/` (cut.mp4, final.mp4, QA contact sheets).
- Final file: H.264, yuv420p, 1080×1920, AAC, −14 LUFS.
- Hand-off message: file path (opened), duration, what was cut and why, caption plan summary, overlays, audio numbers, what was not verified, 2–3 optional changes.
