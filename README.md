<p align="center">
  <img src="docs/logo/banner.png" width="760" alt="CLIdeo AI, the agent-first video editor: a hand-drawn SD card with a pencil drawing the cut">
</p>

# CLIdeo AI

**An agent-first video editor for Claude Code and Codex.** Hand it a raw talking-head take; get back a finished vertical reel — cut on measured silences, laid out full-frame or split-screen with b-roll, captioned in one fixed place that never covers your face, with a leveled voice, a music bed synced to the drop, and a QA report.

<p align="center">
  <img src="docs/images/demo.gif" width="240" alt="Excerpt of a reel edited by CLIdeo AI: colour hook, split screen with a GitHub page spotlight and repo badge, editorial line, CTA">
</p>
<p align="center"><sub>Excerpt of the example reel (Brazilian Portuguese, posted on Instagram). Hook → split screen with the real repo page, spotlight on the spoken line and a GitHub badge → editorial line → CTA.</sub></p>

CLIdeo AI (skill and CLI: `clideo`) is a skill (instructions the agent follows) plus a toolkit (a CLI, a Remotion engine and scripts the agent calls). The rendering engine is CLIdeo AI's own Remotion project, installed by `clideo setup` into a workspace on your machine; nothing else is cloned. Everything the agent reads is English; the videos can be in any language.

![Caption track: hook, simple, editorial, CTA](docs/images/caption-track.png)

## What it does

| Stage | How |
|---|---|
| Understand the take | Word-level transcript in the spoken language (faster-whisper) + speech blocks; finds the hook, claims, payoffs, CTA, restarts; checks spoken facts against the source |
| Cut | Cuts only on speech-block edges or measured silence valleys (≤ −38 dB); frame-exact re-encode from the 4K source; optional Premiere XML |
| Lay out | `full` on the problem, `split` (b-roll on top, gradient seam) when the speaker points up; mode changes land on cut points to hide jump cuts; punch-ins elsewhere |
| B-roll | Green/black/white keying to transparent WebM, real page captures with a spotlight on the spoken line, GitHub mark + `owner / name` badges, the tool's own renders |
| Animated b-roll | Hand-drawn animation that explains the line being said (sketchbook, crosshatch, cut paper, riso, math, pixel, isometric), drawn in code, landed on the spoken words and taped into the split panel |
| Captions | The CRIAs caption track — colour **hook**, clean **simple** captions, **editorial** impact lines, **CTA** always editorial — word-synced, one fixed baseline |
| Audio | Voice leveling (dynaudnorm + compressor + limiter, no clipping), music bed ducked under the voice with the drop on the biggest beat, synthesized whooshes/impacts, −14 LUFS |
| Clean and reframe | AI noise reduction (DeepFilterNet3, local), a horizontal take turned vertical by a face-tracking virtual camera |
| Verify | Timeline check, safe-zone render, contact sheets, re-transcription diff of the final, loudness |
| Post caption | The text to paste with the reel: a first line that holds the promise, the context the edit left out, one honest CTA, up to 5 topical hashtags — written from the transcript, checked by `clideo post-caption`, saved to the Desktop |

## Caption styles

One caption track, four modes, every card on the same baseline: a colour **hook** opens the loop, **simple** captions carry the speech, **editorial** cards land the impact lines, and the **CTA** is always editorial. All of these are real renders of the engine (`clideo render`, black background), from [`examples/caption-gallery/`](skills/clideo/examples/caption-gallery).

<p align="center">
  <img src="docs/images/caption-hooks.gif" width="480" alt="Hooks animating: a violet glow keyword, a caps hook drawn as outline then filled, a red glow keyword, a giant serif word with swapping words">
</p>

**Hooks**: four styles (`glow`, `caps`, `serif`, `swap`) and six palettes (`violet`, `red`, `mint`, `gold`, `orange`, `white`), one palette per video.

![Hook styles and palettes](docs/images/caption-hooks.png)

**Editorial and CTA**: stacked typographic blocks with a serif accent, a hero word, or a brand `accentColor`.

![Editorial and CTA cards](docs/images/caption-editorial.png)

**Simple**: one clean line per idea, word-synced.

