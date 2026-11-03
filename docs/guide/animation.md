[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Animation


## Animated b-roll

Ask for "split screen with animation explaining what I say" and the panels whose line is a metaphor or a count are drawn instead of filled with stock clips. Below, "Eu dei superpoderes pro meu Claude Code" ("I gave my Claude Code superpowers"): a pencil sketches a cape on "super", it flares red on "poderes", five power tokens are drawn on "esses aqui são meus", a circled 5 lands on "5".

<p align="center">
  <img src="../images/animated-broll.gif" width="480" alt="Sketchbook animation: a round terracotta hero gets a red cape, then five power tokens and a circled 5">
</p>

![The drawn panel inside the reel, beat by beat](../images/animated-broll.png)

## Drawing styles

The same toolkit draws in eight looks — pick by what the line is about, or have it measure a new look from your references:

<p align="center">
  <img src="../images/animation-styles.gif" width="720" alt="Eight animated styles side by side: cut paper, crosshatch ink, risograph, sketchbook, a manim-style math explainer, pixel art, isometric line art light and dark">
</p>
<p align="center"><sub>cut paper · crosshatch · riso · sketchbook (default) — math · pixel · isometric · isometric dark</sub></p>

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

## Painted storybook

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
