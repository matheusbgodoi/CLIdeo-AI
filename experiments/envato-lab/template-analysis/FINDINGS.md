# Template evidence and integration candidates

Status: review laboratory; no template has been promoted to an installed Clideo library. Original source code/expressions/assets are not vendored into this MIT repository. All renders and extracted author thumbnails remain in the user's private Desktop review folder.

## What was actually inspected

- 360 unpacked MOGRT paths: ZIP directory, `definition.json` controls, declared effects/fonts/frame sizes/durations, and author thumbnail. These are 360 paths, not 360 unique designs. The separate inventory performs file-hash deduplication.
- 58 unpacked AEP files (1.252 GB total): SHA-256, RIFX/Egg! signature and effect-name strings. Name/chunk inspection was used for selected project item names. This is **not a full AE parser**, an evaluation of expressions, nor proof that every listed effect is active.
- 12 local tutorial videos: six sampled frames each at 2%, 12%, 30%, 50%, 70%, 90% of duration. Ten sheets visually inspected. These are tutorial/editor-interface evidence, not complete output renders.
- Five selected compositions rendered by installed `aerender 26.5x89` in separate `aerendercore -noui` processes, with copies and `DO_NOT_SAVE_CHANGES`. No user's live AE instance was reused. Full details, source-copy hashes, output hashes, probes and warnings are in `fontes/ae-renders/manifest.json`.
- MOGRT `project.aegraphic` is itself a ZIP: `MOGRT_Text Animator Pro.mogrt` contains a 514,234-byte AEP. The selected AEP was extracted and actually rendered; compiled JSX/JSXBIN packages were not executed.

## Native composition review clips

| ID | Source composition | Observation | Limitation |
|---|---|---|---|
| AE-01 | Search Bar 4K 04 | White rounded pill, soft shadow, magnifier, typed label/caret, pointer and cancel glyph; source SFX audible | 150 frames only; original 4K rendered at Half (1920×1080), 29.97fps |
| AE-02 | Countdown: Scene 3 | White dashboard card, hours/minutes/seconds counter and labels | AE reported missing fonts; fallback typography. 150 frames, 960×540 |
| AE-03 | Big Titles_Lower Thirds 1 | White two-line title over red hand-drawn check/underline, glow/chromatic edge | This selected variation is a check, **not a circle**. Original composition is 92 frames; initial overrun was trimmed to 92 and re-encoded |
| AE-04 | 03. TikTok Comments | Rounded white panel, three stacked comment rows, metadata/heart outlines, entrance | Missing fonts; fallback typography. 150 frames at 60fps = 2.5 seconds; sample text/avatar placeholders are source content |
| AE-05 | Text Animator Pro | Typographic entrance controlled through one reusable rig | 150 frames; full published control menu inspected but not every setting rendered |

## Source-grounded recipes for future original implementations

The exposed controls below are observed; implementation proposals are design choices. Any durations proposed for new code must be labeled heuristics until measured against the rendered source.

