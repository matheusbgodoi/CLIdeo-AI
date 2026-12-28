# Golden Hour Anime — a hand-painted anime film look

A hand-painted, golden-hour anime look painted per frame on a Canvas 2D inside the render workspace: a low sun, skies in
long painted cloud bands, multiplane depth with aerial haze, foliage built from hundreds of leaf dabs, cel-shaded
characters with a warm wobbling ink line, bloom and film grain. "More realistic, but clearly animation." For short
character films, brand stories and openers; the characters can be anyone's (the example's are Keymatic's robot and
creator). Approved by the user on 2026-11-03 ("amei o anime").

Reference: the look was studied from the short film "The Moss Keeper" (ChetasLua/moss-keeper; published as an MP4
only, no code, no licence) — look only: no code, frames or assets were copied. Everything in `lib/anime/` is CLIdeo's.

```
engine/remotion/clideo/lib/anime/          the painter library (generic: knows nothing about any brand)
examples/golden-hour-anime/keymatic-anime.tsx               the film: timeline (shots + times) and the <canvas>
examples/golden-hour-anime/keymatic-anime/cast/             characters and story props (Keymatic robot, the creator)
examples/golden-hour-anime/keymatic-anime/shots/            sets (sky, town, glasshouse, interior) and one painter per shot
examples/golden-hour-anime/keymatic-scheduled.tsx           the second film (30 s, scheduled posts): timeline with dissolves
examples/golden-hour-anime/keymatic-scheduled/shots/        its seven shots and the clothesline of post cards (reuses the cast and sets)
examples/golden-hour-anime/keymatic-rig-sheet.tsx           the rig sheet: wave, phone in hand, sitting, swing, right × left hand matrix
```

## Making a film
1. Story first (cause → reaction per shot, no text on screen, reactions as drawn marks), a storyboard with times.
2. Copy the example into the engine workspace (`src/clideo/projects/`), register it in `projects/index.ts`, render the
   rig sheet and check the hands, then replace the cast and the shots. Reuse `cast/gestures.ts` for cup lifts and lateral fist bumps. Apply character fixes to the repository as described below; generic painter improvements belong in the repository library.
3. Determinism: seeded randomness only (`Rand`, `hashString`), never `Math.random`; static paintings through
   `cached()` — parallel workers must paint identical frames.
4. Check stills and contact sheets against the look rules below, faces at full resolution, before the full render:
   `clideo render <id> plan.json out.mp4 --muted` with `{"blocks": [], "durationInSeconds": 20, "fps": 24}`.
5. Sound: one effect per event, taken from the shot timings; generated foley when the library lacks it (`sfx.md`);
   an ambience bed; a low constant music bed if wanted; `clideo mix` → mux → `clideo finalize` → `clideo retention`.

## Look rules

**Light.** Always a low sun on one side (here: screen right). Sky gradient soft teal-blue on top → cream → peach at
the horizon, a broad sun bloom painted into the sky, god rays fanning from the sun, warm haze over anything near the
sun. The room is in warm shade under bright glass; beams cross it diagonally with dust motes.

**Clouds.** Long horizontal bands, never cotton balls: a row of rounded puffs on top, a flat underside with a few
shallow lobes, tapered ends. Tops lilac/mauve (in shade — the sun is below them), cream-lit bellies, a warm pink
transition, ragged dry-brush edges. Bands get smaller, warmer and hazier towards the horizon and drift slowly,
nearer bands faster.

**Depth.** Multiplane. Far planes pale, bluish and low-contrast (aerial perspective), mist bands between planes,
mid planes richer, a dark foreground frame (foliage, trunks, leaves) that is often out of focus. Close-ups blur the
background plates (bokeh) instead of upscaling them.

**Foliage** is the signature texture: clumps made of hundreds of leaf dabs in five greens (deep base → shade → mid →
light → sun-gold), each dab with a lighter bristle streak, painted dark to light so the highlights sit on top; tiny
white/lilac flowers on the sunny side; hanging strands and ivy.

