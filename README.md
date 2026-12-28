<p align="center">
  <img src="docs/logo/banner.gif" width="760" alt="CLIdeo AI, the agent-first video editor: an SD card painted orange in boiling ink, a pencil passing across it and drawing the cut">
</p>

# CLIdeo AI · Studio v2

**Plan a shoot, cut footage, build an animated film or score a scene.** CLIdeo is a portable agent skill with a local CLI. Pick one job and load its guide. Claude Code, Codex and other file-based agents can use the same project files.

[![An enamel moon crosses a brass orrery in three labeled frames from Blender](docs/images/studio-review.jpg)](docs/videos/orrery.mp4)

[Watch the silent study](docs/videos/orrery.mp4) · [Rebuild it in Blender](docs/guide/studio.md#try-the-miniature) · [Studio guide](docs/guide/studio.md) · [Agent research](docs/studio-research.md)

| You need | Start here |
|---|---|
| Ideas, script, camera positions and B-roll before recording | `clideo studio brief` |
| A finished cut from supplied footage | `clideo studio edit` |
| A sketch, overlay or 3D insert for another timeline | `clideo studio asset` |
| A complete animated story | `clideo studio film-2d` or `clideo studio film-3d` |
| A launch film or ad | `clideo studio create` |
| A score, Foley, composite or grade | `clideo studio score`, `sound`, `vfx` or `color` |
| A pastel prop, stylized pass or rig timing | `clideo studio pastel`, `vfx-2d` or `curves` |
| A layered camera move, anime scene or hardware decision | `clideo studio three`, `anime` or `hardware` |

These commands print a production guide. The agent directs the work and calls tools for frame selection, timing, sample playback, Blender checks, render planning and delivery. Read the [tool contracts](skills/clideo/references/studio-clock.md) before automating. Optional paid add-ons, accounts and remote workers stay under your control.

## From a transparent insert to a whole scene

| [Pastel glass · EEVEE](docs/videos/studio-pastel.mp4) | [Hand-drawn accents and Line Art](docs/videos/studio-anime.mp4) |
|---|---|
| [![Ringed planet inside a lilac carton](docs/images/studio-pastel.png)](docs/videos/studio-pastel.mp4) | [![An aerial tram crossing a layered forest](docs/images/studio-anime.png)](docs/videos/studio-anime.mp4) |

[![Eight animated transparent passes over navy](docs/images/studio-vfx.png)](docs/videos/studio-vfx.mp4)

[Play the eight effects](docs/videos/studio-vfx.mp4) · [WebGL parallax](docs/videos/studio-three.mp4) · [Same plates in EEVEE](docs/videos/studio-plates.mp4) · [Rebuild each study](docs/guide/stylized.md)

```sh
clideo style pastel carton 1,12,24
clideo style vfx impact sparks
clideo style layers hills
clideo style anime hills/layers.json cable-car
```

These original studies run in separate processes. A 24-frame 640×360 camera move on the M5 reached MP4 in 1.37 seconds with Three.js. EEVEE took 2.82 seconds for the plates plus 0.09 seconds to encode. The looks differ. See the [hardware guide](docs/HARDWARE_ROUTING.md) for exact settings, limits and Windows handoffs. Studio v2 keeps the compatible 0.27.0 CLI and project formats.

## Editing example

<p align="center">
  <img src="docs/images/demo.gif" width="240" alt="Excerpt of a reel edited by CLIdeo AI: colour hook, split screen with a GitHub page spotlight and repo badge, editorial line, CTA">
</p>
<p align="center"><sub>Excerpt of the example reel (Brazilian Portuguese, posted on Instagram). Hook → split screen with the real repo page, spotlight on the spoken line and a GitHub badge → editorial line → CTA.</sub></p>

CLIdeo AI (skill and CLI: `clideo`) is a skill (instructions the agent follows) plus a toolkit (a CLI, a render workspace and scripts the agent calls). React compositions and HTML motion render locally with [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0), installed by `clideo setup` into a workspace on your machine; nothing else is cloned. Everything the agent reads is English; the videos can be in any language.

## What it does

| Stage | How | Guide |
|---|---|---|
| Resolve the intention | Viral short, long-form, ad or standard; complementary written/spoken opening, faithful captions and measured automatic placement | [Editing intent](docs/guide/edit-intent.md) |
| Understand the take | Word-level transcript in the spoken language + speech blocks; finds the hook, claims, payoffs, CTA, restarts; checks spoken facts | [Editing](docs/guide/editing.md) |
| Cut and frame | Cuts only on speech-block edges or measured silence valleys (≤ −38 dB), frame-exact; `full` on the problem, `split` with b-roll on top when the speaker points up; face-tracking 16:9 → 9:16 | [Editing](docs/guide/editing.md) |
| Captions | The CRIAs caption track — colour **hook**, **simple**, **editorial**, **CTA** — word-synced on one fixed baseline inside each platform's safe zones | [Captions](docs/guide/captions.md) |
| Post captions | The text to paste, written per platform: **Instagram Reels** (≤ 5 tags, comment → DM) and **TikTok** (For You + Search wording, relevant tags, no untested DM promise), checked by `clideo post-caption` | [Captions](docs/guide/captions.md#post-captions-for-instagram-and-tiktok) |
| B-roll and effects | Keyed clips, real page captures, GitHub badges; a **3D screen camera** over a page with highlights drawn on it; **typewriter** titles; realistic **3D b-roll rendered in Blender** (transparent, over the take); **LUTs** for log footage and looks | [Effects](docs/guide/effects.md) |
| Animation | 14 named styles: drawn b-roll that explains the line being said (Sketchbook, Crosshatch, Cut Paper, Riso, Math, Pixel, Isometric light/dark), **Spot Ink** isometric ink scenes for tech/AI reels, **Painted Storybook** and **Golden Hour Anime** character films, **Morph UI · Mono / · Flood** app motion, and **[Noir Cut / Noir](docs/guide/animation.md#noir-cut--noir)** organic titles | [Animation](docs/guide/animation.md) |
| Approved motion | Chooses search, comment and title treatments from the narrative; original procedural scenes, exact-hash private shutter/audio assets, frame-derived sound events | [Approved motion](docs/guide/approved-motion.md) |
| Audio | Voice leveling, AI noise reduction, a music bed under the voice, **SFX from your own library** landed on picture events, dubbing into another language, −14 LUFS | [Audio](docs/guide/audio.md) |
| Retention | Content-engineering rules with sources (hook by 3 s, ≤ 3 s without an interrupt, re-hook, loop, length) and a check of the finished reel | [Retention](docs/guide/retention.md) |
| Create | No footage: an ad or product film from a brief — script, narration, the real app on 3D devices, music, every channel | [Create mode](docs/guide/create.md) |
| Verify | Timeline check, safe-zone render, contact sheets, re-transcription diff, loudness, retention report | [CLI](docs/guide/cli.md) |

## Gallery

| | |
|:---:|:---:|
| <img src="docs/images/caption-hooks.gif" width="360" alt="Caption hooks animating"><br><sub>**Caption hooks** — four styles, six palettes; post captions for Instagram and TikTok · [Captions](docs/guide/captions.md)</sub> | <img src="docs/images/morph-ui.gif" width="360" alt="One UI shape morphing through app states: mono and colourful flood"><br><sub>**Morph UI** · Mono (clean) and · Flood (colourful) · [Animation](docs/guide/animation.md#morph-ui--mono-and--flood)</sub> |
| <img src="docs/images/screen3d.gif" width="300" alt="A GitHub page filmed in 3D with highlights"><br><sub>**3D screen camera** with highlights · [Effects](docs/guide/effects.md)</sub> | <img src="docs/images/typewriter.gif" width="300" alt="A real typewriter typing on paper"><br><sub>**Typewriter** — the AE opener look, a key sound per letter · [Effects](docs/guide/effects.md#typewriter-titles)</sub> |
| <img src="docs/images/animation-styles.gif" width="360" alt="Twelve animation styles in a grid"><br><sub>**12 styles in this grid**: drawn b-roll, Painted Storybook, Golden Hour Anime, Morph UI · [Animation](docs/guide/animation.md#animation-styles)</sub> | <img src="docs/images/create-walkthrough.gif" width="360" alt="The real app as a browser card"><br><sub>**Create mode**: a product ad from a brief · [Create](docs/guide/create.md)</sub> |
| <img src="docs/images/golden-hour-anime.gif" width="220" alt="A hand-painted golden-hour anime film: city, glasshouse, the robot waking, origami birds"><br><sub>**Golden Hour Anime** character films · [Animation](docs/guide/animation.md#golden-hour-anime)</sub> | <img src="docs/images/painted-storybook.gif" width="360" alt="A painted character at night under a shooting star"><br><sub>**Painted Storybook** · [Animation](docs/guide/animation.md#painted-storybook)</sub> |
| <img src="docs/images/lut-looks.jpg" width="360" alt="Original and three LUT looks"><br><sub>**LUTs** from your own packs · [Effects](docs/guide/effects.md)</sub> | <img src="docs/images/reframe.png" width="360" alt="16:9 frame with a moving vertical crop"><br><sub>**Reframe** 16:9 → 9:16 following the face · [Editing](docs/guide/editing.md)</sub> |
| <img src="docs/images/spot-ink-rig-sheet.jpg" width="220" alt="Spot Ink rig sheet: two brand robots, hands, tools in the grip, an isometric set, energy entities"><br><sub>**Spot Ink** — isometric ink scenes, two spot colours, energy entities · [Animation](docs/guide/animation.md#spot-ink)</sub> | <img src="docs/images/spot-ink-reel-strip.jpg" width="360" alt="Frames of a reel: ink panels above the speaker"><br><sub>"Com animação" on a tech/AI reel · [example](skills/clideo/examples/spot-ink/gpt-cirurgia-ia/README.md)</sub> |
| <img src="docs/images/blender-broll.gif" width="220" alt="A graphics card explodes, its memory chips in close-up, a PC assembles and turns"><br><sub>**3D b-roll in Blender** — rendered transparent, over the take · [Effects](docs/guide/effects.md#3d-b-roll-in-blender)</sub> | <img src="docs/images/blender-broll-strip.jpg" width="360" alt="Frames of the 3D b-roll over the speaker"><br><sub>Over the take, [with sound](docs/videos/blender-broll-with-sound.mp4)</sub> |

<p align="center">
  <a href="docs/guide/animation.md#noir-cut--noir"><img src="docs/images/noir-cut.gif" width="480" alt="Noir Cut: one brief opening burst, then focused letter morphs on textured dark paper"></a><br>
  <sub><b>Noir Cut / Noir</b> — the approved MATHEUS study: a brief opening burst, organic letter morphs, grain and restrained accents · <a href="skills/clideo/references/noir-cut.md">Runtime and workflow</a></sub>
</p>

<p align="center"><img src="docs/images/sfx-on-events.jpg" width="760" alt="Frames of an animation above the waveform of its sound effects, each sound on its event"><br><sub><b>Sound on every event</b>, from your own SFX library (<a href="docs/videos/sfx-on-animation.mp4">listen</a>) · <a href="docs/guide/audio.md">Audio</a> · and every rule of the edit checked for retention · <a href="docs/guide/retention.md">Retention</a></sub></p>

## Install

```bash
# the skill, for any agent supported by the skills CLI
npx skills add matheusbgodoi/CLIdeo-AI -g -y

# or the bundled installer: one copy in ~/.agents/skills, linked into ~/.claude/skills and ~/.codex/skills
npx github:matheusbgodoi/CLIdeo-AI install

# then, once per machine: the engine workspace (pinned HyperFrames and React), a Python venv,
# fonts, type-check
node ~/.agents/skills/clideo/scripts/clideo.mjs setup
```

Requirements: ffmpeg, Node ≥ 22.19 with npm, Python ≥ 3.10, Google Chrome/Chromium for page captures and animation renders (`setup` adds `playwright-core` to drive it; no browser download). macOS or Linux. Engine workspace: `CLIDEO_ENGINE` (default `~/Developer/clideo-engine`; `setup` also takes `--engine <dir>`).

Optional licensed fonts — Chamberi Display Bold Italic (the CRIAs accent face) and Redaction Italic — are copied by `setup` when installed on the machine; otherwise use the bundled Playfair (`"serifFont": "playfair"`).

### Use it from Claude Code or Codex

Start a new session after installing, then ask in plain language — automatic discovery depends on the host. To call it explicitly: `/clideo` in Claude Code, `$clideo` in Codex.

```text
Edit ~/Movies/take-03.mp4 into a reel. Start full-frame, split screen when I point up,
b-roll of each repo on top, my usual captions, trap instrumental with the drop on the reveal.
Put it on my Desktop.
```

```text
Edita ~/Movies/take-03.mov em um reel com a edição viral tela dividida e deixa na minha mesa.
```

The agent owns production decisions for a requested finished video: it plans, chooses capabilities, renders, inspects and corrects before delivery. Plans and QA remain internal checkpoints unless you request plan review. Hand-offs and delivered file names follow your language.

### Releases and updates

Stable versions are published as [GitHub releases](https://github.com/matheusbgodoi/CLIdeo-AI/releases) with their notes. Once a day the CLI checks for a new one and prints a one-line notice; `clideo update` installs it and refreshes the engine. Agents running the skill check at the start of a session and offer the update. `CLIDEO_NO_UPDATE_CHECK=1` turns the check off.

### Update and uninstall

```bash
npx github:matheusbgodoi/CLIdeo-AI install                       # update: reinstall the skill
node ~/.agents/skills/clideo/scripts/clideo.mjs setup --skip-pip   # refresh the engine
npx github:matheusbgodoi/CLIdeo-AI uninstall                     # removes the skill and its links; the engine workspace stays
```

## Use cases

Raw take → finished reel · list videos ("5 repos that…") · captions only · post captions for Instagram and TikTok · long source → clips · animated explainer panels · a tech/AI news reel with ink animation · a page shown in 3D · typed titles · colour with your LUTs · sound on a silent animation · a noisy take cleaned · horizontal → vertical · "make it like this" from a reference · the same reel in another language · a product ad from a brief · source-backed Cinetic motion · "does it hold attention?". Each one, with the agent's production steps and review checkpoints: [`docs/use-cases.md`](docs/use-cases.md).

## Documentation

- **Guides** (for people, with renders): [`docs/guide/`](docs/guide/README.md) — captions, editing, effects, audio, animation, retention, create mode, CLI.
- **Agent references** (what the skill reads): [`SKILL.md`](skills/clideo/SKILL.md) and [`skills/clideo/references/`](skills/clideo/references) — one topic per file; every number states its source in [`sources.md`](skills/clideo/references/sources.md).
- **Every command and flag**: [`docs/guide/cli.md`](docs/guide/cli.md) and [`engine.md`](skills/clideo/references/engine.md).
- **Changes**: [`CHANGELOG.md`](CHANGELOG.md) and the [releases](https://github.com/matheusbgodoi/CLIdeo-AI/releases).

## Development

`npm test` runs the suite (plan, timeline, stage, create, b-roll effects, the Spot Ink motion kit, SFX catalogue, LUTs, retention, denoise, reframe, analyze, dub, updates; the engine-bundled tests are skipped before `clideo setup`). Conventions for changing the skill: [`AGENTS.md`](AGENTS.md).

## Credits and license

Caption look: CRIAs Captions (Premiere extension by the author). GitHub mark from primer/octicons (MIT). Typewriter face: Special Elite (Apache 2.0, fetched at setup). The vendored animation toolkits keep their own MIT license files: `skills/clideo/animate/` (cth9191/animate) and `skills/clideo/paint/` (JohnHeibel/ClaudeAnimationBase).

MIT for this repository's code and docs (vendored `animate/`, `paint/` and [Cinetic](skills/clideo/cinetic/LICENSE.txt) keep their own MIT notices). The demo excerpt and images show the author's own reel.

### Reconstruct a reference, locally

`clideo reverse start reference.mp4 project/` opens a measured reconstruction project. The agent inspects native frame/ROI strips and ink bounds, rebuilds editable layers, renders with local Pillow/FFmpeg and compares every aligned frame, spatial cells, cut candidates, picture duration and audio offset. No HyperFrames runtime/account or browser is used by this path. Start creates pending shots; it does not automatically recover arbitrary source layers. [Workflow and limits](skills/clideo/references/reverse.md), [video craft](skills/clideo/references/video-craft.md), [upstream engineering study](skills/clideo/references/hyperframes-study.md).
