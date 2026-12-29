# Preset — viral split-screen edit

The author asks for it in Portuguese as "edição viral tela dividida".

Tags: [H] heuristic; every other number is measured in the reference reel (sources.md).

Status: **default preset** for Matheus's talking-head reels. Approved and posted by him on 2026-11-01 ("ficou PERFEITO! postei" — "it came out PERFECT! I posted it"). Reference reel: "5 repos" — composition, spec and audio plan in `examples/five-repos/`. For viral talking-head shorts (`edit-intent.md`), when a request does not name another style, edit with this recipe; deviate only where the take forces it, and say where.

## 1. Shape
| Beat | Stage | Captions | Audio |
|---|---|---|---|
| **Hook** (first ~3 s) | Motivated full/split/cover composition; topic on frame 0, protected face/proof | Independent complementary `openingHook` + faithful `simple` speech; explicit verbatim keeps legacy `hook` | voice intelligible, restrained music if useful |
| **Visual payoff** (right after the hook) | `split` with the most striking b-roll (keyed character, reveal) | `simple`; the punchline `editorial` | whoosh in; **music drop on the reveal**, impact SFX |
| **Each item: problem** | `full`, punch-in alternating 1.15 / 1.25 | `simple` | — |
| **Each item: answer** ("use esse aqui" — "use this one", pointing up) | `split`: page / product / clip on top, GitHub badge `owner / name` | `simple`; the claim with a number or a contrast → `editorial` | a whoosh on the first change of each item, see the SFX rule below |
| **CTA** | `full`, close-up zoom 1.32 | `cta` editorial, keyword hero in the accent colour | music out under the last words |

**Full-screen b-roll** (the speaker leaves the frame): for a montage that lists what the clip shows (one scene per spoken item, cut on the word), or a clip that is the joke ("esse cavalo aqui…"). Lay it over the stage as a `Sequence` that zooms in from 1.12 over 7 frames and leaves on a hard cut; give the caption anchor room (`minTopAt` ≈ 560) inside that window. A small or 16:9 clip is shown framed on its own blurred copy, never stretched to 9:16. First used on the "calendário 2030" reel (2026-11-02).

Rhythm: no shot holds more than ~6 s without a mode change, punch-in or panel swap [H, matches the reference reel]. Mode changes land on cut points to hide the jump; cuts inside a mode get a hard punch (1.00 → 1.07 in split, 1.15 ↔ 1.25 in full).