**Characters and objects.** Flat cel fills with two or three hard-edged tones, a warm rim on the sun side, a warm
dark-brown ink line (never black) that is heavier on the side away from the light and wobbles slightly. Simple anime
faces: big eyes with two highlights, a thick upper lash line, small nose and mouth. Effects are flat anime shapes —
four-point star glints, twinkles, sweat drops, puffs, hearts — and the bloom pass gives them their halo.

**Finish.** Bloom on highlights, a touch of extra saturation/contrast, warm teal–orange split tone (soft-light),
lifted warm blacks, light vignette, a static paper tooth and film grain stepped at 12 fps.

**Timing.** Camera moves on ones with eased starts and stops (pans, tilts, push-ins, pull-backs). Character acting
on twos (`onFrames(t, fps, 2)`). Holds are holds.

## Character rig rules (rig v2, from the user's review of "agendados", 2026-11-03)
The user approved the second film but listed what looked like a puppet; every new film starts from rig v2 (the
example cast) and is checked against these rules on the rig sheet BEFORE animating (`keymatic-rig-sheet.tsx`, frame
N = panel N: wave, phone in hand, sitting; render stills of it and look at the hands at full resolution).

- **Limbs are continuous.** Shoulder → elbow → wrist → hand is ONE silhouette with ONE outline: stroke the ink of
  every part first, then fill the union on top (`unionCel` in `cast/creator.ts`). Never draw upper arm, forearm and
  hand as separate outlined capsules — the seams read as a jointed doll. Sleeves grow out of the tee: the cap over the
  shoulder is filled, not inked (ink only the sides and hem).
- **Shade unions with a nonzero clip,** never with `cel()` on overlapping parts: its even-odd crescents leave stripes
  inside fingers and a ring at the wrist.
- **Hands are hands:** palm, four fingers of different lengths (middle longest, pinky shortest) with ROUND tips, a
  two-segment thumb on the side towards the body, soft creases between fingers; poses `rest` (arm hanging, loosely
  curled), `open`, `wave` (spread, palm to camera), `grip`. Hand length ≈ half the forearm. Never blobs or ellipses.
- **Props live in the hand, not on a layer.** A held phone/card is drawn after the palm and before the thumb and
  fingers that wrap its edges (`holdL/holdR` + `grip` width). The wrist turns the hand to the object (`holdAngle`,
  default upright): the thumb lies along one edge, three fingers (phalanges, nails) curl round the other, the screen
  stays clear and the forearm never crosses it. A fist on a rope or handle is aligned with it (`holdAngle` along the
  rope) and the fingers wrap all the way round. The user approved these grips on 2026-11-03.
- **Proportions stay as approved** (the first film's cute ~4.5-head figure). A "realistic" ~6.5-head redesign (longer
  body and legs, short wide neck, wider shoulders, tucked tee, front-view walk cycle) was tried on 2026-11-03 and
  REJECTED as "animalesco" / not a woman's body — do not change her body proportions, torso, legs or neck unless the
  user asks for that specifically, and then show a rig sheet first.
