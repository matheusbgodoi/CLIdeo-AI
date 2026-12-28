# Stylized effects · one transparent pass at a time

`clideo style vfx EFFECT OUT [all|1,6,8]` builds a fresh Blender 5.2.2 scene and RGBA PNGs. Defaults to the full study. Use stylized/vfx_2d_library.py to transplant one builder into an isolated pass. Match the real lens, camera motion, occluders, pixel aspect, frame origin and shutter. These are 24 fps timing recipes. For another rate replace frame in drivers by 1 + (frame-1)*24/fps and retime keys and caches.

**Cycles-compatible** · tested one Metal frame each. Keep Emission and Transparent.

- `fire` · VFX_Fire. Applied subdivision on a teardrop sphere. Voronoi displacement rises at frame/10. Rotate a B-spline heat gradient 90° around Y. Clip with the inverted gradient plus cells at frame/8. Embers use a larger independent copy, multiplication and frame/6+5.
- `impact` · VFX_Impact_Sparks. Tapered Bezier arcs, linear bevel start/end, rotated echo delayed by one frame. A spiked half-ring with Skin springs from zero and collapses.
- `slash` · VFX_Energy_Slash. Flat extruded Bezier, tilt and point radius. Centre the UV quadratic sphere, multiply by a half linear / half noise field. Split into stepped alpha, linear colour and scaled emission. Trim the ribbon by mapping start/end.

**EEVEE only** · Shader to RGB. For a Cycles film render the separate alpha sequence, then composite in Resolve or Blender. Inspect against white and black. Declare PNG straight alpha and the source transfer function. Convert to the working space, premultiply for Over, check edges, apply the show transform once. For energy above white switch the pass to scene-linear half-float EXR before rendering.

- `comic` · append Comic_Halftone_Shader. Set Base Color, Dot Resolution, Outline Thickness, dot and highlight colours and opacities. Hatching blends toward Wave. Window coordinates keep the pattern fixed on screen during zoom. Diffuse sets inverse threshold, Fresnel changes the field before threshold, constant gloss adds accents. Check moiré after downsampling.
- `waterfall` · two displaced open cylinders. Vertical UV flows at frame/20 and frame/16+5, foam cells, wave phase frame/7 and a narrow outer mask. Align flow with gravity.
- `explosion` · Growth and Evolution keys under negative squared-distance Voronoi, rotating field, hot Fresnel core. Dissolve shadows first. Keep BLENDED and disable transparency overlap. Time the inward flash, converging lines and expanding dust ring independently.
- `liquid` · run `clideo style bake jets` then `clideo style vfx liquid splash all jets/liquid.abc`. Quick Liquid jets, mesh on, radius 1, resolution 100, 12 frames. Export the selected domain alone without particles. Reimport into a clean file, check changing mesh counts and Fresnel wipe. Keep the ABC beside the scene or relink it.
- `smoke` · particle-instanced metaballs, zero gravity, varied lifetime, wind and turbulence. Review in frame order from the start. Bake simulation before distributing frames.

Intentional blank tails occur after dissipation. Check that the active silhouette clears the pass bounds and lands on the cut's sound cue.