| Candidate family | Evidence | What to learn | Proposed Clideo contract / avoid duplication |
|---|---|---|---|
| Search pill | AE-01 and search-bar tutorial | Compact query stage with integrated mouse/cancel/type SFX; transparent and light variants | `query`, `typingCps`, `cursor`, `theme`, `clickAt`, `submitAt`; reuse existing Typewriter timing, add search layout/state |
| Search screen / cinematic focus | search-screen tutorial | Browser suggestion dropdown, four choices, blue selection, light/dark theme, perspective camera framing | `query`, `suggestions`, `selected`, `camera`, `theme`; build atop existing Screen3D rather than a new renderer |
| Conversation stack | WhatsApp normal/CSV tutorials | Left/right bubbles, optional avatar/nickname, timestamp/double tick, adjustable vertical spacing, automatic stack placement | Messages as data: `speaker`, `text`, `at`, `status`; measured bubble layout and scroll, never fabricate social proof |
| Comment cards | AE-04; Comments AEP item names | Separate YouTube, Instagram, TikTok, X, Facebook and Reddit composition families | One semantic comment model with explicit platform layout adapters; fictional demo labels kept explicit |
| Timer card | AE-02 and countdown tutorial | Count-up/count-down toggle, duration, time format, font, text color; circle and card variations | Time-driven counter using render frame, no wall clock; label units; no invented urgency |
| Match-cut typography | MOGRT controls/thumbnail | A fixed keyword across font/texture/camera changes; editable box and film noise | `word`, `cuts`, `styles`, `anchor`, deterministic texture seed; align visual word anchor rather than merely centering each font |
| Text Animator Pro | MOGRT metadata + AE-05 | 45 controls including groups: entrance/out duration, delay, style/direction/seed, position/scale/rotation/opacity, ease high/low, stroke/blur/glow/shadow and background | Separate timing from style; expose a small semantic subset for agents; do not expose all 45 knobs by default |
| Neon annotation | Text Animation tutorial + AE-03 | Animated brush mark behind static text; other tutorial variation circles a word with luminous green stroke | `shape: check|circle|underline`, `stroke`, `glow`, `drawProgress`; reuse PaperCard/drawing primitives where practical |
| Film grain | Three Grain MOGRTs, metadata | Five controls: media placeholder, grain level/intensity/monochrome/softness | A lightweight seeded film texture can avoid importing three ~566MB embedded project payloads; not an exact recreation of their plate |
| Fast subtitles | MOGRT metadata + thumbnails | Beast, Comic, Cyber, Extrude, Flash, Fun, Simple, Skew, Soft, Zip variants | Extend caption styles only where visual delta matters; preserve transcript timing and fixed baseline/safe zones; do not make Flash the default |
| Paper transitions | paper and vintage-paper tutorial | Torn-edge frames in Premiere sequences; vintage family uses paper texture rectangles and marker arrows | Use original procedural matte/edge model or approved private footage plate; keep transition duration independent of hold |
| Physical typewriter | Typewriter tutorial | A real machine/paper view, top-down framing, monochrome typing with grain/vignette | Clideo already has the mechanical Soundeleon Typewriter with photographed strikes/carriage/plate importer (`references/broll-effects.md`, `Typewriter.tsx`). Reuse that implementation; assess source-specific visual differences only, not a new feature gap |
| AI text intro | ai-text tutorial | Gradient dome, orbital/repeated words, small sparkle, badge/title variations | Useful visual ideas; no evidence of AI model behavior or automation in this template |

## Precise observed values

`Match Cut (Vertical) Easy Version`: 1080×1920, 5 seconds, 9 controls. Background RGB≈(224,220,209); dark text≈(76,76,76); yellow box≈(238,220,47); margins 20/10. These are source defaults, not recommendations. Full `Text Match Cut` variants expose 821 controls each; this is a reason to reduce the agent-facing contract, not reproduce its entire UI.

`MOGRT_Text Animator Pro`: defaults include entrance duration 1, out enabled, delay 2, out duration 1, blur 20, position offset (0,70), ease high -50/low 100, glow disabled with radius 30/intensity 10 when enabled. Units/semantics beyond labels are not inferred as frame-accurate easing curves without animation-property inspection.

`Cinematic Grain FX Vertical`: grain level 1, intensity 90, monochrome 15, softness 0. Exported values describe the author's rig, not a renderer-independent noise intensity scale.

## Rendering findings and boundaries

- The installed AE default output module is H.264, 15Mbps. The old skill statement that H.264 is absent from the native queue does not describe this installation.
- `PNG Sequence` failed because that exact output-template name is absent in this localized installation. The default output module worked.
- Copying an AEP alone failed to resolve the Search Bar author's absolute Windows footage paths. Copying its adjacent `Assets` tree preserved relative dependencies and the next render succeeded. Do not use `continueOnMissingFootage` to hide missing assets.
- Countdown and Comments render with missing-font warnings. Treat these as motion/layout references with explicit typography limitations.
- `RIFX` traversal reaches opaque/nonconforming branches. `rifx_names.py` records exact offsets of unparsed branches instead of claiming complete parsing.
- 3D Pan `.mbr` contains hundreds of local MP4 previews/AEPs; the inventory worker extracted all 301 previews into `fontes/motion-bro-previews`. `.fxm` containing JSXBIN is executable script data and was not run.
- No binary disassembler was needed: format-aware archive/RIFX inspection and native AE execution answered the selected questions. REA principles were applied (identity, bounded claims, preservation), without using Ghidra on non-executable media data.

## Reproduction

`inspect_templates.py SOURCE OUTPUT` reads extracted MOGRT/AEP metadata and thumbnails. `source_sheets.py SOURCE OUTPUT` builds the 12 tutorial contact sheets using installed Python/Pillow/FFmpeg. `rifx_names.py PROJECT.aep` prints partial item-name evidence. `native_render.py SOURCE REVIEW_ROOT` recreates the five private AE references, manifest, and isolated-copy cleanup. Run only after review of script scope; it does not change the live Clideo engine.
