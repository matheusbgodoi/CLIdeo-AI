# Life without a rig · noise, lattices, particles and boiling ink

Run `clideo style organic eggs 1,20,30` (`still` to compare). Four fried eggs with faces, hard two-tone cel light, boiling ink and a ring of drawn fire. The helpers in `organic.py` take your own objects.

| Need | Helper | Notes |
|---|---|---|
| Food, creatures or props that breathe | `breathe(obj, amount, "XYZ", scale, frames)` | One subtle shape key per direction, each on its own **Noise F-Curve modifier**. No hand keys |
| Clouds, jelly, soft props | `soft_lattice(obj, amount, scale, frames)` | A breathing **Lattice**, object and cage carried by one Empty that floats |
| Bubbles, crumbs, foam at a rim | `edge_scatter(obj, material, spacing=, radius=, spread=, period=)` | Geometry Nodes: icospheres on boundary or sharp edges that swell and pop. Loops when the take is a multiple of `period` |
| Grass and leaves | `scatter(ground, blades, count)` | Refuses a blade that does not move yet |
| Hand-drawn line | `boil(collection, hold=3, tint=)` | Collection Line Art + **Noise** (redrawn every `hold` frames) + **Thickness** + **Tint**. Nothing is baked |
| Pen marks on a surface: sketch lines, faces, herbs, shine | `decal(target, [(points, width, taper)], material, along)` | Ribbons ray cast onto the mesh. Give both the same `breathe` call and seed, and they move as one |
| Drawn fire around a round prop | `fire_ring(radius, height, flare, frames, hold)` | Three flat colours cut from climbing noise. Loops, redrawn on twos |
| Hard cel light | `cel(name, stops)` | Constant ramp, two or three tones, a shadow with its own hue (mauve on cream, burnt orange on yellow) |
| Soft illustrated finish | `soft_finish(scene)` | Glare → Soften → Sharpen, in that order |

- Pass `frames` to fade the noise at both ends. The take then loops.
- Give each part its own seed and keep amplitudes near 2 to 8 percent of the object. Noise is ambience. Weight, contact and intention still need posed keys (`studio-curves.md`).
- **Animate the blade, then scatter it.** Copies share the source. Animating after the scatter means thousands of unrelated objects. Three or four sources with different phases hide the repetition.
- Give blades the material of the ground (`paint(..., ground=True)`), so they melt into one painted picture.
- Line Art inks everything in its collection. Keep bubbles, fire and drawn marks outside it. To put particles on an inked mesh, scatter on a twin object that shares the mesh.
- Boil on twos or threes. New noise on every frame reads as flicker. Keep it off faces in close-up.
- In 5.2 a new shape key starts at value 1. Set it to 0 before keying.
