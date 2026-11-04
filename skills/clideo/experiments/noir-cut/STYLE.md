# Noir Cut

**Experimental, not approved.** Original native renderer and sound synthesis. This is a measured reconstruction study, with explicit differences; do not market it as a perfect copy.

## Visual grammar

A small focal point earns a large reveal. Empty black paper creates tension. White dry marks gather around a fixed nucleus. Cobalt appears before yellow; near the reveal, warm ivory fills the entire screen once. A compact collage becomes a readable lowercase word. One letter continues performing while its neighbors remain still. A jagged yellow/cobalt stroke cuts the word away, leaving a four-point star.

Measured reference values (decoded compressed RGB, not authoring colors): ground `#080509`, title `#F2EFF3`, inversion `#FCF9EC`, cobalt `#342DDF`, yellow `#F7C50B`. Reference size 1276×718, 341 picture frames at 24 fps; reconstruction 1920×1080. Main title spans about 41% of width and 12% of height. Center at (50%,50%); title baseline near 56% height. Fine background grayscale high-pass standard deviation approximately 1.46/255 in the measured patch. These values belong to this reference, not universal style rules.

Motion predominantly on twos at 24 fps. Source title-hold grain and some letter motion evolve on ones; the native renderer allows grain updates after frame 184. Preserve clean holds and discrete drawn poses. Use eased arcs and stretched strokes for speed, not interpolated 60 fps motion. Nucleus envelope in `nucleus-profile.json` is measured; flare p99 radii are censored by the central measurement window, and solid-core radius ceases to be valid when the dark letter covers the center.

## Timing, reference reconstruction

| Frame | Event |
|---|---|
| 0–12 | Tiny orbital scribbles and first central spark |
| 30 / 62 / 90 | Blue / yellow / dense ivory radial marks |
| 112–121 | Horizontal electric anticipation |
| 122–136 | Central explosion followed by ivory screen and rotated letter |
| 137 | Exact dark return |
| 138–183 | Paper letters assemble and settle |
| 184–309 | Word holds; second letter changes tile/color/rotation/spiral |
| 310–314 | Thin horizontal yellow cut |
| 315–322 | Zigzag erases title and contracts |
| 323–335 | White star diminishes toward right |
| 336–340 | Empty textured tail |

## Sound grammar

Original procedural, sample-free sound: opening air, rising slightly unstable bowed harmonics, paper scratches, short clicks, stereo reflections, falling sub at the measured 4.625s cue, late sparse accents and closing hit at 13.083s. Audio anticipation intentionally precedes the visual explosion at 5.083s. Sparse listening space matters more than a steady musical beat. Reference integrated loudness −14.1 LUFS / LRA 11.4; these are measurements, not evidence that our timbre matches. Normalize final output with Clideo and measure it again.

`noir-sfx-only` removes the tonal suspense bed but retains tonal impacts and resonant sound effects. It is not a silent version. All sounds are original synthesis; no reference samples or commercial SFX files are shipped.

## Reuse API

- `Canvas`: paper ground/grain, polygons, line, circle, star, heavy glyph, word and zigzag.
- `main_scene(frame, word, width)`: reference-shaped title sequence.
- `demo_scene(frame, word, width)`: four original scene applications.
- `sound.compose(duration, seed)`: title sound design, full/SFX/bed stems.
- `sound_usecases.compose_usecases(seed)`: separate 18 s demonstration arrangement.

New stories must map each anticipation and payoff to a visible event. The demonstration proves title, idea/lightbulb, time/clock, communication/message and number/count use. Caption integration, alpha exports and placement over real footage are future integration work, not validated features.

## Frame checklist

1. Focal object remains readable at 360px width.
2. Black remains the majority except the deliberate reveal inversion.
3. Yellow and cobalt are event accents; white carries the primary silhouette.
4. Long broken streaks read as velocity, never random confetti.
5. Heavy lowercase type has tight counters and rough edges; other letters hold while the selected letter performs.
6. Reveal timing and sound anticipation are intentional and measured.
7. End clears to quiet texture; no appended logo, CTA or unrelated branding.
8. Seeds and seeking are deterministic; no wall-clock or unseeded randomness.

## Not matched / limits

Exact typeface unidentified; local Montserrat Black is a substitute with thickening and paper-edge displacement. Letter anatomy, arbitrary brush paths, original texture process and individual angular particle trajectories differ. Nucleus geometry follows measured features, while the brush field is independently generated. Sound waveform and timbre differ; listening approval has not been performed by a human. No metric establishes perceptual identity. ASCII single words only, no font redistribution, no alpha or active pipeline registration.
