# Sources and provenance

| Source | What was taken | License / status |
|---|---|---|
| CRIAs Captions (Matheus's Premiere extension, `matheusbgodoi/crias-captions`) | Caption look (119 MOGRT previews), segmenter rules (`cf-caption-segmenter.js` v1.2.0), fonts declared by the templates | Matheus's own work |
| OpenMontage (`calesthio/OpenMontage`) | Engine: tools (transcriber, silence_cutter, audio_*), Remotion composer, cutting/pacing guidance from its pipelines | AGPL-3.0 — an external dependency, installed separately and never vendored. The `engine/` code is original; it only imports Remotion and one OFL font file that OpenMontage bundles (Playfair Display Italic) |
| iart-ai/motion-skills (`talking-head-b-roll`, `short-form-video`, `caption-animation`, `animation-principles`) | A/B/C treatment model, timing classes, rhythm rules, easing table, QA checks | MIT — rules distilled and rewritten |
| `motion-lab` (Matheus's adaptation of Florence's Motion Lab method) | Prompt structure, spring damping guidance, audio cue alignment, review discipline | local skill — principles only |
| `motion-designer` (`gabrielgreco1/skills`) | Craft rules from rejected drafts: show-don't-label, timing table, layout bands, QA passes | no license declared — principles only, no text or code copied |
| personal-media MCP `edit_guide` (Matheus's local server) | Cut-point rules (block edges / measured valleys, −38 dB, handles 50/40 ms), take selection, hand-off note | local tool |
| Matheus's Reels safe-zone sheet | Dead zones (top/bottom 420 px, right rail x > 840 from y 1100) | measured 2026-10-31 |
| Matheus's direction (2026-10-31) | Fixed caption place never on the face; split screen with gradient seam and caption on the seam; full on the problem / split when pointing up; GitHub mark + name badges; trap/hip-hop slowed beds synced to the drop; voice leveling | user decisions |
| Example reel "5 repos" (2026-10-31) | Measured numbers: voice LRA 5.4→1.9 LU, ducking settings vs. gap, keying of dark vignettes, Chrome capture hang | measured in this repo's example |
| Matheus's approval of "5 repos" (posted 2026-11-01) | The viral split-screen preset (`viral-split.md`) is the default; its values are the reel's | user decision |
| primer/octicons `mark-github` | GitHub mark used by `GitHubBadge` | MIT |
| cth9191/animate (commit `7e5eb56`, 2026-10-05) | Vendored as `animate/`: procedural canvas animation kit, 7 styles, build/still/export/review tools, story and frame grammar | MIT, Copyright (c) 2026 cth9191 — code copied with its LICENSE (`animate/UPSTREAM.md`); only `SKILL.md` renamed to `ANIMATE.md` |
| Matheus's approval of the "superpoderes" drawn panel (2026-11-02) | Animated b-roll in the split panel (`animated-broll.md`, `PaperCard` geometry 860×419 at top 428, sketchbook default) | user decision |
| Matheus's notes on the "calendário 2030" reel (2026-11-02, v1 → v3, posted) | Retention rules (`viral-split.md` §6), story reorder and breath heads (`cutting.md`), declip + phrase matching and the breath-gated voice chain (`audio.md`; measurements on that take) | user decision |
| `@kevinwatt/yt-dlp-mcp` | Recommended MCP for downloading b-roll/music | MIT, external |

## Resolved conflicts
| Topic | Chosen default | Alternatives |
|---|---|---|
| Reels safe zone | Matheus's sheet (420/420 + rail) | motion-designer 260/150/460/150 box; OpenMontage 210/310/84 |
| Loudness | −14 LUFS, TP −1.5 target at the end (AAC stays ≤ −1) | OpenMontage −16 / TP −1.5 |
| Pause handling | remove ≥ 0.5 s, keep 0.3–0.6 s breaths (≈5–6 per 100 s) | trim only > 1.5 s (OpenMontage video-editing) |
| Duration | by goal: reach 15–30 s, value 45–90 s | personal-media 90–100 s |
| Text hold | ≥ words/3 + 1 s | motion-lab 0.3 s/word + 0.5 s |
| Caption style | CRIAs track (white, no box, editorial cards) | OpenMontage boxed captions, iart highlight word |

Unsourced retention statistics found in third-party docs (e.g. "87% decide in 3 s") are not used as facts.