![Simple running captions](docs/images/caption-simple.png)

### Post caption

The reel ships with the text that goes under it. Instagram's own guidance is the frame — keywords in the caption text for search, at most five hashtags, no caption that "hacks" distribution — and the rest is editorial practice from a research dossier, kept apart from the facts: a first line that holds the promise when everything else is hidden, one action that actually exists, nothing the video does not show. `clideo post-caption` checks what a script can (2,200 characters, ≤ 5 topical tags, no `#viral`/`#fyp`, no Markdown, no reach promises, one CTA, the first line's length).

The caption of the posted "calendário 2030" reel:

```text
6 meses separam essas duas animações feitas pelo Claude.

O cavalo é do Claude Sonnet 4.6, que era o estado da arte. O robô é do Claude Fable 5.5, feito com programação, não com IA de vídeo: tem história, troca de cena e de câmera, som e roteiro.

Se em 6 meses foi isso, como vai estar em 2027? Me conta nos comentários.

#ClaudeAI #InteligenciaArtificial #Animacao #Programacao #Tecnologia
```

```
$ clideo post-caption post-caption.txt
391 chars (321 without hashtags), first line 56, 5 hashtags, CTA: comment, emojis 0
OK
```

How it is written (facts vs practice, the procedure, the rubric, evals): [`references/post-caption.md`](skills/clideo/references/post-caption.md).

## Cut and frame

### Default preset: viral split-screen edit

The recipe behind the example reel, approved and posted: hook full-frame with a colour hook, a keyed-character reveal on the music drop, then for each item the problem full-frame and the answer split-screen with real proof (repo page, product clip) and a GitHub badge, captions on one fixed line at the seam, and a close-up editorial CTA. Beats, numbers and the starting files: [`references/viral-split.md`](skills/clideo/references/viral-split.md).

### Horizontal take → vertical reel
`clideo reframe take-16x9.mp4 take-9x16.mp4` follows the face like a camera operator: a dead zone keeps the frame still while you talk, eased pans when you move, the eyes held at a set height inside the Reels safe area, and a JSON path you can edit and re-render.

![Left: the 16:9 frame with the moving 9:16 crop; right: the vertical result](docs/images/reframe.png)

<sub>On a 30 s test with a pan, a fast move and 2 s without a face: eyes in frame 100 % of the time, 0.005 px/frame of jitter while the speaker is still, ~44 fps from 4K on an M5.</sub>

### Safe zones: Reels, TikTok and Shorts

![Reels safe zones: full frame and split screen](docs/images/reels-safe-zones.png)

- Dead zones on a 1080×1920 frame, measured from the author's reference sheets: **Reels** top 420, bottom 420, button rail x > 840 from y 1100 · **TikTok** top 252, bottom 704, sides 120, rail x > 840 from y 360 · **YouTube Shorts** top 240, bottom 380, left 60, right 120, rail x > 880 from y 720 · **`all-platforms`**, the intersection, for one render posted everywhere. Pick one with `"safeZone"` in the caption spec; nothing readable goes into red.
- **One caption place**: every card sits on the same baseline (y 1000). In full frame that is just under the chin (the face is measured per take); in split screen it is the seam, captions resting on the gradient.
- Editorial cards grow upward only to just under the chin; only a hook may cross the face.

![The four presets over the same frame: instagram-reels, tiktok, youtube-shorts, all-platforms](docs/images/safe-zones-platforms.png)

![B-roll and layouts](docs/images/broll-layouts.png)

Camera moves inside the reel: an eased slide into the split screen, hard punch-ins on the cuts inside a mode, a close-up for the CTA.

![Stage moves: full, eased transition, split, punch-in, close-up](docs/images/stage-moves.png)

## Audio: voice, music, noise and other languages

### Cut, voice and music

Measured on the example reel's real audio: where the raw take was cut, how even the voice gets, and how the music bed ducks under the speech.

![Cut on measured silences, voice leveling before and after, music ducked under the voice](docs/images/cut-and-audio.png)

### Noise reduction
`clideo denoise take.mp4 take-clean.mp4` removes room noise, hiss and hum with DeepFilterNet3, locally (≈ 6 s for a 3.5 min take on an M-series Mac). Gentle by default (12 dB) so the room still sounds like a room; a recording through a noise-cancelling mic usually needs nothing or the default.

