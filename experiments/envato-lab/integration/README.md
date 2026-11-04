# Envato absorption: integration proposal

Status: **review only**. This directory is outside the installed skill and its production libraries. The code here selects metadata; it neither imports source assets nor renders or installs effects. Every candidate starts pending. Matheus requested visual review before library/pipeline integration.

The current deliverable is a catalog of named, reusable recipes and concrete review renders, with a small selection prototype. It does not train a model. Future agents can learn the approved recipes through a skill reference and machine-readable parameters. Semantic tags, use conditions, exclusions, and visual/audio events make that knowledge retrievable without copying entire AE projects into context.

## Run the review tools

From the repository root:

```bash
node --test experiments/envato-lab/integration/catalog.test.mjs
node experiments/envato-lab/integration/catalog.mjs validate experiments/envato-lab/integration/catalog.json
node experiments/envato-lab/integration/catalog.mjs review experiments/envato-lab/integration/catalog.json search
node experiments/envato-lab/integration/catalog.mjs select experiments/envato-lab/integration/catalog.json search
node experiments/envato-lab/integration/catalog.mjs verify experiments/envato-lab/integration/catalog.json '/path/to/Clideo - Laboratorio Envato'
node experiments/envato-lab/integration/bind-previews.mjs experiments/envato-lab/integration/catalog.json '/path/to/Clideo - Laboratorio Envato/demos'
```

`review` includes pending candidates; `select` returns only approved revisions. After the submitted review, `select` returns only `search-answer` from this original-study catalog. The shipped catalog holds the other seven separately approved identities; pending prototypes are still excluded. Binding previews hashes existing render bytes and prototype sources, updates only pending entries, and leaves approval unchanged. Run binding only after render processes have finished; it intentionally does not decide whether a partial MP4 is complete.

The prototype interface is `selectRecipes(catalog, {tags, platform, placement, destination, mode})`. It returns matching recipes, deterministically ranked by tag matches then ID. Unknown tags return no result. It never guesses a substitute or mutates the catalog.

## What is already present

This assessment was made against commit `2727262859f0d710badb4c3148a01ea4443c7bbc`. Sources below are repository files, not claims based on template filenames.

| Capability | Evidence | Integration implication |
|---|---|---|
| Mechanical typewriter with photographed strikes, paper/bail textures, carriage advance, line feed, per-strike audio | `skills/clideo/scripts/typewriter-pack.py`; `engine/remotion/clideo/components/Typewriter.tsx`; `lib/typewriter.ts`; `lib/typewriterCarriage.ts`; `references/broll-effects.md` | Reuse the existing importer/model. Compare pack identity first. A second implementation adds maintenance rather than capability. |
| Camera-driven screenshots with highlights | `components/Screen3D.tsx`; `lib/camera3d.ts` | Pan/tilt/zoom families are mostly new presets or compositional recipes. |
| UI state morphing with seekable springs and cursor-driven transitions | `lib/morph.ts`; `examples/morph-ui/`; `references/morph-ui.md` | Search, notification and chat recipes should use these timing primitives. Product-specific scenes are examples, not a general scene registry. |
| Drawn panels and brush headlines | `components/PaperCard.tsx`; `components/BrushTitle.tsx`; `references/animated-broll.md` | New arrow or markup variants should reuse the drawing pipeline. |
| Hook/simple/editorial/CTA caption timing and placement | `lib/captionTrack.ts`; `components/CaptionCard.tsx`; `lib/language.ts` | Caption skin changes must preserve transcript segmentation and timing. A MOGRT subtitle workflow should not create a parallel transcription system. |
| Private semantic SFX catalog with measured onset/peak, category, duration, brightness, attack; aligned mix | `scripts/sfxlib.py`; `scripts/mix.py`; `references/sfx.md` | Index only approved new local assets. New visual recipes emit event cues consumed by existing mixer. |
| LUT selection separated by log camera versus Rec.709 | `scripts/lut.py`; `references/lut.md` | Texture overlays are not LUTs. Existing color processing does not replace grain or distressed masks. |
| Face avoidance and platform geometry | `components/SafeSlot.tsx`; `lib/safeZones.ts`; `references/motion-overlays.md` | Resolve placement at composition time. A vertical template is not automatically Reels-safe. |
| Standalone b-roll registration and project compositions | `Root.tsx`; `projects/index.ts`; `templates/ReelWithOverlays.tsx` | Existing standalone IDs are `Screen3D` and `Typewriter`; proposed recipes need explicit adapters/registration after approval. |