- **Hand map — check it in EVERY shot, whatever the context** (user review, 2026-11-03: "o dedão tá do lado
  errado", "o dedão sempre envolve a coisa"). Her right hand is the screen-LEFT arm. The thumb side follows anatomy,
  never where the hand is (`thumbSide` in `cast/creator.ts`): palm to the camera + fingers up → the thumb points to
  her midline (right hand: screen-right); palm to the camera + fingers down → away from it; the left hand mirrors;
  the back of the hand to the camera flips it. Palm to camera: wave, open, a phone shown to us. Back of the hand:
  hanging at rest, a fist on a rope, a pinch, a hand palm-down on a surface (`flat`: squaring a stack, resting on a
  table — the thumb towards her body), a phone seen from its back held to type (`cradle`: the fingers across its
  back, the thumb hidden on the screen side; draw the phone first).
- **The thumb always wraps what the hand holds:** a phone → the thumb lies ON the near edge (over the screen a little),
  three fingers curl round the far edge; a rope → the four fingers cross the rope with the tips past it, the thumb
  closes OVER the index, and the rope passes THROUGH the fist (visible above and below); a card or a stack →
  `pinch`: the thumb on the front face at the edge, the fingers behind. A fist floating on the face of an object, a
  thumb sticking out beside it, or an object beside the hand are anomalies.
- **QA:** render the rig sheet's hand matrix (frame 4: right × left hand, wave / phone / rope / rest) after any rig
  change, and zoom on every hand that holds something in the film's stills before delivering.

## Reusable actions and correction persistence

Operator requirement, 2026-11-04: every correction to character animation, arm/hand positioning or grips must update
the repository so later films inherit it. A patch only inside `reels/<film>/source/` is incomplete.

1. Reproduce the rejected pose and inspect the full approach → contact → release, including the shoulder and elbow.
   Test the observable defect at the action's call site. Bone length and hand contact alone do not establish natural
   articulation: the rejected low greeting passed both while its elbow folded inward across the shoulder.
2. Put the reusable fix in `examples/golden-hour-anime/keymatic-anime/cast/` (or `lib/anime/` for generic geometry).
   Keep existing proportions and previously accepted poses. Use the shared action in the current film instead of
   keeping a second implementation in the film.
3. Run `node --test tests/anime-rig.test.mjs` and the repository checks. Render the hand matrix and the affected
   gesture panel; inspect complete motion from the actual film, at its camera angle and character scale. Geometric
   checks supplement visual review; they do not replace it.
4. Record the cause, regression and reuse instructions here and in the changelog. Commit the owned changes on the
   working branch, following the user's repository workflow. Compare installed files with the known base before
   updating only the owned cast/reference files; preserve other agents' changes and approved media.
5. Deliver a revised video and identify the repository change. User approval of the revised video is separate from
   publishing a package or promoting a repository branch.

Current shared actions (`cast/gestures.ts`):

- `holdCoffee(pose, lift, time, sip = 0)` updates and returns the pose. `lift`/`sip` are 0–1. Uses her left arm
  (screen right) on the handle side, depth-foreshortened joints, `hand: "cup"`, fingers around the handle and thumb
  over the index. The cup rim meets the mouth at full lift. This is the accepted coffee correction, backported
  from its film; it leaves phone, rope and wave grips unchanged.
- `herFistBumpArm(pose, side, contact, amount)` returns an arm for a low lateral greeting. `side = -1` is screen
  left; `1` is screen right. `contact` is the desired fist centre in world space: reserve the other character's
  knuckle radius instead of overlapping the fist centres. `amount` is 0–1. Its authored projected elbow remains
  outside and below the shoulder; unreachable or opposite-side targets raise an error instead of stretching the
  arm. Adjust character placement for a different reach. This is not the generic IK solver for ropes or crossed arms.
- Projected joints use body units and remain within the existing rig lengths (upper arm 82, forearm 74; these are
  model dimensions). `roundedElbow` joins rounded sections into a continuous silhouette for this action. A smooth
  easing curve and a frame-by-frame displacement check keep the approach and return from snapping.

Rig panels: 0–4 retain the accepted wave/phone/seated/rope/hand studies; 5 shows the lateral greeting on both sides
at rest, approach and contact; 6 shows the cup at rest, lift and lips. Review these before making a new film.
- **Sitting, front view:** lap first, then knees and shins IN FRONT of it (the knees are the nearest point). A seat
  (bench, swing plank, parapet) goes behind the lap, never across the knees.
- **Wave:** upper arm out to the side about shoulder height, forearm up from the elbow, palm to camera, the wave rocks
  the FOREARM around the elbow (`waveArm`). The robot's head is wider than its reach: its forearm goes up AND out
  (~45°) so the mitten stays outside the head (`botWaveArm`); straight up hides it and reads as scratching its head.
- **Holding ropes (swing):** fists on the ropes just under the hat brim, the ropes OUTSIDE the brim (or they cut
  through the hat), elbows bent out — hands at the hips read as hands on hips, hands at shoulder height fold the arms
  into sticks. `herReach(..., { elbow: "down" })` for hands resting on the lap.
- **IK sanity:** a reach target closer than ~⅓ of the arm length to the shoulder folds the arm sideways; move the
  target or the pose instead of accepting it.

## Techniques (where they live)

| Need | Function | Notes |
|---|---|---|
| Deterministic randomness | `lib/anime/random.ts` `Rand`, `noise1/noise2/fbm`, `hashString` | Seeds are strings naming the element; never `Math.random` (parallel workers must paint identical frames). |
| Paint once, reuse | `lib/anime/surface.ts` `cached(key, w, h, paint)`, `blurred()` | Module-level cache per worker; the key must name every parameter of the painting. |
| Sky | `lib/anime/sky.ts` `sky()` | Gradient stops, sun bloom, faint long horizontal strokes, paper tooth. |
| Cloud bands | `cloudBand()`, `cloudDeck()`, `drawDeck()` | Puff-row top edge (semicircles scaled by an envelope), cap strokes hugging the top edge, mid/belly/lit strokes, ragged edge dabs. |
| Foliage | `lib/anime/foliage.ts` `clump()`, `shapes.bush/crown/canopy`, `hazed()`, `grassFringe()`, `hangingStrand()` | A clump is a union of spheres; each dab reads the sphere normal and the sun direction to pick its tone. |
| Brush marks | `lib/anime/brush.ts` `leafDab`, `flatStroke`, `blade`, `flower`, `mottle`, `streaks`, `tooth`, `ivy` | Small paths, crisp at any scale. |
| Town | `lib/anime/town.ts` `townRow()`, `townLayout()` | Pure layout → windows can be targeted by shots without repainting. Lit faces right, lilac side faces, tile rows, gardens band, haze per row. |
| Cel shading | `lib/anime/cel.ts` `cel()` | Shadow = shape minus the shape nudged towards the light; core shadow the same with a smaller nudge; rim = shape minus the shape nudged away. |
| Ink | `ink()`, `stroke()` | Variable-width ribbon along a polygon: noise wobble at a fixed screen frequency (`px`), heavier on the side facing away from the light, tapered open strokes. |
| Shapes | `lib/anime/geom.ts` | Polygons from primitives, `wobble`, `morph`, `smooth` (Catmull–Rom), `svgPolys` (traces official vectors). |
| Light | `lib/anime/light.ts` `glow`, `godRays`, `mistBand`, `motes`, `beam` | Screen-mode compositing; motes can be masked to a beam. |
| Camera | `lib/anime/camera.ts` `plane(ctx, cam, k, …)`, `toScreen`, `camAt` | k = parallax factor: 0 far, 1 focus plane, > 1 foreground. |
| Effects | `lib/anime/fx.ts` | Star glint, twinkle, sweat drop, buzz marks, puff, heart pop, gloom/surprise lines. |
| Finish | `lib/anime/post.ts` `finish()` | Bloom at 1/6 resolution, punch, split tone, lift, vignette, paper, grain; each pass has a strength. |

## The example cast (Keymatic)

- **Robot** (`examples/golden-hour-anime/keymatic-anime/cast/keybot.ts`): the head is the official vector (`marca/robo-oficial.svg`) parsed with `svgPolys` —
  speech-bubble frame with its tail, lightning crack at the top, triangular notch on the right, antenna ball, side
  discs, pill eyes. It is never mirrored: the rig turns the gaze (`lookX/lookY`), not the head. Extra states: `power`,
  `boot` (scan band), `eyeOpen`, `happy` (^ ^), `ivy` (dormant overgrowth), `sprout`.
- **Creator** (`…/cast/creator.ts`, rig v2 — see the rig rules above): brown skin, dark-brown curls (scalloped silhouette + ringlet springs + a curly
  fringe), gold hoops, cream oversized tee, wide orange trousers, cream sneakers. `herReach()` is two-bone IK for
  hands on props; `layer: "body" | "arms"` lets props sit between her body and her hands.

## Performance

Static paintings are cached per worker on first use; a frame composites cached plates plus live characters, notes,
birds and effects. Measured on this film: 0.4–1.2 s per still (first frame of a shot includes its cache painting) and
the full 480-frame render at 1080×1920 in about 20–30 s with 6 workers on the M-series Mac.
