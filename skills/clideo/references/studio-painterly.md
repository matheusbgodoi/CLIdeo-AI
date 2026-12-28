# Painterly 3D · choose the engine, then paint

Three engines. Open one guide. Do not stack two of them on the same surface.

| Engine | Pick it for | Avoid it for | Guide |
|---|---|---|---|
| Procedural oil, **Cycles + AgX** | Characters and props inside a physically lit film. No UVs needed on rigid props | A flat graphic look, thin geometry, distant crowds | below |
| Painted normals, **Cycles or EEVEE** | Metal, glaze and gloss, a hero prop with UVs, strokes that catch a moving light | Meshes without a clean UV map, procedural looks you still change daily | `studio-painterly-normal.md` |
| Blurry Voronoi, **EEVEE + Standard** | Low-poly dioramas, illustrated B-roll, fast turnaround | Real reflections, AgX shots, Cycles | `studio-painterly-voronoi.md` |

## Procedural oil

Run `clideo style painterly look 1,13` (then `clideo style painterly control 1 smooth` for the plain version). Your own tileable pair: `clideo style painterly look all paint DIFFUSE.png NORMAL.png`. In a scene, import `painterly.py` and call `apply(obj, warm="d9814a", cool="4b2a63", outline="2a1530")`. Any control below is a keyword (`facet_scale=5`).

1. **Facets.** Object normal → Linear Light 0.15 with Noise (scale 5, detail 2) → Linear Light 0.15 with the brush normal → Voronoi 3D F1 Euclidean, scale 4, detail 1, roughness 0.5. The cell Position is one constant direction per patch: a stroke-shaped plane. It is an object-space vector and Principled reads world space, so it passes through Vector Transform first. Without that step the light turns with the object.
2. **Impasto.** Brush normal → Normal Map (Tangent, strength 5), mixed 0.35 over the facets.
3. **Pigment.** Voronoi Color → ramp → Multiply 0.70 with the brush diffuse. That mask drives warm against cool, and a second ramp drives roughness. Plug a painted albedo into Warm Color and a darker copy into Cool Color to keep an existing design.
   **Stroke Variation** then gives every facet its own hue, chroma and value step. This is what makes the eye read paint: one flat colour with relief reads as clay.
4. **Edge.** Displace with Voronoi (Actual Distance, 0.045 on a 2 m object), then Solidify (0.015, flipped, material offset 1). Both scale with the bounding box. The outline hides itself from shadow rays and from back faces, and a noise on Alpha breaks the line. Choose a dark version of the local colour, never black.
5. **Controls.** Facet Scale, Brush Scale, Edge Roughness, Impasto Strength, Impasto Mix, Pigment Contrast, Stroke Variation, Warm Color, Cool Color, Outline Color, Outline Breakup.

**Anything that deforms.** Object coordinates slide when a limb bends. `apply` sees an Armature and switches to rest position, a stored rest tangent frame and UV strokes. It puts Displace ahead of the Armature. The mesh needs a UV map. Pass `rigged=True` for shape keys, lattices or simulated cloth.

Judge it lit by one hard side and a dark fill, turning, at delivery size. Facets too small read as noise. **Looks like clay?** Lower `silhouette` (0.3 on smooth bodies, since real bumps catch light), then Impasto Strength, and raise Stroke Variation. If the picture is flat, lower the key before raising Impasto Strength. Brush maps come from `clideo style brushes OUT [SIZE]`, with a pair ready in `templates/textures/painterly/`.