Paths abbreviated as `components/` and `lib/` are under `skills/clideo/engine/remotion/clideo/`; other paths are under `skills/clideo/` unless they already start there.

Read-only private catalog snapshot on 2026-11-04: 246 SFX entries across 27 categories, with roots in the existing Audio Visual folders and CRIAs extension; none directly under `EFEITOS ENVATO`. The inventory cross-hash found 234 source audio files / 227 unique hashes: 117 unique hashes already exist identically in the active catalog, and 110 are not byte-identical. Transcoded copies may remain among those 110, so this is not proof of 110 sonically new sounds. The detailed map is `analise/audio-overlap.json` in the private review folder. The active LUT catalog has 53 entries (48 log, 5 normal), all from Cinema Life Luts 2.3. Neither private catalog was modified.

## Candidate priorities and actual uncertainty

| Family | Current coverage | Best incremental value | Required evidence before fidelity claims |
|---|---|---|---|
| Search bar / search screen | UI springs and typing primitives | Query → submit → sourced answer as one parameterized scene | Inspect template controls/preview and compare event times. |
| WhatsApp / mail / comments | Product-specific Morph UI examples | Generic message, notification and comment data with event cues | Measure arrival, hold, scroll and exit from actual template. |
| Countdown / timer | Overlay guidance; ad hoc per-reel implementation | Reusable countdown, ring/flip digits, zero-bound reveal, progress | Confirm available controls and zero/end behavior. |
| Text match cut / masked lines / digital type | Captions and mechanical typing, not this explicit package | Anchored-word cut, masked line reveal, cursor/selection skin | Inspect source preview, fonts and anchor positions; prototype timing is proposed. |
| Paper / vintage / photo frames | PaperCard as display surface | Tear-mask transition and photo/document stack as original procedures | Inspect alpha/mattes and actual transition progression. |
| Grunge / ink / grain | No dedicated reusable finish found in reviewed core files | Seeded original masks and compositing recipes | Check source alpha, blend, color space and loop seams. |
| 3D pan / phone promotion | Screen3D, real capture, Blender already available | Curated camera/device recipes | Validate camera behavior; do not duplicate existing models merely for template count. |
| Hand Drawn | animate, BrushTitle, PaperCard already present | Curated shape recipes and timing | Review individual motifs; preserve existing approved sketch style. |
| Sound library | Strong existing catalog and mixer | Unique sounds and better event pairing | Hash dedupe, decode/measure, then listen in context. |
| Arcade / gradients / logo packs | Generic text/background construction | Subject-specific optional styles | Keep low priority until visual preference; filename is not a quality verdict. |

`catalog.json` deliberately labels family-only provenance as `inventory`. Proposed motion is original exploratory design, not a decoded AE recreation. `prototype` links the 17 rendered explorations to their recipes and hashes. Unrendered backlog entries stay identifiable as such. Template-analysis evidence can upgrade provenance only when it supports the exact claim.

## Approval and identity

Each entry carries a stable semantic ID, readable name, tags, when-to-use/avoid notes, placement, compatible target names, proposed events/parameters, source provenance, distribution mode, and optional preview/approval. Target names express intended support, **not** completed safe-zone QA. Review MP4s contain catalog labels and are not ready-to-upload reels.

Approval records bind the complete recipe, preview hash and prototype source hashes through `revisionOf(recipe)`. Editing any of those invalidates approval. Run `verify` against the review folder before recording or consuming approval: it also detects a re-render that changed MP4 bytes without updating the catalog. Pure in-memory selection alone cannot detect filesystem changes. After explicit user feedback, record `status: approved` and `approval: {by: Matheus, at: ISO_TIMESTAMP, revision: CURRENT_REVISION}` for the named entry only. Keep rejected entries for decision history. If the user approves a visual but asks for changed behavior, update the recipe, rerender, and bind the new version before recording the final approval.

This record is an accidental-change guard, not authentication. JSON cannot prove who approved it. The agent must have explicit approval in the conversation. No tool in this prototype grants authorization or installs anything.

### Gallery export mapping

The main gallery exports `clideo-envato-escolhas.json` with video-stem IDs (for example `01-search`) and `preview_sha256`; this file is **not** the recipe catalog schema and there is no automatic import command. For the 17 original studies, match the exported ID plus `.mp4` to `recipe.prototype.filename`, require the exact preview hash, and then present/record the selected semantic recipe ID (`search-answer` in that example). `approved` is the only positive integration choice; `revise` requires the requested change, and `pending`/`rejected` are not approvals. Preserve the user's notes.

