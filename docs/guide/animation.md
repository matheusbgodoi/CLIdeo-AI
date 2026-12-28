[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Animation


## Animated b-roll

Ask for "split screen with animation explaining what I say" and the panels whose line is a metaphor or a count are drawn instead of filled with stock clips. Below, "Eu dei superpoderes pro meu Claude Code" ("I gave my Claude Code superpowers"): a pencil sketches a cape on "super", it flares red on "poderes", five power tokens are drawn on "esses aqui são meus", a circled 5 lands on "5".

<p align="center">
  <img src="../images/animated-broll.gif" width="480" alt="Sketchbook animation: a round terracotta hero gets a red cape, then five power tokens and a circled 5">
</p>

![The drawn panel inside the reel, beat by beat](../images/animated-broll.png)

## Animation styles

The same toolkit draws in eight looks — pick by what the line is about, or have it measure a new look from your references:

<p align="center">
  <img src="../images/animation-styles.gif" width="720" alt="Twelve animated styles: cut paper, crosshatch ink, risograph, sketchbook, a manim-style math explainer, pixel art, isometric line art light and dark, then painted storybook, golden hour anime, Morph UI mono and Morph UI flood">
</p>
<p align="center"><sub>Row 1: Cut Paper · Crosshatch · Riso · Sketchbook (default) — Row 2: Math · Pixel · Isometric · Isometric Dark — Row 3: Painted Storybook · Golden Hour Anime · Morph UI · Mono · Morph UI · Flood</sub></p>

| Style | What it is | Engine |
|---|---|---|
| Sketchbook · Crosshatch · Cut Paper · Riso · Math · Pixel · Isometric (light / dark) | drawn b-roll that explains the line being said, cued to the words | `clideo animate` (animate/ toolkit) |
| **Painted Storybook** | hand-painted characters (p5.brush watercolour, boiling ink), little stories with emotions — bring your own characters | `clideo paint` |
| **Spot Ink** | isometric ink scenes for tech/AI reels: boiling ink on white paper, two spot colours (one per subject), brand robots, energy entities, cameras that never stop — the "com animação" look on tech topics | React canvas (`lib/spotink*.ts`) |
| **Golden Hour Anime** | a hand-painted anime film: low sun, painted cloud bands, multiplane haze, dab foliage, cel-shaded characters | React canvas (`lib/anime/`) |
| **Morph UI · Mono** | one UI shape morphing through app states, clean: warm grey, black and white, Geist | React canvas (`lib/morph.ts`) |
| **Morph UI · Flood** | the same, full and colourful: each section floods a new colour from the cursor | React canvas (`lib/morph.ts`) |
| **[Noir Cut / Noir](#noir-cut--noir)** | dark textured paper, one brief opening burst and focused organic morphs; landscape title and b-roll clips | `clideo noir-cut` (native Python + FFmpeg, no browser) |

And as b-roll inside a reel — the same take, one style per section: paper looks as a taped sheet, dark looks as a full panel ([`examples/animation-styles/`](../../skills/clideo/examples/animation-styles)):

<p align="center">
  <img src="../images/animation-styles-reel.gif" width="720" alt="Eight split-screen reel moments: the speaker below and, above, a sketchbook, crosshatch, cut paper, riso, math, pixel, isometric and isometric dark animation">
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

The drawing toolkit is bundled in `skills/clideo/animate/` (MIT) and runs through `clideo animate`. How it fits a reel: [`references/animated-broll.md`](../../skills/clideo/references/animated-broll.md); the examples: [`superpoderes`](../../skills/clideo/examples/animated-broll/superpoderes), and `calendario`, `codigo`, `resultados`, `trofeu` from the reel below.

## Noir Cut / Noir

The approved **MATHEUS** study establishes this look: textured dark paper, ivory/cobalt/yellow cutouts, a brief opening burst and expressive letter morphs. After the introduction, the transforming subject stays readable against generous dark space. “Noir” is the short name when requesting the style; the command remains `clideo noir-cut`.

<p align="center"><img src="../images/noir-cut.gif" width="640" alt="Approved Noir Cut MATHEUS animation: brief burst followed by isolated organic letter transformations"></p>

```bash
clideo noir-cut check
clideo noir-cut render --scene title --word matheus --out matheus-silent.mp4
clideo noir-cut render --scene title --word energia --out energia-silent.mp4
clideo noir-cut sound --scene title --out audio
```

The native Python/FFmpeg backend includes the drawing kit, vector profiles, parameterized typography, seeded grain and original sound synthesis. Dependencies and the font are checked by `noir-cut check`; no engine setup or browser is needed. The renderer makes opaque 16:9 clips at 24 fps. See the [complete runtime and audio workflow](../../skills/clideo/references/noir-cut.md).

The opening and MATHEUS choreography use measured contours from the supplied artwork; alternative words use parameterized lettering. The source raster/video and audio are not opened at render time. Matheus rejected **Pulso** as visually crowded and **Caos vira caminho** as too static; both remain historical studies. The [approved composition rules](../../skills/clideo/experiments/noir-cut/STYLE.md#approved-composition) govern new uses.

## Spot Ink

Ask for "edição viral com animação" on a tech or AI topic and every idea gets a panel in **Spot Ink**: white paper,
black ink that boils on twos, manga hatching and focus lines, and only two spot colours painted under the line, one per
subject (in the example GPT-6 Astra blue and Qwen purple). Sets, charts and data are real isometric 3D under a camera
that orbits, pushes and whips; the AIs are robots with their brand's traits on head and chest, or living light —
filament clouds, a rotating orb, lightning tendrils — on a dark "inside the machine" paper. Something changes every
half second, every word lands an event, states morph into each other. Two title cards come with it: `ScalpelTitle`
(a word assembled from weights and cut by a scalpel of light) and `ImpactTitle` (a manga impact drop for "é insano").

<p align="center">
  <img src="../images/spot-ink-reel-strip.jpg" width="760" alt="Seven moments of the reel: ink panels on a paper sheet above the speaker">
</p>

| | |
|:---:|:---:|
| <img src="../images/spot-ink-rig-sheet.jpg" width="340" alt="Rig sheet: both robots, the four hands, tools held in the grip, the iso set, the energy entities, morphs and eyes"><br><sub>The rig sheet — check it before a new piece</sub> | <img src="../images/spot-ink-energy.jpg" width="340" alt="The orb sending tendrils into the filament cloud"><br><sub>Energy entities on paper</sub><br><img src="../images/spot-ink-dark.jpg" width="340" alt="The same on the dark paper"><br><sub>…and inside the machine</sub> |

The example, "O GPT fez uma cirurgia em outra IA" (40 s, six ink scenes, two article pages, a film reference, both
title cards), with its beats, cut script and the author's notes v1 → v3:
[`examples/spot-ink/gpt-cirurgia-ia/`](../../skills/clideo/examples/spot-ink/gpt-cirurgia-ia/README.md). Rules for
agents: [`references/spot-ink.md`](../../skills/clideo/references/spot-ink.md).

## Golden Hour Anime

A hand-painted anime film look, "more realistic, but clearly animation": a low sun, skies in long painted cloud bands,
multiplane depth with aerial haze, foliage made of hundreds of leaf dabs, cel-shaded characters with a warm wobbling
ink line, bloom and film grain — painted per frame in code, deterministic, ~25 s for a 20 s film on an M5. Bring your
own characters; the example stars Keymatic's robot and creator.

<p align="center">
  <img src="../images/golden-hour-anime.gif" width="270" alt="A golden-hour sky over a terracotta city; the creator buried in comment notes; the robot waking under ivy; orange origami birds; tea at sunset">
</p>
<p align="center"><sub>"Keymatic — golden hour", 20 s, 1080×1920. With its sound (a generated effect on every event): <a href="../videos/golden-hour-anime.mp4">golden-hour-anime.mp4</a>. The look was studied from the short film "The Moss Keeper"; all code is CLIdeo's.</sub></p>

The second film, "Keymatic — no horário certo" ("right on time"): scheduled posts pegged on a line under the glass, each
flying out as a paper bird at its hour while she is away; seven shots and three dissolves over 30 s.

<p align="center">
  <img src="../images/golden-hour-anime-agendados.gif" width="270" alt="Post cards pegged on a line; the robot waves her goodbye; a clock races and a card flies out as a paper bird; she swings over the valley; a neighbour at a window watches the birds">
</p>
<p align="center"><sub>30 s, 1080×1920, with its effects (music bed not shipped): <a href="../videos/golden-hour-anime-agendados.mp4">golden-hour-anime-agendados.mp4</a>.</sub></p>

Characters are one silhouette from the shoulder to the fingertips, the thumb sits on its anatomical side and every
grip wraps what it holds — a phone upright in the hand, a fist round a rope, a card in a pinch. The rig sheet checks it
before a film is animated:

<p align="center">
  <img src="../images/golden-hour-anime-hands.png" width="720" alt="Rig sheet: the creator and the robot waving; a phone held upright, thumb on the near edge; fists on swing ropes; a right × left hand matrix">
</p>

The painter library, the look rules, the character rig rules and how to make a film:
[`golden-hour-anime.md`](../../skills/clideo/references/golden-hour-anime.md),
[`examples/golden-hour-anime/`](../../skills/clideo/examples/golden-hour-anime).

## Morph UI · Mono and · Flood

One element, never cut, becomes a dozen app states — a button, a loader, a player, a slider that stretches past its
max, a toggle flipped on the beat, a liquid tab indicator, a chart that draws itself, a command palette, a toast —
driven by a cursor with real clicks and drags, on a song's beat grid, looping. **Mono** is the clean one (warm grey,
black and white); **Flood** is the full, colourful one (every section floods a new colour from the cursor). For product
demos, ads and b-roll that shows an app working.

<p align="center">
  <img src="../images/morph-ui.gif" width="600" alt="Left: a black-and-white shape morphing between app states on warm grey. Right: the Keymatic flow on colour floods: keyword chip, Direct message with a button">
</p>
<p align="center"><sub>Left: Mono (button → player → slider → toggle → tabs → chart → ⌘K → toast). Right: Flood, Keymatic's flow "Do comentário ao Direct" ("from the comment to the Direct"). Watch Mono with its music: <a href="../videos/morph-ui-mono.mp4">morph-ui-mono.mp4</a>.</sub></p>

```bash
clideo beatgrid song.mp3 --json beats.json      # BPM and downbeats: everything lands on the grid
# states on the grid → one frame per beat to check → render at 240 fps → 4 subframes blended to 60 fps
```
How it is built, the rules and both examples: [`morph-ui.md`](../../skills/clideo/references/morph-ui.md),
[`examples/morph-ui/`](../../skills/clideo/examples/morph-ui). The look follows the open prompt template
"one shape, a dozen UI states" by @twoclipping; all code is CLIdeo's.

## Painted Storybook

A ninth look, for when the idea is a little story with a character: watercolour fills and boiling ink painted with
p5.brush, a character turned through drawn key views with 31 emotions and painted reactions (!, ?, sweat, hearts, a
bulb), iris and brush-wipe transitions, no text. Bring your own characters — a mascot, a brand's people — and they are
painted the same way. `clideo paint new <piece>` starts one; the kit's guide makes the agent storyboard first and
check contact sheets before rendering.

<p align="center">
  <img src="../images/painted-storybook.gif" width="360" alt="A painted box character sleeps on a hill at night, sees a shooting star, has an idea, walks off through a brush-wipe, finds the star, sends it back to the sky and ends with heart eyes">
</p>
<p align="center"><sub>The kit's 11 s demo (ClaudeAnimationBase, MIT). With a sound effect on every event: <a href="../videos/sfx-on-animation.mp4">sfx-on-animation.mp4</a>.</sub></p>

## Example: a comparison reel, drawn line by line

"Calendário 2030", posted by the author: Claude's robot animation against a horse made six months earlier. After the hook the two clips play alone for 3 s; from then on something on screen explains every line — split panels that open with their content, four sketchbook panels cued to words, the official marks of the models named, a full-screen montage cut on each spoken item, and one cinematic title painted with a dry brush. The story was reordered so the hook's answer ("six months") lands at 60 % of the reel, breaths were trimmed and clipped camera audio repaired.

![Ten moments of the "calendário 2030" reel](../images/calendario-2030.png)

<p align="center">
  <img src="../images/brush-title.gif" width="300" alt="The frame blurs, red and black dry-brush strokes paint across, 'estado da arte' lands in serif italic">
</p>

Beat table, the notes that shaped it and the files: [`examples/calendario-2030/`](../../skills/clideo/examples/calendario-2030). The rules it added to the preset: [`viral-split.md` §6](../../skills/clideo/references/viral-split.md).