![Spectrogram of the same 7 s of speech with room noise, before and after](docs/images/denoise.jpg)

<sub>Measured on the author's take with pink noise added: noise in the pauses −39.9 → −57.6 dB at 24 dB strength, speech level −1.1 dB. On the clean take at the default 12 dB: −10.7 dB of room noise, speech −0.3 dB.</sub>

### The same reel in another language
`clideo dub` keeps the edit and swaps the voice: phrases are timed from the transcript, the agent translates each one to fit its slot, a voice reads it (ElevenLabs, a local engine or macOS), each line is fitted (tempo 0.9–1.12×, then neighbouring silence), the original music and effects stay, and captions are rebuilt in the new language.

| t (s) | Spoken (pt-BR) | Dub (en) |
|---|---|---|
| 0.0 | Olha a diferença entre essas duas animações aqui. | Look at these two animations side by side. |
| 5.3 | Essa aqui do robô foi o Claude Fable 5.5 que fez. | This robot one was made by Claude Fable 5.5. |
| 29.8 | Era a melhor IA do mundo seis meses atrás. | World's best AI six months ago. |
| 52.1 | Daqui um ano, em 2027, como que as coisas vão estar, cara? | In a year, in 2027, where will we be? |

<sub>The calendário 2030 reel in English: 15 phrases, 2 needed a tempo change (max 1.12×), none too long; final mix −14.0 LUFS.</sub>

## Animation

### Animated b-roll

Ask for "split screen with animation explaining what I say" and the panels whose line is a metaphor or a count are drawn instead of filled with stock clips. Below, "Eu dei superpoderes pro meu Claude Code" ("I gave my Claude Code superpowers"): a pencil sketches a cape on "super", it flares red on "poderes", five power tokens are drawn on "esses aqui são meus", a circled 5 lands on "5".

<p align="center">
  <img src="docs/images/animated-broll.gif" width="480" alt="Sketchbook animation: a round terracotta hero gets a red cape, then five power tokens and a circled 5">
</p>

![The drawn panel inside the reel, beat by beat](docs/images/animated-broll.png)

### Eight drawing styles

The same toolkit draws in eight looks — pick by what the line is about, or have it measure a new look from your references:

<p align="center">
  <img src="docs/images/animation-styles.gif" width="720" alt="Eight animated styles side by side: cut paper, crosshatch ink, risograph, sketchbook, a manim-style math explainer, pixel art, isometric line art light and dark">
</p>
<p align="center"><sub>cut paper · crosshatch · riso · sketchbook (default) — math · pixel · isometric · isometric dark</sub></p>

And as b-roll inside a reel — the same take, one style per section: paper looks as a taped sheet, dark looks as a full panel ([`examples/animation-styles/`](skills/clideo/examples/animation-styles)):

<p align="center">
  <img src="docs/images/animation-styles-reel.gif" width="720" alt="Eight split-screen reel moments: the speaker below and, above, a sketchbook, crosshatch, cut paper, riso, math, pixel, isometric and isometric dark animation">
</p>

| Use case | Style | Example line → drawing |
|---|---|---|
| A metaphor or a personal story beat | sketchbook | "I gave my Claude Code superpowers" → a hero gets a cape |
| How something works inside | crosshatch | "the request goes through three servers" → an inked machine opens up |
| A history or a playful story | cut-paper | "in 2015 it was impossible" → a torn-paper world morphs year by year |
| A product, an offer, a price | riso | "3 for 1 this week" → a printed market stall |
| Numbers, growth, a formula | math | "it grew 10× in six months" → an axis and a curve that takes off |
| An evolution, gaming, retro → modern | pixel | "from 8-bit to 4K" → eras redrawn at their real resolution |
| A product or infrastructure | isometric | "then it ships to the rack" → line-art hardware assembling |
| A whole explainer in one look | any | create mode renders the full 1080 × 1920 video with narration and captions |

