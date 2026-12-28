# Spot Ink — sketch + anime + isometric 3D in ink, for tech and AI reels

The author asks for it as "edição viral com animação" (viral edit with animation) on a tech/AI topic, or by name
("Spot Ink", "estilo da cirurgia"). Status: **approved** by Matheus on the reel "O GPT fez uma cirurgia em outra IA"
(2026-11-03, v2: "AMEI", "achei perfeito" — "loved it", "it's perfect" — for the animation style). Example, cut, scenes,
captions and his notes: [`examples/spot-ink/gpt-cirurgia-ia/`](../examples/spot-ink/gpt-cirurgia-ia/README.md).
Library reference (every function and option): [`spot-ink-api.md`](spot-ink-api.md).

Tags: [U] the user's review of the example (2026-11-03/04) · [M] measured on the example · [H] heuristic.

![Spot Ink v2 rig sheet: both robots, hands, tools in the grip, the iso set, the energy entities, morphs, eyes](../../../docs/images/spot-ink-rig-sheet.jpg)

## 1. When
- **Default for "com animação" on tech / AI topics** inside the viral split-screen preset (`viral-split.md` §5): every
  idea that a picture explains gets a Spot Ink panel. Non-tech metaphors keep the sketchbook panels
  (`animated-broll.md`); character films keep Golden Hour Anime.
- Real things stay real: the paper or article is a page capture (`Screen3D` on the sheet), a film reference is the
  film's wide shot. Drawn panels and real panels alternate freely; all of them sit on the same paper sheet.
- Brand marks only to **name the subject of the news**: `openaiMark` and `qwenMark` fill the official marks' outlines
  (trademarks of their owners, `sources.md`) on the robot that stands for that model, unaltered and **never mirrored**.
  Another brand gets its mark only when the story is about it; otherwise draw an original emblem.

## 2. Look rules
- **Paper and ink.** White paper (`SPOT.paper` #FBFAF6) with a faint tooth; black ink (#121212) with a hand wobble that
  **boils on twos** (line seeds change every second frame, `boil()`); thick tapered outer contours, thin inner detail.
- **Manga shading.** Hatching on the side away from the light (`hatch`), focus / speed lines on impacts
  (`focusLines`), cast shadows hatched on the ground. No gradients on paper except glow.
- **Two spot colours, one per subject**, painted *under* the line and slightly **off register** (`spot()`); everything
  that is not the subject of the line stays black and white. The example: GPT-6 Astra blue `#1F5BFF` and Qwen purple
  `#6B47F5` (light tints `#A8C2FF`, `#CDBFFF`). A third "hot" red `#FF3B5C` is reserved for alerts, rarely.
- **Dark paper "inside the machine"** (`paperDark`, scene `DARK = true`) for energy close-ups: deep navy, chalk lines,
  additive light. Enter it through a morph (an iris from the head hatch), never a hard cut.
- **Robots** are derived from the Keymatic robot (square head with a screen face, antenna, ribbed neck, corrugated
  sleeves), one per brand, each with its brand's traits on the **head and chest**: Astra (blue, the OpenAI knot on the
  forehead and chest), Qwen (purple, a hatch lid on the head, its hexagon-and-star mark). Brand marks are **never
  mirrored** — `flip: true` turns the body, the marks stay readable.
- **Energy entities** (the AIs as light): a volumetric **filament cloud** with a neural net inside (the patient,
  `energyCloud`), a rotating **filament orb** (the editor, `energyOrb`), lightning **tendrils** between them
  (`tendril`), bursts and glow. An homage to the lab holograms of *Avengers: Age of Ultron*, re-drawn in the two spot
  colours (reference only) [U: "energy clouds with detail, sketch but more realistic"].
- **Isometric 3D**: sets, props, charts and data are real orthographic 3D (`spotink3d.ts`): white faces that hide
  what is behind, hatched shadow sides, the spot colour on the face that matters, under a camera that orbits [U:
  "expected 3D isometric"].