Source auditions, native AE renders, fonts and Motion Bro previews do not map automatically to procedural recipes. Their approval establishes the chosen source look or asset, not approval of every recipe sharing the family name. Give each selected item its own provenance and integration plan. A Motion Bro favorite is a preference record only. Never rename its IDs into recipe IDs or treat the exported current SHA as proof that an older saved choice concerned those bytes.

Commercial source media uses `distribution: local-only` with source hashes; repository selection excludes it. Original procedural code is `original-code`. `redistribution-cleared` is only a bookkeeping state for separately established redistribution permission; a preview approval alone does not establish that. The repository's current AGENTS requires original MIT code and the existing SFX/importer docs already keep source media private. No commercial audio, fonts, AEP, MOGRT or extracted footage is added by this proposal.

## Concrete integration after approval

1. Freeze approved IDs, exact preview hashes and parameter versions. Decide independently whether each item is original code, a preset over an existing capability, or a local source-media reference. Completion: every selected ID has one adapter kind and reproducible inputs.
2. Put original frame functions in the existing engine `components/`/`lib/` seam; use `morph.ts`, `typewriter.ts`, caption timing and `safeZones.ts`. For source media use a private path/hash index and the existing asset-resolution convention. Completion: a selected recipe renders deterministically from frame + props in an isolated engine workspace.
3. Add an event-to-cue adapter beside `lib/brollSfx.ts` and expose it through `scripts/broll-sfx.mjs` only for approved reusable effects. Visual reveal and sound alignment consume the same event times. Completion: real decoded audio peaks/onsets align with intended picture events.
4. Add a compact approved recipe catalog and an on-demand skill reference. The router trigger should name cases: search/message/timer, typography transition, paper/texture, and source-media selection. Keep the detailed recipe outside `SKILL.md`. Completion: an agent can select by narrative function and produce a props file without reading the source archive.
5. In `references/workflow.md`, select after transcript/edit plan and before asset rendering; accept explicit per-line reasons, face boxes and safe-zone preset. Preserve the default viral split-screen structure, early hook answer, fixed caption baseline and actual spoken content. Completion: a real take uses the approved effect within the existing plan rather than a disconnected standalone demo.
6. Extend behavior tests at the existing seams, add safe-zone contact-sheet QA and run repository suites. Completion: short/long text, accents, absent assets, seek/random-frame determinism, platform/face placement, sound synchronization and fallback behavior have real evidence. Then stage the normal changelog/router/CLI docs changes required by AGENTS.

The proposed future registry is justified only after at least two approved effects need the same selection interface. Keep the catalog simple; avoid a general template DSL or plugin framework before that evidence exists.

## Private font specimens

`font-specimens.py SOURCE REVIEW_ROOT/fontes/fontes-tipograficas` reads loose TTF/OTF and ZIP/MOGRT members, including nested archives to depth 3, and loads bytes directly into Pillow/fontTools. It produces named specimen images, contact sheets, searchable HTML and a source/hash map. It neither installs nor copies fonts. Use system `python3` on this machine; Pillow/fontTools are available there, not in the current Clideo venv.

The completed audit found 1,767 font occurrences, deduplicated to 369 font-file hashes across 55 family names. It read 476 archives with zero read errors. All 369 fonts loaded and produced individual 1440×450 specimens; 47 sheets group them. All individual images were decoded and checked; source occurrence counts and hash uniqueness were reconciled. Sheets 01 and 47 were visually inspected. Distinct files can still render identically (variable/static builds or metadata-only differences); hash uniqueness is not design uniqueness.

37 fonts lack at least one character in the sample cmap. Most lack only the separator `·`; Another Typewriter lacks the tested letters `ãçêú`, and Rushford Clean lacks `ãê`. These are reasons to inspect/accommodate language coverage, not automatic style rejections. Cmap coverage cannot prove visual readability or rule out symbol mappings. Specimens are private review outputs, and approving the look does not license font redistribution.

## Validation performed here

The new catalog tests first failed because the selection module did not exist. The implemented module then passed 9 tests covering pending exclusion, exact-revision approval, compatible selection, duplicate IDs, absent provenance/render, local source distribution, unknown tags, rejected entries, deterministic order and the real draft catalog, and changed actual preview bytes after re-render. The full repository `npm test` also passed all 91 tests (no skipped tests); the installed engine was not refreshed. This validates selection metadata and the existing repository suite only. It does not validate production integration, audio synchronization, source fidelity, or any visual output.
