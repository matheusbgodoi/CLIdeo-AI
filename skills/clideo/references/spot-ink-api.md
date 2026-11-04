# Spot Ink — library reference

The Spot Ink kit v2 (`engine/remotion/clideo/lib/spotink*.ts`), its components and fonts. Look, rig, motion and
workflow rules: [`spot-ink.md`](spot-ink.md). Every function draws into a canvas 2D context (`Ctx` from
`lib/anime/surface`) in canvas pixels and takes a `Clock` `{ t, frame, fps }` (t = seconds from the panel start).
Everything is deterministic (seeded); lines that boil change their seed every second frame. The option interfaces in
the sources carry a comment per field — read them for defaults.

## Modules
| File | Holds |
|---|---|
| `lib/spotink.ts` | palette `SPOT`, paper, boiling ink line, spot colour, hatching, focus lines, text, labels, stamps, brand marks, the robot v2 and its rig, small props |
| `lib/spotink3d.ts` | orthographic 3D: `Cam3` orbit camera, solids (box, slab, cylinder, prism), faces you draw into, floor grid, cast shadows, painter's order |
| `lib/spotinkEnergy.ts` | the AI entities as light: `energyCloud`, `energyOrb`, `tendril`, `burst`, glows; the dark paper |
| `lib/spotinkMotion.ts` | ease and whizz: curves, springs, keyframe tracks, the 2D camera with whip smear, morphs, squash/stretch, stagger |
| `lib/displayFonts.ts` | `displayFonts()` (call once at module level) → `DISPLAY.impact` (Akira), `impactBold`, `condensed` (Big Shoulders), `caps` (Bebas Neue); files in `public/fonts-local/`, copied by `clideo setup` from `~/Library/Fonts` or `/Library/Fonts`; a missing file fails the render |
| `components/SpotCanvas.tsx` | `<SpotCanvas width? height? paint={(ctx, c, w, h) => …} />` — a canvas repainted every frame, the clock relative to its `Sequence` |
| `components/ScalpelTitle.tsx` | the weights title (`spot-ink.md` §9) |
| `components/ImpactTitle.tsx` | the manga impact title (`spot-ink.md` §9) |
| `components/PunchCaptions.tsx` | cartoon caption cards for a few words: `cards: PunchCard[]` (`{ start, end, hook?, words: [{ text, start, end, hl? }] }`, seconds), `hide` windows, `baselineY`, `accent`, `size`, `hookSize`, `maxWidth` |

## `spotink.ts`
- **Palette** `SPOT`: `paper #FBFAF6`, `ink #121212`, `grey`, `greyDark`, `astra #1F5BFF`, `astraLight`, `qwen #6B47F5`,
  `qwenLight`, `hot #FF3B5C` (alerts only). New subjects add their own spot pair in the scene file.
- **Timing**: `prog(t, a, d)` (expo-out 0..1), `pop(t, a, d = 0.35)` (springy 0 → 1.08 → 1 for stamps and labels),
  `clamp01`, `easeInOut`.
- **Boil**: `boil(c, seed)` (seed per two frames), `wob(c, p, amp, seed)` (a point nudged on twos).
- **Paper**: `paper(ctx, w, h, seed?)` (also clears the dark flag), `setDark(ctx, on)`, `isDark(ctx)`.
- **Ink**: `line(ctx, c, poly, seed, { w, color, closed, taper, alpha, … })`, `partial(poly, k, closed?)` (draw-on),
  `spot(ctx, c, poly, color, seed, { off, alpha, streak })` (colour under the line, off register),
  `hatch(ctx, poly, { angle, gap, w, alpha, color })`, `focusLines(ctx, c, cx, cy, r0, r1, n, seed, alpha?)`.
- **Type**: `text(ctx, s, x, y, { size, color, weight, align, rot, alpha })`, `measure(ctx, s, size, weight?)`,
  `label(ctx, c, s, x, y, { k, size, emblem, accent, rot, seed })` (ink pill, `k` = reveal),
  `stamp(ctx, c, s, x, y, { k, size, color, rot, seed, sub })` (tilted rubber stamp that slams in).
- **Marks**: `openaiMark(ctx, cx, cy, r, color?, rot?)`, `qwenMark(ctx, cx, cy, r, color?, star?)` — the official
  outlines, to name the subject only (`spot-ink.md` §1).