- Labels are ink pills (`label`), stamps are tilted slabs with an off-register colour (`stamp`); display type in
  Akira (impact) and Big Shoulders (condensed), set up by `clideo setup` (`lib/displayFonts.ts`).

![isometric set under the orbit camera](../../../docs/images/spot-ink-iso.jpg)

## 3. Rig rules (the robots)
- **Continuous limbs**: one corrugated sleeve from shoulder to wrist and hip to ankle, never segments with gaps.
- **Real hands**: palm, three fingers and a thumb; poses `open`, `grip`, `point`, `fist`. Check them zoomed on the rig
  sheet after any change.
- **Tools held in the grip**: drawn palm → tool → fingers → thumb, so the fingers wrap it (`hold: "scalpel" | "probe"
  | "wrench"`, `toolAngF` for the angle). A tool never floats beside the hand.
- Pose is data (`RobotPose`): arm angles, `lean` for anticipation / follow-through, `squash` on landings, `headTilt`,
  `antenna` driven by `kick()`, `eyes` (`open`, `focus`, `wide`, `blink`, `happy`, `spiral`, `closed`), `paint` 0 → 1
  to colour a robot in on its name. `robotRig()` returns the joint positions (aim tools, attach effects to hands).
- Render the rig sheet before animating a new piece (`examples/spot-ink/spotink-sheet.tsx`, frame 12).

## 4. Motion rules (ease and whizz)
[U] v1 was rejected as "too static and monotonous"; v2 was approved with these rules:
- **The camera is always moving**: it orbits, pushes in, whip-pans (`whizz`, with smear) and dives into things; it
  never sits still for a whole beat. 2D rig: `cam()` + `withCam()`; 3D: animate `Cam3.yaw/pitch/zoom`.
- **Something changes every ~0.5–0.8 s** [H, the approved panels], and **every word cue lands a visible event** on
  its frame (a stamp slams, a bar springs, paint floods, a tendril fires).
- **Morph between states** instead of cutting: the "6" collapses into the label, the halo becomes ∞, the ∞ snaps open
  into an arrow, the head hatch becomes an iris, the nebula collapses into a grid of weight cubes (`morphPoly`,
  `morphChain`, cloud `order` 0 → 1).
- **Staggered reveals** (`stagger`, 40–80 ms, capped ~0.7 s per group), **anticipation** before a hit (60–120 ms
  wind-up), **follow-through** after it (springs that overshoot and settle, `kick` on antennas and tools).
- Curves: enter = expo/quint out 300–500 ms, exit = in 200–300 ms, move = in-out 300–400 ms, camera throws = whizz
  800–1200 ms (the animation-principles numbers in `spotinkMotion.ts` [H]).
- **Panels open with content**: frame one already shows the set mid-move (the hook starts inside the operating room
  with the camera orbiting) [U, same as `viral-split.md` §6].
- Deterministic: everything is a pure function of `t` (seeded noise, no `Math.random()`, no clock), so any frame
  renders alone — frames are painted in parallel and out of order.

## 5. Geometry in the split panel
- Canvas **1080 × 1000** at the reel's fps, mounted at the top of the frame. The paper **sheet's bottom edge** is a
  wavy ink line at **y ≈ 900**; the speaker shows below it. Keep what matters in **x 60–1020, y 430–820**: above 420
  is the Reels top dead zone, 820–900 is where captions reach [M].
- **The speaker is always in the lower half** from the first frame (split everywhere, never full-frame after the hook
  card): hair tucked under the sheet (y ≈ 855–900), eyes ≈ 1215, chin ≈ 1495, inside the safe zone and never under a
  caption [U: "frame my face inside the safe zone without competing with the captions"]. The example's
  `StageGeometry`: `seamY 1060`, `fadePx 40`, `headGap −205`, `chinGap 10`, `captionRoom 80` at zoom 1 [M].
- Captions on one baseline at **y 1050**, on the band between the sheet edge and the eyes [M].
- Panel entrance: zoom-through 1.18 → 1 with blur 14 → 0 over 0.26 s (expo out) and a 2-frame white flash (`Enter`
  in the example composition).

