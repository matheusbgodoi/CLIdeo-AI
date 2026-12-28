# Painted normals · every stroke is a plane that catches light

In an object-space normal map a gradient is a curve and a flat colour is a flat plane. Restating the map as overlapping strokes turns a smooth surface into brushed facets that answer to real light, on metal and gloss too.

```sh
clideo style brush-normal look 1,13            # paint | smooth | tangent | ceramic | smooth-ceramic
clideo style paint-normals prop.blend Vase painted --size 2048 --stroke 0.055
clideo style paint-normals hero.blend Coat painted --for-animation
```

`paint-normals` never saves over the source. It writes the maps, `painted.blend` and `report.json` into a new folder.

1. Prepare: one mesh, one node material with a Principled BSDF, an active UV map without overlaps, applied scale. Mirror is switched off during the bake. Mirrored UV halves would share strokes with wrong normals, so unwrap both sides.
2. The tool bakes Object Space normals, and the base colour if a texture drives it. It stamps large strokes first and accents last. Each stroke takes the value under its centre and turns across the curvature. The same marks repaint the base colour with a small jitter, so colour edges and light edges agree. A stroke stays inside its UV island.
3. Material: Image (Non-Color) → Normal Map set to **Object** → Principled. Any light, camera or metal value still works.
4. **Bones, shape keys or simulation: use `--for-animation`.** Object Space normals stay behind when the surface turns. The flag re-bakes the painted result to Tangent Space and wires that instead. In the study both versions light the same.

`--stroke` is a share of the map width: 0.03 for a face, 0.055 for a prop, 0.1 for a wall. `--density` below 0.6 leaves smooth gaps. `--normal-only` keeps an approved albedo. A stroke cut by a seam means the seam faces the camera: move the seam. Large faces with tiny islands need Average Island Scale first.
