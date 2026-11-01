# Changelog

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
