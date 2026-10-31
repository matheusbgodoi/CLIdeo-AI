# Changelog

## 0.1.0 — 2026-10-31
- First version of the `crias-video` skill: workflow with two approval gates, cutting rules, CRIAs caption track (hook / simples / editorial / cta), Instagram Reels safe zones, motion-overlay rules, audio and QA references.
- Engine: separate Remotion entry `src/crias` for OpenMontage — caption track timeline with minimum holds, hook cards (glow, caps, serif, swap), editorial cards fitted to the safe band, `SafeSlot` regions with face avoidance, per-reel overlay compositions.
- Scripts: `setup.mjs`, `make-plan.mjs`, `check-plan.mjs`, `finalize.sh` (−14 LUFS two-pass, yuv420p), `contact-sheet.sh`; installer `bin/crias-video.mjs`.
- Caption track status: proposed default, pending approval of the 2026-10-31 example render.
