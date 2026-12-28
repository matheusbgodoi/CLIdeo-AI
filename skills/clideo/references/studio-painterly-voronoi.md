# Blurry Voronoi · illustrated dioramas in EEVEE

The target is **soft gouache**: turquoise shadows, warm light, no outline. Run `clideo style voronoi shapes 1,24` (`plain` for the unpainted scene). Reuse `paint(name, palette)` from `blurry_voronoi.py`. No textures. Lock BLENDER_EEVEE and Standard: Shader to RGB does not exist in Cycles.

1. **Cells.** Voronoi in **Manhattan** metric: chiselled 0, 45 and 90 degree shapes.
2. **Bend.** A low-frequency, low-amplitude noise on the coordinates (three independent axes) removes the ruled lines.
3. **Smear.** A very high-frequency noise through its **scalar** output. One number moves X, Y and Z together, along (1,1,1): edges across that diagonal go soft and edges along it stay sharp, like a flat brush. Using the Color output blurs every side and loses the effect.
4. **Light.** Cell position minus the shaded point tilts the normal → Diffuse → Shader to RGB → mixed with a second, finer copy → palette ramp. Order the palette shadow to light, 3 to 5 colours, with a hue shift in the shadow.
   `fade=(axis, low, high, amount)` leans the tone along a world axis, so the ground runs from cool distance to warm foreground. `span` is the light range the palette covers. Keep the world light near 0.2: a bright ambient bleaches every shadow colour out of the ramp.
5. **Torn edge.** `Fresnel_Edge_Breakup`: Fresnel ramp × noise ramp → Transparent. Flat faces give Fresnel nothing to turn on, so add a light Bevel (0.02 to 0.05 m on a 1 m prop, 3 segments, hardened normals).
6. **Ground and grass.** `paint(..., ground=True)` reads flat world coordinates. Put the same material on the plane and on every blade, and the blades disappear into the picture.
7. **No ink.** Edges come from colour against colour. A black line over this shader turns gouache into a sketch. Use `organic.boil` for the drawn look instead (`studio-organic.md`).
8. **Flat faces.** A cube side has one normal, so light alone gives it one tone. Lean it with `fade=("Z", low, high, 0.6)`: cream at the top, indigo at the foot.
9. **Backdrop.** `cove(material)` is floor and wall in one sheet with a rounded corner. Give it a quiet version of the shader (low `relief` and `second`, wide `smear`), so the painted subject stays the loudest thing.
10. **Moving light.** The cells are fixed to the object and the tones travel across them. Turn the lamp, not the pattern: strokes that swim read as noise.

The study is a cube and a ball, the same plain subject the tutorial uses to show the shader. Look at your palette on these two shapes first, then paint the real scene.

Common faults: grey mush means the smear is larger than a cell, and black patches mean the ramp starts too high for the light level. The grain is fine: judge it at delivery size, because it disappears when a large frame is scaled down.