## 6. The scene contract
One file per panel: `src/clideo/projects/<reel-id>/scenes/<name>.ts` exporting
```ts
export const DURATION: number;            // s, the panel's segment in the cut
export const CUES: Record<string, number>; // word starts, s from the panel start (word.start − fromMs / 1000)
export const DARK?: boolean;              // true = paints its own dark ground
export function paint(ctx: Ctx, c: Clock, w: number, h: number): void; // c.t = s from the panel start
```
The composition wraps it (`inkPanel()` in the example): paper (unless `DARK`), clip to the sheet, `paint`, the
sheet's ink edge, the entrance. Start a scene from `templates/spot-ink/scene.ts` (the contract with a moving camera,
an iso set, a robot with anticipation and a stamp).

## 7. Dev harness and checks
`templates/spot-ink/scene-dev.tsx` renders one scene alone at 1080 × 1000 with the guides (red: top dead zone, yellow:
caption reach, black: below the sheet). Copy it to `$CLIDEO_ENGINE/src/spotink-dev/<scene>.tsx` (outside
`src/clideo/`, so `clideo setup` keeps it), point its import at the scene, and from the engine root:
```bash
echo '{}' > dev.json
clideo render dev dev.json review/<scene>-f45.png --frame 45 --entry src/spotink-dev/<scene>.tsx
clideo render dev dev.json review/<scene>.mp4 --frames 0-102 --entry src/spotink-dev/<scene>.tsx
bash <skill-dir>/scripts/contact-sheet.sh review/<scene>.mp4 review/<scene>-sheet.png 18
```
Check every cue frame (`still` at `round(cue × fps)`), the contact sheet for rhythm (a change every ~0.5–0.8 s), and
that nothing important leaves the safe band. Rig sheet: copy `examples/spot-ink/spotink-sheet.tsx` into
`src/clideo/projects/`, register `spotink-sheet` in `projects/index.ts`, `clideo render spotink-sheet
<plan with durationInSeconds> out.png --frame 12`.

**Performance** [M, M5]: ~16–25 ms per frame for a full scene (energy clouds and 2 700-cube grids included); static
seeds and glow sprites are cached per worker. Over budget → cache static geometry per seed (`cached()` in
`lib/anime/surface`), cut filament counts (`density`, `rings`) before cutting motion.

