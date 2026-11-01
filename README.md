# Clideo

**An agent-first video editor for Claude Code and Codex.** Hand it a raw talking-head take; get back a finished vertical reel — cut on measured silences, laid out full-frame or split-screen with b-roll, captioned in one fixed place that never covers your face, with a leveled voice, a music bed synced to the drop, and a QA report.

Clideo is a skill (instructions the agent follows) plus a toolkit (a CLI, a Remotion engine and scripts the agent calls). The rendering engine is [OpenMontage](https://github.com/calesthio/OpenMontage); Clideo installs its own Remotion entry next to it and never patches OpenMontage files.

![Caption track: hook, simples, editorial, CTA](docs/images/caption-track.png)

## What it does

| Stage | How |
|---|---|
| Understand the take | Word-level transcript (faster-whisper) + on-device speech blocks; finds the hook, claims, payoffs, CTA, restarts; checks spoken facts against the source |
| Cut | Cuts only on speech-block edges or measured silence valleys (≤ −38 dB); frame-exact re-encode from the 4K source; optional Premiere XML |
| Lay out | `full` on the problem, `split` (b-roll on top, gradient seam) when the speaker points up; mode changes land on cut points to hide jump cuts; punch-ins elsewhere |
| B-roll | Green/black/white keying to transparent WebM, real page captures with a spotlight on the spoken line, GitHub mark + `owner / name` badges, the tool's own renders |
| Captions | The CRIAs caption track — colour **hook**, clean **simples**, **editorial** impact lines, **CTA** always editorial — word-synced, one fixed baseline |
| Audio | Voice leveling (dynaudnorm + compressor + limiter, no clipping), music bed ducked under the voice with the drop on the biggest beat, synthesized whooshes/impacts, −14 LUFS |
| Verify | Timeline check, safe-zone render, contact sheets, re-transcription diff of the final, loudness |

## Optimized for Instagram Reels

![Reels safe zones: full frame and split screen](docs/images/reels-safe-zones.png)

- Dead zones: top 420 px, bottom 420 px, and the right button rail (x > 840 from y 1100) on a 1080×1920 frame. Nothing readable goes there.
- **One caption place**: every card sits on the same baseline (y 1000). In full frame that is just under the chin (the face is measured per take); in split screen it is the seam, captions resting on the gradient.
- Editorial cards grow upward only to just under the chin; only a hook may cross the face.

![B-roll and layouts](docs/images/broll-layouts.png)

## Install

```bash
# the skill, for any agent supported by the skills CLI
npx skills add matheusbgodoi/clideo -g -y

# or the bundled installer: one copy in ~/.agents/skills, linked into ~/.claude/skills and ~/.codex/skills
npx github:matheusbgodoi/clideo install

# then, once per machine: OpenMontage (cloned + set up if missing), pinned Python extras,
# the Remotion entry (src/clideo), local fonts, type-check
npx github:matheusbgodoi/clideo setup
```

Requirements: git, ffmpeg, Node ≥ 18, Python 3.12 (via `uv` or the system), Google Chrome/Chromium for page captures. macOS or Linux. OpenMontage location: `--openmontage <dir>` or `OPENMONTAGE_DIR` (default `~/Developer/OpenMontage`).

Recommended MCP (downloads b-roll and music):

```bash
claude mcp add youtube-downloader -s user -- npx -y @kevinwatt/yt-dlp-mcp
codex mcp add youtube-downloader -- npx -y @kevinwatt/yt-dlp-mcp
```

Optional licensed fonts — Chamberi Display Bold Italic (the CRIAs accent face) and Redaction Italic — are copied by `setup` when installed on the machine; otherwise use the bundled Playfair (`"serifFont": "playfair"`).

## Default preset: viral split-screen edit

The recipe behind the example reel, approved and posted: hook full-frame with a colour hook, a keyed-character reveal on the music drop, then for each item the problem full-frame and the answer split-screen with real proof (repo page, product clip) and a GitHub badge, captions on one fixed line at the seam, and a close-up editorial CTA. Beats, numbers and the starting files: [`references/viral-split.md`](skills/clideo/references/viral-split.md).

## Use cases

Ask the agent in plain language:

```text
Edit ~/Movies/take-03.mp4 into a reel. Start full-frame, split screen when I point up,
b-roll of each repo on top, my usual captions, trap instrumental with the drop on the reveal.
Put it on my Desktop.
```

| Use case | What happens |
|---|---|
| **Raw take → finished reel** | Transcribe, plan cuts/layout/captions/b-roll/audio, cut, compose, mix, verify, deliver (with and without music) |
| **List video ("5 repos that…")** | `full` on each problem, `split` on each answer with a page capture + GitHub badge, spotlight on the line being spoken, editorial on the punchlines, CTA close-up |
| **Keyed character b-roll** | Green-screen clip keyed (dark vignettes and flashes included), placed on the speaker's own blurred room, timed so its key moment lands on a word |
| **Captions only** | Caption an already-edited reel with the fixed-place track |
| **Long source → clips** | Score candidates (hook, coherence, value, energy, platform fit), cut each one |
| **Safe-zone check** | QA render with dead zones painted, contact sheet, report |

The example reel's full composition, caption spec and audio plan live in [`skills/clideo/examples/cinco-repos/`](skills/clideo/examples/cinco-repos).

## CLI

```bash
clideo plan --words W --spec S --out P [--media M]   # caption plan from word timestamps
clideo check P                                      # validate the caption timeline
clideo render COMPOSITION P OUT [remotion flags]    # CaptionTrackVideo or a per-reel composition
clideo key IN OUT.webm [--mode green|white|black] [--start S] [--black-until S] [--preview PNG]
clideo capture URL OUT.png                          # headless page capture (dark, 2x)
clideo sfx whoosh|impact|pop OUT.wav
clideo mix AUDIO_PLAN OUT.wav                       # voice leveling + ducked music + clips + SFX
clideo finalize IN OUT.mp4                          # -14 LUFS, H.264 yuv420p, faststart
clideo sheet VIDEO OUT.png [every_n]
```

## Repository layout

```
skills/clideo/
  SKILL.md                   entry point: hard rules, defaults, workflow, commands, reference map
  references/                workflow, cutting, layouts, captions, broll, safe-zones,
                             motion-overlays, audio, qa, engine, sources
  engine/remotion/clideo/    Remotion entry: caption track, hook cards, stage (full/split),
                             page b-roll, GitHub badge, safe slots
  scripts/                   setup, make-plan, check-plan, key-clip, capture-page, sfx, mix,
                             finalize, contact-sheet
  templates/                 ReelWithOverlays.tsx
  examples/                  spec.json, cinco-repos/ (composition + spec + audio plan)
bin/clideo.mjs               installer + CLI
tests/                       node --test (plan, timeline, segmentation, stage)
```

## Credits and license

Caption look: CRIAs Captions (Premiere extension by the author). Engine: OpenMontage (AGPL-3.0), installed separately, not vendored. Motion and editing rules distilled from iart-ai/motion-skills (MIT) and other skills; provenance in [`references/sources.md`](skills/clideo/references/sources.md). GitHub mark from primer/octicons (MIT).

MIT for this repository's code and docs.