## 2. Fixed values (from the approved reel)
- **Geometry** (`StageGeometry`): `seamY 1000`, `fadePx 230`, `headGap 18`, `transitionMs 450`, `chinGap 26`, `splitCaptionTop 650`; face measured per take (layouts.md §3).
- **Captions**: one baseline at y 1000 for every card (`CaptionTrack anchor`); `serifFont: "chamberi"`; hook palette `orange`; CTA accent `#E8825F`; about 5 editorial lines per minute, never two in a row (the reference reel's density) [H].
- **Top panel**: badge at y 446, subject centred ≈ y 650; keyed subjects on the speaker's own room blurred (`scale 1.35, blur 30px, brightness .62`); page b-roll with spotlight + underline on the line being spoken.
- **Transitions**: cubic in-out ease over 450 ms, panel slides from the top edge; inside a continuous split a new panel enters with `rise`, or `cut` when it brings its own flash.
- **Audio**: voice chain on (`level: true`); trap / hip-hop instrumental slowed, a constant bed: `duck: false`, `bedLuUnderVoice` 14–16 (audio.md; ducking retired 2026-11-04), `fadeInS 0.3`, `fadeOutS 0.8`, `offsetS = dropInTrack − revealTime`; whoosh −14 dB on hard mode changes, soft whoosh −16/−17 dB on panel swaps, impact −10 dB on the reveal; b-roll clip audio −16 to −20 dB; final −14 LUFS, TP −1.5.
- **Delivery** — one cleared final mix in the user’s language, 1080×1920 H.264 yuv420p.

## 3. Build it
1. Copy `examples/five-repos/five-repos.tsx` to `src/clideo/projects/<reel-id>.tsx`; replace `GEO.face` with the new take's measurement, then `SEGMENTS`, the panels and the asset folder.
2. Copy `examples/five-repos/spec.json` and `audio-plan.json` as starting points; remap word indices and timings to the new cut (never reuse the old numbers blindly).
3. Run the normal workflow (workflow.md): plan → check → QA render with `showSafeZones` → full render → mix → finalize → re-transcribe and diff → contact sheet.

## 4. What made it work (keep these)
- With the legacy full-screen hook card, split starts after that card leaves. A complementary `openingHook` can share a deliberately reserved region with simple captions and proof; do not blindly overlap a new panel with the headline.
- The b-roll's key moment is timed to a spoken word (`startFrom = e − (w − p)`, broll.md), and the music drop shares that frame.
- Real proof on every answer: the actual repo page or the tool's own output, with the badge naming it.
- Captions never move and never cover the face, so the eye stays on one spot while panels change above.

## 5. Variant — with animation (approved 2026-11-02)
"Edição viral tela dividida com animação": the same shape, but a panel whose line is a metaphor or a count gets a drawn sketchbook animation taped over the blurred room instead of a stock clip (`PaperCard`, animated-broll.md). The draw-on lands on the setup word and the colour/payoff on the punch word (the cape flares on "poderes"); repos and products keep their real page captures and badges. Example: `examples/animated-broll/superpoderes/`.

**On tech / AI topics "com animação" means Spot Ink v2** (`spot-ink.md`, approved 2026-11-03 on "O GPT fez uma cirurgia em outra IA", `examples/spot-ink/gpt-cirurgia-ia/`): every panel is a full-width paper sheet (canvas 1080 × 1000, ink edge at y ≈ 900) with an isometric ink scene whose camera never stops; real pages ride the same sheet under the `Screen3D` camera. What changes from the base recipe, from the author's reviews (2026-11-03/04):
- **Split from the first frame, the speaker always in the lower half** (hair under the sheet ≈ 855–900, eyes ≈ 1215, chin ≈ 1495): the face stays inside the safe zone and never competes with the captions; the hook is an animated panel too ("the hook needs a cool animation").
- **Motion never rests**: ease-and-whizz cameras that orbit, push and whip; something changes every ~0.5–0.8 s; every word cue lands a visible event; states morph into each other ("too static and monotonous" was v1's rejection).
- **Cut the gaps, never speed up**: pauses inside blocks compressed to ~0.09 s of measured quiet (`cut_v2.py` in the example).
- **Title cards**: `ScalpelTitle` for a "weights / parameters / neurons" line (replaces `BrushTitle` on tech lines), `ImpactTitle` for a reaction ("é insano isso").

## 6. Retention rules (approved and posted, "calendário 2030", 2026-11-02)
The author's notes on the first cut of that reel, now part of the preset ("esse sim é uma edit viral"):
- **Show what the hook promises, alone when the demonstration needs it.** This is the approved example’s treatment, not a required silent gap for every opening. When the hook points at something ("olha a diferença entre essas duas animações aqui"), cut to it full screen for ~3 s with no speaker (insert a silent gap in the cut; music enters there), then bring the speaker back.
- **Something on screen always explains the line.** After the hook the speaker is never alone: split panels, drawn sketch panels (one per idea: code → robot, a results chart, a trophy that gathers dust, a calendar flipping back), logos, full-screen b-roll. Full-frame speaker is for the hook, the one-line problem that opens an item, a short reaction and the call to action; keep each to a sentence.
- **Panels open with their content.** Never slide a panel in and wait for the word: open it when the content is there, or give it something from the first frame (column headers and empty slots that the logos then fill).
- **One title card per reel.** The phrase that should feel like a title ("estado da arte") gets `BrushTitle`: the frame blurs, dry-brush strokes paint in, the words land in the serif italic; captions hide meanwhile.
- **Sides follow the speaker's pointing** (he points left at the horse → horse left, robot right), and badges carry the full name he says ("Claude Fable 5.5").
- **No dead air**: trim breaths at block heads, shorten pauses inside phrases to ~0.1 s, drop a first word glued to a breath; cover moments where the speaker looks down with b-roll or a drawn panel.
- **Motion**: every entrance eased (`bezier(0.16, 1, 0.3, 1)`); full-screen windows enter with scale 1.12 → 1 + blur; cuts inside a montage settle with a small zoom; soft film grain and vignette under the captions.
- **Audio**: declip camera audio that clips, match phrase loudness, breath gate (audio.md).
- **Captions stay CRIAs** (the author, 2026-11-04): the running track is always his CRIAs track (enough contrast over whatever is behind the seam); a cartoon/punch caption (`PunchCaptions`) only on a few attention-grabbing words; **a caption never covers the best animation** (a 3-line hook card hid the money shot of the "cirurgia" hook) — shorten or hide it there.
- **SFX: very few, frame-exact** (the author hated 87 effects in one reel: too many, repeated, mistimed): one per big visual event at most, on its exact frame (a swipe, a title slam, a dive); never generated in bulk from scene event lists.
- **Music: an audible constant bed that fits the topic**; one fixed level, never ducked (audio.md).
- **Film references show the wide scene with the characters** (Tony Stark with both AIs), not a close-up of an effect.
Composition, spec and audio plan: `examples/calendario-2030/`.