![a scene's contact sheet with the dev guides: the hook](../../../docs/images/spot-ink-scene-hook.jpg)

## 8. Making a reel (with parallel scene agents)
1. **Cut first** (`cutting.md`), then re-transcribe: every scene's cue table comes from `words_cut.json` of the final
   cut. Compress pauses, never speed the voice up [U: "cut the gaps between words, don't speed me up"]; the example's
   `artifacts/cut_v2.py` keeps ~0.09 s of measured quiet at each join.
2. **Edit plan**: per panel the spoken line, the cue table, the beats (word → visible event), the set, which robot
   and colour carries the subject, light or dark paper. The hook gets its own animated panel [U: "the hook needs a
   cool animation"].
3. **Brief one agent per scene** (they run in parallel): give each its own file only (`scenes/<name>.ts`), the line,
   `DURATION`, the cue table, the beats, the look/rig/motion rules (this file), the API (`spot-ink-api.md`), the
   template and the dev harness, the safe band, and a time budget (~20 ms/frame). Ask for: the scene file, stills on
   each cue, a contact sheet, ms/frame, and a list of **visual events with times** (the editor picks the very few SFX
   from it — never auto-generate SFX from those lists). Agents never edit the shared libraries; a needed helper is
   written locally in the scene file, or requested from the editor.
4. **Compose**: `examples/spot-ink/gpt-cirurgia-ia/gpt-cirurgia-ia.tsx` — stage segments (all `split`), `inkPanel()`
   for drawn scenes, `pagePanel()` for a real article under the `Screen3D` camera with ink stamps over it, film
   panels, the two title cards, the captions, a light film grain and vignette.
5. QA render with `showSafeZones`, then `--muted`, mix (§10), finalize, contact sheet.

## 9. Title cards (one of each at most per reel)
- **`ScalpelTitle`** — for a line about how a model works inside ("os pesos", "parâmetros", "neurônios"; the
  successor of `BrushTitle` on tech lines): the frame blurs, a field of weights (small numbers) scrolls, on the
  keyword they fly in and assemble the word, a scalpel of light cuts across it and a few numbers flip to the accent
  colour (the edit), the subline lands in the serif italic. Props: `word`, `wordAtS`, `sub`, `subAtS`, `cutAtS`,
  `durationS`, `accent`, `size` (300), `centerY` (720), `serifFont`, `seed`.
- **`ImpactTitle`** — for a reaction ("É insano isso" — "this is insane") [U: "a title when I say it's insane"]: the
  manga title drop — an ink impact frame, a blue tritone with screentone, focus lines, a shockwave ring that morphs
  into a jagged burst, letters slamming one per frame with an RGB split, an inverted second impact on the last word
  with a glass chip, then a whip-out. Props: `pre`/`preAtS`, `word`/`wordAtS`, `post`/`postAtS`, `durationS`,
  `accent`, `centerY`, `focusY` (the face centre the punch-in zooms on), `seed`. It treats the frame below through
  backdrop filters, so the speaker stays.
- Mount each over the full frame in a `Sequence` spanning the phrase and **hide the running captions** meanwhile.

## 10. Captions and sound (v3 rules)
- **Captions** [U, v2 → v3]: the CRIAs caption track stays the default running track (`captions.md`), with better
  contrast over the sheet edge. The cartoon/punch look (`PunchCaptions`: Big Shoulders Black, Akira highlights in the
  accent colour, word-by-word pops) only on **a few attention-grabbing words** (the example: 4 cards in 40 s).
  **Never cover the best animation**: v2's 3-line hook card hid the energy merge — keep cards short, or hide them over
  a panel's money shot.
- **SFX** [U: he hated v2's]: very few, each on the **exact frame of a big visual event** (the scalpel swipe, a title
  slam, a dive into the machine); never one per scene event, never repeated, never generated in bulk from the scene
  agents' event lists.
- **Music** [U]: an audible, **constant bed** that fits the topic; no pumping duck that goes up and down — duck once,
  gently, and keep it there (`create-music.md`, the constant-bed mix).
- **Film b-roll** [U]: show the **wide scene with the characters** (in the example: Tony Stark with both AIs in the
  lab), not a close-up of the hologram alone.

## 11. Matheus's notes on the example, in order
| Version | What he said | What changed |
|---|---|---|
| v1 → v2 | animations too static and monotonous; wanted clean, smooth ease-and-whizz, dynamic, changing all the time, morphing | kit v2: `spotinkMotion.ts`, camera always moving, morphs, cue events |
| v1 → v2 | expected 3D isometric | `spotink3d.ts`: orthographic solids under an orbit camera |
| v1 → v2 | the energy entities must be energy clouds with detail, sketch but more realistic | `spotinkEnergy.ts`: filament cloud + net, filament orb, tendrils |
| v1 → v2 | cut the gaps between words (don't speed me up) | `cut_v2.py`: 43.3 → 40.3 s, never sped up |
| v1 → v2 | frame my face inside the safe zone without competing with the captions | speaker always in the lower half, hair under the sheet |
| v1 → v2 | the hook needs a cool animation; a title when I say it's insane | animated hook panel; `ImpactTitle` |
| v2 | "AMEI", "achei perfeito" (the animation style) | approved — this reference |
| v2 → v3 | captions: back to my CRIAs track with better contrast, cartoon captions only on a few words; a caption covered the hook's energy merge | §10 |
| v2 → v3 | SFX: too many, repeated, out of sync | §10: very few, frame-exact |
| v2 → v3 | music must be audible and fit; no up-and-down ducking | §10: constant bed |
| v2 → v3 | the film clip: the wide scene with Tony and both AIs, not a hologram close-up | §10 |