- **Robot**: `robot(ctx, c, pose: RobotPose)`; `robotRig(pose)` → hip, joints, hands, tool tips in canvas px. Pose:
  `x, y` (hip), `s` (1 ≈ 500 px tall; sole = y + 108·s, head centre = y − 246·s), `kind: "astra" | "qwen"`,
  `paint` 0..1, `eyes: Eyes`, `lookX`, `armF`/`armB` ([shoulder, elbow] angles, rad), `legs`, `hold`/`holdB:
  ToolKind`, `handF`/`handB: HandPose`, `wristF`/`wristB`, `toolAngF`/`toolAngB`, `lean`, `squash`, `headTilt`,
  `antenna`, `lid` (Qwen's hatch), `flip`, `headUpright`, `rot`, `shadow`, `glint`, `led`, `light`, `seed`.
  `Eyes`: open, spiral, happy, focus, closed, wide, blink. `HandPose`: open, grip, point, fist. `ToolKind`: scalpel,
  probe, wrench.
- **Older helpers** (v1, still used): `energySphere`, `makeNet`/`drawNet`, `loopMark` (the stuck-in-a-loop arrow),
  `zoomed(ctx, z, cx, cy, fn)`, `table`, `lamp`, `starGlint`, `roundPoly`, `mixHex(a, b, t)`.

## `spotink3d.ts`
- **Camera** `Cam3 { yaw, pitch, zoom, cx, cy, roll }`; `ISO` (the 2:1 dimetric: yaw 45°, pitch asin 0.5, centre
  540, 500); `camWith(base, partial)`, `lerpCam(a, b, k)` (zoom in log space), `deg(d)`. Orbit = animate `yaw`
  (and `pitch`) over `t`. World: x, y on the floor, z up, ≈ px at zoom 1.
- **Projection**: `project(cam, p)` → [x, y, depth], `toScreen`, `depthOf`, `viewVec`; vector helpers `add3`,
  `sub3`, `scale3`, `dot3`, `cross3`, `norm`; light `LIGHT3`.
- **Painter's order**: `const list = drawList(); list.at(cam, centre, () => …); list.add(depth, fn); list.flush()`
  — whole objects back to front.
- **Solids** (white faces hide what is behind, the side away from the light hatched, thick boiling silhouette, thin
  inner edges; all take `SolidOpts` `{ fill, top, spot: { face, color, alpha }, hatch, gap, edge, inner, ink, light,
  alpha, seed }` and return `SolidInfo` with faces for decals): `box3(ctx, c, cam, { x, y, z, w, d, h, r?, label? })`,
  `slab(…, { bevel? })`, `cylinder3(…, { x, y, z, r, h, axis?, n? })`, `prism3(ctx, c, cam, base, ext, opts)`.
- **Faces**: `faceOf(o, u, v, w, h)`, `boxFaces(…)`, `facePt`, `facePoly`, `faceVisible`, `onFace(ctx, cam, face,
  draw)` (draw in the plane: screens, decals, numbers), `isoText(ctx, cam, face, s, u, v, { size, … })`.
- **Ground**: `floorGrid(ctx, cam, { x0, y0, x1, y1, step, z?, r?, color?, alpha? })`, `groundShadow(ctx, cam, x, y,
  rx, ry, { z, alpha, gap, color, light })`, `line3(ctx, c, cam, pts, seed, { w, color, alpha, closed })`.
- **2D in 3D**: `billboard(cam, p)` → `{ x, y, s, depth }` — stand a robot or a label at a world point (`robot({ x,
  y, s: s * k })` inside `list.add(depth, …)`).

## `spotinkEnergy.ts`
- **Dark paper**: `paperDark(ctx, w, h, seed?)` (marks the context dark), `DARK` palette, `chalkLine(ctx, c, poly,
  seed, { w, closed, color, alpha })`. Every helper reads paper vs dark from the context or takes `dark`.
- **Glow**: `glow(ctx, x, y, r, color, alpha?, { dark, sy })`, `glowStroke(ctx, pts | Path2D, color, width, { alpha,
  dark, hot, closed })`, `sparkle(ctx, x, y, r, color, { dark, alpha })`, `glowSprite(color)`, `rgba(hex, a)`.
- **`energyCloud(ctx, c, CloudOpts)`** → `CloudState { nodes, links, cx, cy, rx, ry }`: nebula + flowing filaments +
  a neural net. Options: `cx, cy, rx, ry, color, seed`, `density` (1 ≈ 260 filaments), `k` (reveal from the centre),
  `intensity`, `nodes` (34), `hot` (node indices lit in `hotColor`, `hotK`), `order` (0 chaotic → 1 laminar and
  layered — morph it to show a fix), `speed`, `t`, `dark`, `ink`. `cloudNodes(c, opts)` gives the node positions
  before drawing (aim tendrils at `nodes[i]`).
- **`energyOrb(ctx, c, OrbOpts)`** → `{ cx, cy, r }`: a rotating sphere of filament rings with a white-hot core.
  Options: `cx, cy, r, color, seed`, `k`, `intensity`, `spin` (0.8 rad/s), `tilt`, `rings` (84), `t`, `dark`, `ink`.
- **`tendril(ctx, c, a, b, TendrilOpts)`** → points: lightning arc that re-jags on twos. `color, seed, k` (draw-on
  with a bright head), `amp` (14), `bow`, `width` (2.6), `forks` (2), `intensity`, `dark`.
- **`burst(ctx, c, x, y, BurstOpts)`**: sparks with drag, a flash ring and glints from a time `t0`.

## `spotinkMotion.ts`
- **Curves** (x 0..1 → progress): `linear`, `inCubic`, `outCubic`, `inOutCubic`, `outQuint`, `inOutQuint`, `inExpo`,
  `outExpo`, `inOutExpo`, `outBack(s)`, `inBack(s)`, `inOutBack(s)`, `outElastic`, `whizz` (bezier .9, 0, .1, 1);
  named in `E` with `enter`, `exit`, `move`, `pop`, `outBackBig`. `ease(name | fn, x)`, `seg(t, t0, dur, ease?)`,
  `lerp`, `unlerp`.
- **Springs** (closed form): `spring(t, t0, { k, damp })` (0 → 1 step), `kick(t, t0, o)` (impulse that rings out:
  antennas, recoil, tools), `springTo(t, t0, a, b, o)`, `springTrack(t, [[time, value], …], o)` (retargeted many
  times), presets `SPRINGS.snappy | smooth | heavy | playful | wobbly`, `velocity(f, t)`.
- **Tracks**: `track(t, [{ t, v, ease }, …])` (numbers or number arrays; each key's curve is the one arriving at it).
- **2D camera**: `cam(t, [{ t, x, y, zoom, rot, ease }, …])` → `Cam2` (with velocities); `withCam(ctx, cm, w, h, c,
  scene, smear?)` = `applyCam` + scene + `camSmear` (ghost copies and speed streaks on whip pans, radial streaks on
  fast push-ins; nothing when slow). (x, y) is the world point placed at the canvas centre.
- **Morphs**: `morphPoly(a, b, k, n = 96)` (any point counts; overshoots with `outBack`/springs), `morphChain(shapes,
  u)`, `alignPolys`, `resampleN`. Keep the same arrays across frames (the alignment is memoised).
- **Body**: `squashStretch(v)`, `stretchAt(ctx, x, y, angle, v)`, `landSquash(t, t0, amount?)`.
- **Groups and life**: `stagger(i, n, spacing, { from: "start" | "end" | "center" | "edges", cap = 0.7 })`,
  `wiggle(t, freq, seed)`, `blinking(t, period?, dur?, seed?)`.

## Example scenes to read
`examples/spot-ink/gpt-cirurgia-ia/gpt-cirurgia-ia/scenes/`: `hook.ts` (iso room, swipe with impact frames, iris
into the dark paper, cloud + orb + tendrils), `cirurgia.ts` (landing with squash and dust, tools flying into the
grip, weight-cube grid, whip pan, halo → ∞ morph), `dentro.ts` (dark paper, orb strikes the cloud, the nebula
collapses into 2 704 weight cubes), `grafico.ts` (∞ snaps into an arrow, iso bar chart with count-up and stacked
copies), `fonte.ts` (dive through a hatch that morphs into an iris, chaos → order), `evolucao.ts` (iso spiral
staircase, comet, exponential spawn, hybrid head).
