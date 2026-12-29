# Stylized production studies

[Home](../../README.md) · [Measured hardware routes](../HARDWARE_ROUTING.md) · [All guides](README.md)

Start with one technique. `clideo studio MODE` prints its guide offline. `clideo style` creates a working study. Use the installed CLI or replace `clideo` with `node bin/clideo.mjs` in a checkout. Each job owns a **new** output path. Blender runs in a separate process with its own profile, so your preferences and extensions stay as they are. Keep the current production workspace out of the examples.

## Choose the medium

| Goal | Guide | Working source |
|---|---|---|
| Illustrated glass prop with a world inside | [pastel](../../skills/clideo/references/studio-pastel.md) | [pastel.py](../../skills/clideo/stylized/pastel.py) |
| Oil strokes on a lit 3D model | [painterly](../../skills/clideo/references/studio-painterly.md) | [painterly.py](../../skills/clideo/stylized/painterly.py) |
| Brushed facets on metal, glaze or a rigged mesh | [painterly-normal](../../skills/clideo/references/studio-painterly-normal.md) | [object_normal.py](../../skills/clideo/stylized/object_normal.py) |
| Soft gouache diorama | [painterly-voronoi](../../skills/clideo/references/studio-painterly-voronoi.md) | [blurry_voronoi.py](../../skills/clideo/stylized/blurry_voronoi.py) |
| Skin, eyes, hair, clothes and a turntable | [character](../../skills/clideo/references/studio-character.md) | [character.py](../../skills/clideo/stylized/character.py) |
| An approved picture as a 3D character, hair in motion | [character-from-art](../../skills/clideo/references/studio-character-from-art.md) | [hair_check.py](../../skills/clideo/stylized/hair_check.py), [hair_motion.py](../../skills/clideo/stylized/hair_motion.py), [angles.py](../../skills/clideo/stylized/angles.py), [art_camera.py](../../skills/clideo/stylized/art_camera.py) |
| Food, clouds and props that breathe | [organic](../../skills/clideo/references/studio-organic.md) | [organic.py](../../skills/clideo/stylized/organic.py) |
| Transparent effect for a cut | [vfx-2d](../../skills/clideo/references/studio-vfx-2d.md) | [vfx_2d_library.py](../../skills/clideo/stylized/vfx_2d_library.py) |
| Ballistic timing or rig corrections | [curves](../../skills/clideo/references/studio-curves.md) | [curves.py](../../skills/clideo/stylized/curves.py) |
| Hand-drawn or hybrid character and camera | [anime](../../skills/clideo/references/studio-anime.md) | [blender_gp_ghibli.py](../../skills/clideo/stylized/blender_gp_ghibli.py) |
| Fast parallax, UI and motion inserts | [three](../../skills/clideo/references/studio-three.md) | [scene.mjs](../../skills/clideo/stylized/three/scene.mjs) |
| Physically lit, simulated 3D cinema | [film-3d](../../skills/clideo/references/studio-film-3d.md) | [Cycles miniature](studio.md#try-the-miniature) |

Use Blender 5.2.2 with EEVEE graphics support and Alembic, the CLIdeo Python environment with Pillow, Node, npm, FFmpeg and ffprobe. Set CLIDEO_BLENDER for a nonstandard executable. The web route uses HyperFrames, which needs Node 22.19 or newer and downloads its own Chrome Headless Shell once. No paid plug-in is used. Run only the commands for the selected job.

### A folded sky

[![A transparent lavender carton holding a ringed planet](../images/studio-pastel.png)](../videos/studio-pastel.mp4)

```sh
clideo style pastel look 1,12,24
clideo style pastel orbit
clideo style curves bounce
```

Open scene.blend for editable materials, animation and modifiers. Frame selectors are one-based unique comma-separated integers or `all` (default). The Blender studies write RGBA PNGs and report.json. The file records build time, per-frame time and scene-specific checks. The CLI prints one small summary. Set CLIDEO_STYLE_VERBOSE=1 for the full process logs. Inspect the first, strongest and last poses. Compare an edge against the sky and an internal edge passing over the fill.

### Paint, a character and motion without a rig

[![Six reference views of the character above the same six views of the 3D model, and the approved picture beside its render](../images/character-jaci-stages.jpg)](../images/character-jaci.gif)

One picture was approved and became this character with [character-from-art](../../skills/clideo/references/studio-character-from-art.md). The commands below make smaller studies of single techniques.

```sh
clideo style painterly owl 1,13            # add "smooth" for the control render
clideo style brush-normal jug 1,24         # or "ceramic", "smooth"
clideo style voronoi shapes 1,24           # or "plain"
clideo style character bust 1,2,15         # close, wide, turntable. "clay" shows the sculpt
clideo style organic eggs 1,20,30
```

The first, second and fourth render in Cycles with AgX. The other two render in EEVEE with Standard. Open scene.blend in the output folder to append the node groups. For your own assets use the tools instead of the studies:

```sh
clideo style brushes strokes 1024                        # seamless brush maps
clideo style paint-normals prop.blend Vase painted       # strokes baked into a normal map
clideo style hygiene character.blend Hero clean.blend    # report, then a repaired copy
clideo style angles character.blend CH_Hero sides --close Head        # ten sides and close-ups on one sheet
clideo style hair-check shot.blend CURV_Hair checked --head Head --attach Earring_L,Earring_R
clideo style hair-motion shot.blend CURV_Hair moving all --collide Head,Body
```

Compare each study with its control at the same frame. [Anti-patterns](../../skills/clideo/references/ANTI_PATTERNS.md) lists the failures already met and their fixes.

### Eight transparent passes

[![Fire, comic ink, waterfall, explosion, liquid, smoke, impact and slash](../images/studio-vfx.png)](../videos/studio-vfx.mp4)

```sh
for effect in fire comic waterfall explosion smoke impact slash; do
  clideo style vfx "$effect" "fx-$effect"
done
clideo style bake jets
clideo style vfx liquid fx-liquid all jets/liquid.abc
```

The board places the passes over navy for inspection. Preserve the originals with alpha. For the liquid shot retain liquid.abc as a live dependency. The bake generates cache data and a separate bake.blend. Change resolution only before a new bake. Never reuse a production cache. Fire, impact and slash can be rendered in Cycles. For the other five render in EEVEE, then composite. A proxy H.264 file drops alpha.

### One camera, three treatments

[![A cel-shaded aerial tram against pine ridges](../images/studio-anime.png)](../videos/studio-anime.mp4)

```sh
clideo style layers valley
clideo style anime valley/layers.json tram all hero
clideo style anime valley/layers.json optical all focus
clideo style anime valley/layers.json control all plates
clideo style setup-three
clideo style three valley/layers.json web
```

[Three.js with effects](../videos/studio-three.mp4) · [EEVEE plates](../videos/studio-plates.mp4) · [GP and compositor](../videos/studio-anime.mp4)

`setup-three` installs pinned npm dependencies once outside the skill. The three renderers share this camera contract. Distances are positive, the camera looks down local −Z and moves linearly from the origin. FOV is vertical in degrees. Use registered transparent sRGB PNGs inside the JSON directory. The sample car is at distance 6. Change its path and masking policy for a different composition.

```json
{"width":640,"height":360,"fps":24,"frames":24,"fov":40,"overscan":1.2,
 "truck":0.38,"dolly":0.32,"layers":[
   {"id":"BG","file":"BG.png","distance":16},
   {"id":"MG","file":"MG.png","distance":9},
   {"id":"FG","file":"FG.png","distance":4}]}
```

The subject is posed on twos with a camera on ones. The foreground writes depth through Dithered alpha. Excluding the PNG planes from Line Art occlusion restored the missing ink. The fixture checks the evaluated line count, named compositor group, four effects, matching authored stroke IDs, and equal initial plane projection. For a different character append the group, assign a new source collection and check the generated contour at every crossing.

### Rebuild the README gallery

```sh
node scripts/build_readme_showcase.mjs                              # everything
node scripts/build_readme_showcase.mjs painterly,vfx --work /tmp/show   # some pieces, renders kept for reuse
```

The small tiles and the explained figures (follow the face, safe zones, sound, log) have their own builder. They come from pictures and videos already here and from an original drawn presenter. `log` needs your own LUT catalogue.

```sh
node scripts/build_readme_figures.mjs                         # everything
node scripts/build_readme_figures.mjs safe-zones --out /tmp/figures
```

The first builder writes GIFs (two-pass palette, 4 MB at most), PNG comparisons and [showcase.json](../assets/showcase.json) with the commands, sizes and seconds of each piece. It uses only the original scenes of this repository.

### Measure or regress

Measure whole commands with a system timer. For the EEVEE video comparison, run this separately on a complete continuous opaque sequence. Use the same settings for each variant.

```sh
ffmpeg -n -framerate 24 -start_number 1 -i control/f_%04d.png \
  -vf 'scale=out_color_matrix=bt709,format=yuv420p' -colorspace bt709 \
  -color_primaries bt709 -color_trc iec61966-2-1 -c:v libx264 -threads 3 \
  -crf 15 -movflags +faststart control/preview.mp4
ffprobe -v error -show_entries stream=codec_name,nb_frames,r_frame_rate web/preview.mp4
node --test tests/stylized.integration.mjs
```

The integration test regenerates the art and effects, bakes and reimports a short fluid simulation, samples the camera, tests motion and alpha bounds, rejects invalid rig settings and counts decoded WebGL video frames. It requires the optional tools above and removes its own temporary output. It runs separately from the regular suite. `node --test tests/cinema.integration.mjs` does the same for the painterly, character and organic modules. Use [hardware routing](../HARDWARE_ROUTING.md) for performance evidence.

### Technique references

The brief supplied the following lessons and technical breakdown. The pictures of the egg, gouache, 2D-in-3D, oil paint and character references were checked frame by frame on 28 December 2026, sampled rather than watched in full. The others were not reviewed. The code, artwork and tests here are original. The scope is the implemented techniques, without a claim of tutorial parity.

- [Pastel carton](https://www.youtube.com/watch?v=c8Jm6bxD4ho).
- SharpWind on [stylized effects](https://www.youtube.com/watch?v=ooF_vBB41xw), [shape keys](https://www.youtube.com/watch?v=x-lb2ylekSE) and [animation](https://www.youtube.com/watch?v=JQT9sT1YuAI).
- Paint on 3D: [SouthernShotty](https://www.youtube.com/watch?v=UfSw6428bcc) on procedural strokes, [Cody Gindy](https://www.youtube.com/watch?v=s8N00rjil_4) on painted normals, [lassyla](https://www.youtube.com/watch?v=mNlL77U0IL8) and [Isaac](https://www.youtube.com/watch?v=rjWToAEEcdI) on the blurry Voronoi.
- [Kenny Praise](https://www.youtube.com/watch?v=qy-wwP-b9HY) on the stylized character. [Zha Art](https://www.youtube.com/shorts/5aHML0L9tyg) and [PolyPaint](https://www.youtube.com/watch?v=yaOEsAOnq7s) on motion without a rig.
- PolyPaint [course](https://www.youtube.com/playlist?list=PLM5zGRSDPSAfZM2IL1-MAiWX8uYGT-p3O) and [trailer](https://www.youtube.com/watch?v=YvrXe9Xu5n4). Modules cover [layers](https://www.youtube.com/watch?v=ngmHw0apHsI), [lines](https://www.youtube.com/watch?v=DqnylnYPumM), [colour](https://www.youtube.com/watch?v=_xMOjoxsOFI), [timing](https://www.youtube.com/watch?v=DbyW3hCypYE), [turns](https://www.youtube.com/watch?v=j0_J7hA1wXo), [multi-frame paint](https://www.youtube.com/watch?v=aWLi0uIkTRU), [parallax](https://www.youtube.com/watch?v=-gCgqZ07Di4) and [finishing](https://www.youtube.com/watch?v=8fMj429jL2s).
- [NijiGPen](https://github.com/chsh2/nijiGPen) is optional. The browser implementation uses [postprocessing](https://github.com/pmndrs/postprocessing) and [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0).
