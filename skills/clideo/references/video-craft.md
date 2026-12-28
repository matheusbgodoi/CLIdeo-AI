# Video craft — portable direction inside CLIdeo

Use for created scenes, motion b-roll and reference reconstruction. This is an original CLIdeo synthesis informed by the source map in hyperframes-study.md. These are craft heuristics, not performance claims or scientific guarantees. User presets, brand identity, supplied reference and actual evidence override these defaults.

For autonomous direction and source-backed Cinetic motion, follow `direction-motion.md` and `film.md`. The isolated toolkit supplies implementation, while the current brief/profile/reference owns style and the primary clock.

## A visual specification before code

Read the project's actual brand/design spec, then the approved CLIdeo style. Record concrete palette roles, local font files/weights, material, focal object, framing, and the clock (voice, music or source frames). Keep source facts separate from inferred choices. Do not import a generic style preset over a brand or a reference. A scene needs a cause and an outcome: show the action that proves the claim, rather than a row of cards announcing features.

For open-ended creation, consider different visual forms (one carrier object evolving, a physical camera tour, a before/after transformation, rhythmic typography); pick the form that explains this subject. Existing authorization for end-to-end delivery covers routine direction choices. Do not create new approval gates. Reference reconstruction follows the reference, not a newly invented story.

Write a small per-shot specification: exact frame range; what the viewer understands; foreground/background objects; copy source; visual action; hold; transition cause; sound cue; provenance. A storyboard frame is a state in an action, not automatically a slide. Recurring objects continue between states; retain geometry and identity. A real product demonstration uses real product screens and honest features. Use Safari for authorized browser work on this machine.

## Deterministic engineering

Every visual state is derived from its requested frame. In a React composition use frame/fps and deterministic interpolation; in native reverse JSON use finite local keyframes; in Blender use explicit keyed frames. Never accumulate animation from earlier frames, wall-clock timers, unseeded randomness or live network responses. Freeze assets/fonts locally, with source and version/hash recorded. Keep scene code, timeline and asset roles separate enough to edit independently.

Frame intervals are half-open. Store integer frame boundaries; for musical beats compute `round(index * fps * 60 / bpm)` from the original index each time, not by adding a rounded beat length. Fractional fps stays rational in measurement/encoding. Reference caption pixels own caption switch frames; narration anchor words own new spoken-caption timing.

One owner drives each animated property. Independent layers should have stable IDs and explicit order. Measure layout before rendering; do not derive geometry from changing layout during a tween. Native reverse `check` validates asset/timing/schema boundaries, not semantic completeness. Existing caption checks remain separate.

## Choreography by function

- Entrances decelerate into a readable, stable position. Exits accelerate cleanly. Camera travel usually needs a smooth departure and landing; constant-speed rotation/progress can be linear. Pick the curve for its role rather than reusing the same ease everywhere.
- Use anticipation, action, landing and hold where the subject benefits. Overlap a following action when attention can move to it; avoid both entirely sequential motion and everything arriving at once.
- The hero moves; supporting details yield. A landed title stays readable while activity moves elsewhere. Avoid idle drift on every word, springy opacity and endless floating decoration.
- Motion blur follows the direction and speed of a real fast move. A symmetric Gaussian blur is not equivalent to directional blur. Inspect the fast frames, not just the rest states. For a reference, rebuild only blur actually observed.
- Match cuts share a visible anchor, direction or action. A click can cause the next state; an object can grow into a new world. A transition is not a substitute for the missing causal shot.
- Reference timings win. In creation, vary entrance vocabulary deliberately: hard switch, wipe, type reveal, word emphasis, scale landing, focus change. Do not turn every title into a fade-and-slide.

Native reverse exposes position/size/rotation/opacity keyframes and hard switches. Advanced paths, masks, graded blur, vector tracing and simulations belong in the existing CLIdeo scene source or Blender, then return as a locally rendered clip with its editable source retained. Do not pretend an unsupported effect is implemented by a similar name.

## Typography and composition

Use the correct local font file. Check actual glyph ink bounds, especially numerals, rather than trusting CSS/font size. Match width, cap height, weight, stroke and tracking separately. A substitute font should be named. Text has an arrival, a readable hold and an exit; animated fills or highlights can change during the hold without the line wandering.

New vertical work uses CLIdeo's per-platform safe zones and face avoidance; supplied reference copying uses the measured reference placement unless the user asks for adaptation. Mobile is a composition decision: check seams, faces, caption rails and button overlays at phone size. A tiny full-screen desktop screenshot is not a readable demonstration; frame the region that proves the action while preserving its truthful context.

A background is a designed layer: sample its values/material and its behavior over time. Keep foreground contrast and one focal hierarchy. Test delivery compression on subtle gradients/textures; do not invent proof by adding charts, counters or polished mock UI unsupported by the source.

## Sound and media provenance

The active clock comes first: spoken anchors for narration, measured beats for a music-led piece, native source frames for reconstruction. A sound cue has a visible cause and a measured peak; reuse CLIdeo's mixer, beatgrid, SFX catalog and loudness checks. Do not replace approved audio defaults with arbitrary upstream levels or add music/voice to a reference copy. Original footage is not silently regenerated. Generated shots and cleaned/cropped assets are declared as such.

Keep an asset ledger with local path, originating source, license/authorization context, crop, treatment, hash and what remains editable. Reuse approved assets/components before inventing replacements. The external registry is inspiration, not a runtime dependency or a license to vendor foreign source into CLIdeo. Preserve approved style identities rather than adopting a catalog's look globally.

## Review what actually changes

Build evidence at three scales: a scene storyboard (start/hold/payoff), consecutive strips across cuts and key moves, and a phone-size review for vertical work. Describe what an unfamiliar viewer can infer without your explanation. An object that only makes sense after a verbal defense needs a visual fix.

Write defects as `frame/time · object/region · observed mismatch → concrete change`. Prioritize broken/missing content and unreadable text, then timing/continuity, then material/detail. Compare against the shot specification and reference. Recheck the changed region and its neighboring frames after a fix. In a reconstruction use reverse.md's every-frame comparison and full-resolution ROI passes; in a new film use the specification and existing QA/safe-zone checks.

Record what was measured, what was visually inspected and what remains unchecked. A contact sheet does not prove audible sound or hidden frames. No single similarity score proves fidelity, editability, acting quality, truthful product behavior or a good story.
