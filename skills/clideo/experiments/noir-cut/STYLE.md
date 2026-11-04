# Noir Cut V2 — organic cut-paper motion

Approved by Matheus on 2026-11-04 after V2 reference review. V1's structure was liked; its geometry moved too rigidly. V2 separates the reference-specific calibration movie from reusable independent animation. MATHEUS remains the approved composition reference. The first original narrative was rejected as too sparse; Pulso was subsequently rejected as visually crowded.

## Approved composition

Matheus clarified on 2026-11-04: use **one brief explosion in the introduction**, as in MATHEUS. Let the burst finish, then keep the subject or selected letter in focus, with local organic morphs, subtle material motion and restrained event accents. Preserve generous dark negative space. Continuous radial streaks and repeated explosive fields made Pulso too crowded; its higher movement-density scores are not a target for this style. The requested improvement was richer shape transformation, not effects covering the whole film.

“Noir” is the short request name for Noir Cut. The existing command is `clideo noir-cut`; the approved title/calibration behavior is unchanged.

## Measured mechanism

The first 341 source frames were measured and inspected. Much of the illustration changes on twos at 24 fps. Real exceptions occur in letter choreography, so the calibrated typography retains every source frame's pose. A single global “freeze every second frame” drops those exceptions.

The bright field is an inward gathering of irregular brush fragments. Two independently tracked colored strokes confirm contraction toward the nucleus; optical flow supports the direction. V1 incorrectly emitted nearly straight rays outward. The reference also changes each stroke's outline, length, splitting and intensity, and its nucleus changes asymmetric topology. Translation, rotation and scaling of a fixed X do not reproduce this.

V2's calibration path redraws sparse measured vector poses. Counts, ordering, irregular direction changes, nucleus shape and envelope follow source measurements. The word animation includes separate falling/colliding letters, paper fragments, flower/hoop accents, an enlarged tile with a shrinking letter, blue glyph substitution, a smiley-like shape, spiral, handwriting, slice, torn bolt and a final star. Shape substitutions and changing counters are essential.

## Material and palette

Decoded source medians: near-black `#080509`, title `#F2EFF3`, flash `#FCF9EC`, cobalt `#342DDF`, yellow `#F7C50B`. These are measured encoded RGB values, not known authoring swatches. Source 1276×718; output 1920×1080. Title footprint approximately 41% of width and 12% of height, baseline near 56%.

Texture is material-specific. Source blank-patch highpass standard deviation ≈1.81/255 versus V1 ≈0.66. White-letter interiors have only ≈0.20 highpass standard deviation; halo ≈48 in the measured bright/dark patch. These are local ROI measurements, not global grain-amplitude sliders. Dark paper carries the visible fine texture; white glyph interiors stay clean; the light halo carries concentrated high-frequency grain. Preserve noise scale when resizing.

Measured late source grain holds for roughly 3 frames, then transitions on a fourth before a new pattern. This is independent of the principally 12 Hz drawing cadence. Do not substitute independent per-frame white noise, a permanently frozen background or a single grain amount across every material. All newly synthesized noise must be seeded and seekable.

## Structure and sound

| Frame | Event |
|---|---|
|0–29|Orbital scribbles, changing tilted needles and central spark|
|30–111|Cobalt, then yellow and ivory brush fragments converge|
|112–125|Electrical anticipation and growing white explosion|
|126–136|Ivory inversion with a stacked letter|
|137|Dark return|
|138–183|Individual letters collide, deform and shed decorative fragments|
|184–268|Neighbor letters hold; selected letter performs staged transformations|
|273–294|Smiley-like substitution, circles and spiral|
|297–303|Handwritten letter and small-glyph transition|
|308–322|Slice, torn bolt and contraction|
|323–335|Right-side star changes shape and diminishes|
|336–340|Textured empty tail|

Original synthesized sound retains the accepted title arrangement: ascent, paper sweeps, anticipation, sub impact at 4.625 s, sparse accents and closing hit at 13.083 s. The source-shaped visual explosion at 5.083 s follows the audio anticipation. The rejected Pulso and bird narratives retain their original audio arrangements as development history, not as approved pacing templates. Measure final output with Clideo. Sound is structurally inspired, not waveform/timbre-identical.

## Reuse rules

1. Start with a semantic change and give it an actual changing silhouette: knot→ribbon, paper→bird, star→glyph. Do not substitute a stationary icon that rotates.
2. Apply the approved composition rule above: one brief introductory burst, then a clear subject with localized transformation and restrained accents.
3. Use paper-white silhouettes, cobalt shadows and yellow event accents; dark negative space remains dominant.
4. Separate drawing pose cadence, texture cadence and individual event timings.
5. Let clean holds establish the word; move the selected element rather than making every neighbor wobble.
6. Pair sound attacks with visible transformations, and reserve a quiet interval before the biggest payoff.
7. Test arbitrary seeking and repeated rendering. Every result must depend only on inputs and seeded time.
8. Prove generalization with an independently authored scene, not only a different label over the calibration clip.

## Proven and pending

The corrected V2 actual encode was decoded and inspected across all 341 frames. It restored inward motion, the measured title choreography, nested eye islands and spiral color continuity. Final figures and executed tests are recorded in `VALIDATION.md`, with full private evidence in the project workspace. Silhouette overlap, flow metrics and noise spectra are useful diagnostics, not a global percent-perfect claim.

The approved native backend is registered under `clideo noir-cut`. Pending capabilities remain alpha exports, integration over real footage, caption safe areas and general multilingual typography; approval does not imply those capabilities exist.