The drawing toolkit is bundled in `skills/clideo/animate/` (MIT) and runs through `clideo animate`. How it fits a reel: [`references/animated-broll.md`](skills/clideo/references/animated-broll.md); the examples: [`superpoderes`](skills/clideo/examples/animated-broll/superpoderes), and `calendario`, `codigo`, `resultados`, `trofeu` from the reel below.

### Example: a comparison reel, drawn line by line

"Calendário 2030", posted by the author: Claude's robot animation against a horse made six months earlier. After the hook the two clips play alone for 3 s; from then on something on screen explains every line — split panels that open with their content, four sketchbook panels cued to words, the official marks of the models named, a full-screen montage cut on each spoken item, and one cinematic title painted with a dry brush. The story was reordered so the hook's answer ("six months") lands at 60 % of the reel, breaths were trimmed and clipped camera audio repaired.

![Ten moments of the "calendário 2030" reel](docs/images/calendario-2030.png)

<p align="center">
  <img src="docs/images/brush-title.gif" width="300" alt="The frame blurs, red and black dry-brush strokes paint across, 'estado da arte' lands in serif italic">
</p>

Beat table, the notes that shaped it and the files: [`examples/calendario-2030/`](skills/clideo/examples/calendario-2030). The rules it added to the preset: [`viral-split.md` §6](skills/clideo/references/viral-split.md).

## "Make it like this": measure the reference first
`clideo analyze reference.mp4 ref/` turns a reference video into numbers before any planning: shots and pace (cuts per minute over time), palette, motion, on-screen text (macOS Vision), loudness and BPM, the transcript with its hook and CTA — `report.md`, `analysis.json`, a contact sheet and this timeline:

![Timeline of the calendário 2030 reel: shots, cuts per minute, loudness, speech, captions and type](docs/images/analyze-timeline.png)

<sub>Cut detection on two hand-labelled films: precision 0.93 / recall 0.87 (a 60 s launch film) and 0.89 / 0.93 (the calendário 2030 reel).</sub>

## Languages

Captions show exactly what was said, in the language it was said — never a translation. The spoken language is set explicitly (transcriber + `"language": "pt-BR"` in the caption spec) and drives the caption layout rules: which words render small as connectors and which ones may not end a card ("no" is a connector in Portuguese and a negation in English).

- **Brazilian Portuguese**: proven on the posted example reel, with notes on English product names inside Portuguese speech, colloquial forms (`pra`, `tá`, `né`), number format and accents in caps.
- **English**: connector lists and tests; first real take still to come.
- **Any other language**: captions work; connector rules are off until its word lists are added (one file, one test).

Details: [`references/language.md`](skills/clideo/references/language.md).

## Create mode: an ad from a brief

No footage? Ask for an ad, a product film or "a Reels for X" and the agent switches to **create mode** — it infers edit vs create from the request and asks one short question when it is unclear. The example below is a 34 s product ad the author approved after three review rounds (Keymatic, an Instagram comment → DM automation): eight deliveries from one picture — Reels narrated and sound-only, YouTube narrated and sound-only, Shorts, site narrated, with sound and muted — each with its own CTA.

![Twelve moments of the product ad: the hook, comments pouring in, the laptop opening, the real app as a browser card (keyword, post, DM preview, live), the keyword flying to the phone, the DM arriving, everyone getting it, the offer line, the CTA end card](docs/images/create-ad-strip.png)

<p align="center">
  <img src="docs/images/create-walkthrough.gif" width="420" alt="The real app as a flat browser card: the keyword QUERO is typed, the post is picked, the DM with its link button is written, a step row with one orange progress line advances">
</p>

