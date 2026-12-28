# Pastel NPR · folded prop, product or title insert

Run `clideo style pastel luna 1,12,24` for a look test or `clideo style pastel luna-motion` for 24 frames. Each folder is new. Open scene.blend or append the needed materials. Author in stylized/pastel.py. Tested recipe values below are artistic starting points in the model's units.

1. Lock BLENDER_EEVEE, Standard, solid #A6E8FF world at strength 1, no HDRI. Convert sRGB colours to linear at input. This palette relies on the Standard transform. Inspect the finished display transform when intercut with a different show look.
2. Build a closed mesh with outward normals. Geometry Backfacing drives Mix Shader. Front input is Transparent, back input is the inside surface. For GlassShell use Principled, transmission 1, roughness 0, IOR 0.999, pastel emission 0.2 and shadows off. This is a graphic approximation to flat glass. Inspect oblique edges. Use Dithered on both nested hulls to avoid sorting away the contents.
3. Duplicate the unmodified shell before bevel. Use Wireframe 0.011 on this copy, feed Object → Mapping → Separate XYZ Z into a Transparent / light Emission mix to fade folds. Keep creases distinct from the silhouette.
4. Fill Milk with an inset mesh using the same front mask and a Z ramp to Emission. For each hull put the ink in slot two, Emission with backface culling. After bevel add Solidify with positive thickness, offset +1, flipped normals, material offset 1. Check the inner rim and corners under rotation. Swap flat ink for a local Z ramp for a coloured edge.
5. Stage real depth with extruded type, a wave-striped planet, a ring, bevelled ten-point alternating-radius stars and nodes linked by fine rods. Orbit the camera to reveal depth. Keep overlaps legible in the near and far poses.
6. Use masked white emission cards for streaks, dots and four-point glints. Subdivide before Shrinkwrap on the shell, offset above the surface and check both extremes. Keep floating glints separate. Avoid random per-frame sparkle placement.

Review small, then full size against a neutral surround. A missing interior suggests reversed faces or alpha sorting. A filled black face suggests a hull or culling error. Keep the silhouette continuous before adding more detail.
