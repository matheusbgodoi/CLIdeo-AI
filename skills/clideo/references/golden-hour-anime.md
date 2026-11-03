# Golden Hour Anime — a hand-painted anime film look

A hand-painted, golden-hour anime look painted per frame on a Canvas 2D inside the Remotion engine: a low sun, skies in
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
```

## Making a film
1. Story first (cause → reaction per shot, no text on screen, reactions as drawn marks), a storyboard with times.
2. Copy the example into the engine workspace (`src/clideo/projects/`), register it in `projects/index.ts`, replace the
   cast and the shots; keep the library untouched (improve it in the repo when a film needs something generic).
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
- **Creator** (`…/cast/creator.ts`): brown skin, dark-brown curls (scalloped silhouette + ringlet springs + a curly
  fringe), gold hoops, cream oversized tee, wide orange trousers, cream sneakers. `herReach()` is two-bone IK for
  hands on props; `layer: "body" | "arms"` lets props sit between her body and her hands.

## Performance

Static paintings are cached per worker on first use; a frame composites cached plates plus live characters, notes,
birds and effects. Measured on this film: 0.4–1.2 s per still (first frame of a shot includes its cache painting) and
the full 480-frame render at 1080×1920 in about 20–30 s with 6 workers on the M-series Mac.