| Stage | How |
|---|---|
| Brief → script | The brand's real claims only (its free-tier line kept verbatim), the product steps named in the order they happen on screen, a CTA per channel (comment keyword on Instagram, URL on YouTube, an action line on the site) on one shared body |
| Voice | `clideo create tts` (ElevenLabs API incl. v4, a macOS draft voice, or any local TTS) or `clideo create eleven_web` (the website in the user's own browser when the plan's API cannot reach the voice); each take transcribed and checked before use |
| Picture | A deterministic HTML/Three.js timeline: 3D devices with screens as textures (`kit/devices.js`), the **real product** (captured app states played as a flat browser card with eased crops, a real cursor and a step row), kinetic type with blur-in, one stroke weight for every line |
| Fit | The take is placed by adding silence **only in its own pauses** until each product step has its time on screen — the picture's schedule asks for each 0.1 s (`clideo create retime --fit`) |
| Music + mix | `clideo create music` generates instrumental takes (ACE-Step 1.5) on this machine or a GPU box over ssh, installed only on request; the pick is extended by whole bars, mixed as a constant bed 16 LU under the voice (no ducking), SFX on picture events, −14 LUFS |
| Deliver | 240 fps → motion blur → 60 fps, a soft grade, `_upload.mp4` per channel + the post caption as `.txt`; QC prints size, loudness, black stretches and transcribes the ending |

Each format is composed on its own — on 16:9 the app card grows and zooms out to show as much of the page as the vertical cut:

![The same moment in 9:16 and 16:9](docs/images/create-formats.png)

The method, the look and everything that was rejected on the way: [`create.md`](skills/clideo/references/create.md), [`create-direction.md`](skills/clideo/references/create-direction.md); the example's beat map and fit script: [`examples/create-ad/`](skills/clideo/examples/create-ad). Your brand, voice and tone live in a private profile (`~/.config/clideo/profile.md`, [`profiles.md`](skills/clideo/references/profiles.md)), never in the repo.

## Install

```bash
# the skill, for any agent supported by the skills CLI
npx skills add matheusbgodoi/CLIdeo-AI -g -y

# or the bundled installer: one copy in ~/.agents/skills, linked into ~/.claude/skills and ~/.codex/skills
npx github:matheusbgodoi/CLIdeo-AI install

# then, once per machine: the engine workspace (pinned Remotion deps), a Python venv,
# fonts, type-check
node ~/.agents/skills/clideo/scripts/clideo.mjs setup
```

Requirements: ffmpeg, Node ≥ 18 with npm, Python ≥ 3.10, Google Chrome/Chromium for page captures and animation renders (`setup` adds `playwright-core` to drive it; no browser download). macOS or Linux. Engine workspace: `CLIDEO_ENGINE` (default `~/Developer/clideo-engine`; `setup` also takes `--engine <dir>`).

Recommended MCP (downloads b-roll and music):

```bash
claude mcp add youtube-downloader -s user -- npx -y @kevinwatt/yt-dlp-mcp
codex mcp add youtube-downloader -- npx -y @kevinwatt/yt-dlp-mcp
```

Optional licensed fonts — Chamberi Display Bold Italic (the CRIAs accent face) and Redaction Italic — are copied by `setup` when installed on the machine; otherwise use the bundled Playfair (`"serifFont": "playfair"`).

### Use it from Claude Code or Codex

Start a new session after installing, then ask in plain language — the skill's description makes the agent load it for video-editing requests. To call it explicitly: `/clideo` in Claude Code, `$clideo` in Codex.

```text
Edit ~/Movies/take-03.mp4 into a reel. Start full-frame, split screen when I point up,
b-roll of each repo on top, my usual captions, trap instrumental with the drop on the reveal.
Put it on my Desktop.
```

```text
Edita ~/Movies/take-03.mov em um reel com a edição viral tela dividida e deixa na minha mesa.
```

The agent stops twice for approval — the edit plan and the finished reel — unless you ask for end-to-end delivery. Hand-offs and delivered file names follow your language.

### Releases and updates

Stable versions are published as [GitHub releases](https://github.com/matheusbgodoi/CLIdeo-AI/releases) with their notes. Once a day the CLI checks for a new one and prints a one-line notice; `clideo update` installs it and refreshes the engine. Agents running the skill check at the start of a session and offer the update. `CLIDEO_NO_UPDATE_CHECK=1` turns the check off.

### Update and uninstall

```bash
npx github:matheusbgodoi/CLIdeo-AI install                       # update: reinstall the skill
node ~/.agents/skills/clideo/scripts/clideo.mjs setup --skip-make --skip-pip   # refresh the engine
npx github:matheusbgodoi/CLIdeo-AI uninstall                     # removes the skill and its links; the engine workspace stays
```

## Use cases

| Use case | What happens |
|---|---|
| **Raw take → finished reel** | Transcribe, plan cuts/layout/captions/b-roll/audio, cut, compose, mix, verify, deliver (with and without music) |
| **List video ("5 repos that…")** | `full` on each problem, `split` on each answer with a page capture + GitHub badge, spotlight on the line being spoken, editorial on the punchlines, CTA close-up |
| **Keyed character b-roll** | Green-screen clip keyed (dark vignettes and flashes included), placed on the speaker's own blurred room, timed so its key moment lands on a word |
| **Captions only** | Caption an already-edited reel with the fixed-place track |
| **Long source → clips** | Score candidates (hook, coherence, value, energy, platform fit), cut each one |
| **Animated explainer panels** | "Edição viral tela dividida com animação": the metaphor or count on each line is drawn (sketchbook by default), its beats landed on the spoken words, taped into the split panel |
| **Safe-zone check** | QA render with dead zones painted, contact sheet, report |
| **Post caption ("legenda pro post")** | The Instagram text for a reel — edited here or not: promise, one primary goal, hook drafts, body checked against the video, one CTA that exists, ≤ 5 topical tags; plain text ready to paste, a 3-line diagnosis, A/B angles on request |
| **Clean a noisy take** | `clideo denoise` before the voice chain; gentle by default |
| **Horizontal take → vertical** | `clideo reframe` follows the face; edit the JSON path if a moment needs a different framing |
| **"Make it like this"** | `clideo analyze` measures the reference (pace, palette, type, audio, hook) before the plan |
| **Same reel, another language** | `clideo dub`: translated voice fitted to the timing, original music kept, captions rebuilt |
| **Product ad from a brief (create mode)** | Script with the brand's claims, narration, the real app as a browser card on 3D devices, voice fitted in its own pauses, music bed, one picture → every channel with its own CTA, caption `.txt` |

More, with the approval points: [`docs/use-cases.md`](docs/use-cases.md). The example reels' compositions, caption specs and audio plans: [`five-repos/`](skills/clideo/examples/five-repos) and [`calendario-2030/`](skills/clideo/examples/calendario-2030).

## CLI

The CLI ships inside the skill: `node <skill-dir>/scripts/clideo.mjs <command>` (agents use this form), or `clideo <command>` after `npm i -g github:matheusbgodoi/CLIdeo-AI`.

```bash
clideo setup [--skip-pip] [--engine DIR]
clideo transcribe IN words.json --lang pt [--model medium]  # word timestamps
clideo silences IN silences.json [--words words.json]      # silences, valleys, speech blocks
clideo plan --words W --spec S --out P [--media M]   # caption plan from word timestamps
clideo check P                                      # validate the caption timeline
clideo render COMPOSITION P OUT [remotion flags]    # CaptionTrackVideo or a per-reel composition
clideo key IN OUT.webm [--mode green|white|black] [--start S] [--black-until S] [--preview PNG]
clideo capture URL OUT.png [css_height] [css_width] [light]
clideo sfx whoosh|impact|pop OUT.wav [--dur S]
clideo mix AUDIO_PLAN OUT.wav                       # voice leveling + ducked music + clips + SFX
clideo finalize IN OUT.mp4 [lufs]                   # -14 LUFS, H.264 yuv420p, faststart
clideo sheet VIDEO OUT.png [every_n] [crop_y:crop_h]
clideo post-caption CAPTION.txt [--lang pt|en] [--keyword WORD]   # post caption rules: length, <=5 tags, one CTA, no hype
clideo animate TOOL [args]                          # drawn b-roll: build, still, export, review...
clideo denoise IN OUT [--strength 12]              # AI noise reduction
clideo reframe IN OUT.mp4 [--aspect 9:16]           # face-tracking vertical crop
clideo analyze VIDEO OUTDIR                         # measured breakdown of a reference
clideo dub prepare|voice|words|mix ...              # localization
clideo version --check · clideo update              # releases
clideo create TOOL [args]                           # create mode: tts, eleven_web, music, align, retime, extend_music, frames, finish, qc
```

Every flag and default: [`references/engine.md`](skills/clideo/references/engine.md).

## Documentation map

| Topic | File |
|---|---|
| Entry point for agents (hard rules, defaults, workflow, commands) | [`SKILL.md`](skills/clideo/SKILL.md) |
| Default preset | [`viral-split.md`](skills/clideo/references/viral-split.md) |
| Stage-by-stage workflow and delivery | [`workflow.md`](skills/clideo/references/workflow.md) |
| Spoken language, pt-BR, adding a language | [`language.md`](skills/clideo/references/language.md) |
| Cutting rules and pacing | [`cutting.md`](skills/clideo/references/cutting.md) |
| Full/split stage, face measurement, fixed caption place | [`layouts.md`](skills/clideo/references/layouts.md) |
| Caption track and spec fields | [`captions.md`](skills/clideo/references/captions.md) |
| Post caption: facts vs practice, hook/CTA/hashtags, checker, evals | [`references/post-caption.md`](skills/clideo/references/post-caption.md) |
| B-roll, keying, page captures, badges | [`broll.md`](skills/clideo/references/broll.md) |
| Drawn/animated b-roll | [`animated-broll.md`](skills/clideo/references/animated-broll.md) |
| Safe zones | [`safe-zones.md`](skills/clideo/references/safe-zones.md) |
| Motion overlays | [`motion-overlays.md`](skills/clideo/references/motion-overlays.md) |
| Audio plan, voice, music, SFX, loudness | [`audio.md`](skills/clideo/references/audio.md) |
| QA and hand-off | [`qa.md`](skills/clideo/references/qa.md) |
| Setup, CLI, components, props | [`engine.md`](skills/clideo/references/engine.md) |
| Create mode (ads/product films from a brief) | [`create.md`](skills/clideo/references/create.md), [`create-direction.md`](skills/clideo/references/create-direction.md), [`create-voice.md`](skills/clideo/references/create-voice.md), [`create-music.md`](skills/clideo/references/create-music.md) |
| User/brand profile | [`profiles.md`](skills/clideo/references/profiles.md) |
| Noise reduction · reframing · reference analysis · dubbing | [`denoise.md`](skills/clideo/references/denoise.md), [`reframe.md`](skills/clideo/references/reframe.md), [`analyze.md`](skills/clideo/references/analyze.md), [`dub.md`](skills/clideo/references/dub.md) |
| Releases and updates | [`releases.md`](skills/clideo/references/releases.md) |
| Provenance of every rule | [`sources.md`](skills/clideo/references/sources.md) |

## Repository layout

```
skills/clideo/
  SKILL.md                   entry point: hard rules, defaults, workflow, commands, reference map
  agents/openai.yaml         Codex display metadata
  references/                viral-split, workflow, language, cutting, layouts, captions, broll,
                             animated-broll, safe-zones, motion-overlays, audio, qa, engine, sources
  engine/remotion/clideo/    Remotion entry: caption track, hook cards, stage (full/split),
                             page b-roll, GitHub badge, paper card, safe slots, language lists
  animate/                   vendored cth9191/animate (MIT): canvas animation kit, 7 styles, tools
  scripts/                   clideo.mjs (CLI), setup, make-plan, check-plan, key-clip, capture-page,
                             sfx, mix, finalize, contact-sheet, animate-runtime (Playwright shim)
  templates/                 ReelWithOverlays.tsx
  examples/                  spec.json, five-repos/ and calendario-2030/ (composition + spec + audio plan),
                             animated-broll/ (superpoderes, calendario, codigo, resultados, trofeu: drawn panels)
bin/clideo.mjs               npm/npx entry, forwards to the skill's CLI
docs/                        use cases, README images
tests/                       node --test (plan, language, timeline, segmentation, stage)
```

## Development

`npm test` runs the plan, language, timeline and stage tests (the timeline tests use the engine workspace's esbuild and are skipped before `clideo setup`). Conventions for changing the skill: [`AGENTS.md`](AGENTS.md).

## Credits and license

Caption look: CRIAs Captions (Premiere extension by the author). GitHub mark from primer/octicons (MIT). The vendored animation toolkit in `skills/clideo/animate/` keeps its own MIT license file.

MIT for this repository's code and docs (the vendored `animate/` keeps its own MIT notice). The demo excerpt and images show the author's own reel.
