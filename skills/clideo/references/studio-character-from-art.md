# From one approved picture to a 3D character · order, gates and faults already met

Use it when a drawing or generated picture **is** the brief: same face, same haircut, now from every side and in motion. For looks and shader groups read studio-character.md. Everything below comes from one production test (Blender 5.2.2, M5, December 2026) unless it names a source. Numbers assume a head about 5 units high. Scale them.

## Order. Do not start a step before the last one holds from every side

1. **One picture decides.** Never rebuild from a separately generated turnaround sheet: it draws another face and another haircut. Make edits of the approved picture itself, such as a hairless twin, and check that both overlay with no offset.
2. **Mesh from that picture, in its own camera.** An image-to-3D model that keeps pixel alignment (tested: Pixal3D in ComfyUI, local) gives a mesh that projects onto the picture. Generate twice: the picture for hair and clothes, the hairless twin for the head, the head from its own closer crop. Read the licence of the weights before commercial use.
3. **Seat the parts.** Two such meshes agree in the picture and stand at different depths. `art_camera.seat` slides one along the lens rays until the bare faces meet. Here the hair stood 0.77 units in front of the skull, invisible from the front, a trench from the side.
4. **Head.** Keep the generator's own eyelids. Fit a sphere to the visible eye surface (residual here 0.003), cut that ball out of the head, seat a real eyeball of the same radius. Lid margins are a clean ring of quads around the opening, about 0.04 to 0.05 thick. Iron facets with a signed distance plus fairing, not with subdivision.
5. **Clay gate.** `clideo style angles FILE.blend CH_Name OUT --close Head`. No colour until the clay holds in all ten views.
6. **Colour.** Take painted light out of the picture before using it as skin: fit low-order shading, remove most of it, clamp tinted rim light. The half the lens cannot see takes the colour **and texture coordinates** of the half it can, matched in a level frontal pose. Mirror brows the same way. Add the drawn asymmetry last.
7. **Hair.** See below. 8. **Lamps.** Render one linear picture per lamp, solve their colours against the art by non-negative least squares. Give hair its own neutral lamps by light linking: warm skin light turns black hair brown.
9. **Every angle again, lit**, then motion.

## Hair layout

- Every strand has a root: on the scalp, or hidden under a layer that does. A sheet that simply starts or stops shows a cut edge. Sink the first and last 20 percent of a partial strand by 0.2 to 0.3.
- Fringe as locks, not as a surface: about 20 locks with uneven widths, five sub-clumps each, pinched towards the tip, tip heights that vary per lock and per hair. It leaves the crown and hangs **0.05 to 0.1 clear of the forehead**, more at the tip. A fringe traced on a surface sticks to the skin.
- Locks in front of the ear: one centre curve, flat oval section, pointed end.
- A smooth cap from the crown hides the seams between generated sheets. Clamp what lies under it, or ridges break through.
- Colour strands from inside the lock. Samples near its edge pick up skin.
- Large to small: silhouette, big clumps, small clumps, hairline, flyaways last ([groom notes](https://jesusfc.net/blog/digidouble-groom-feedback)).

## Ears and earrings

- No strand may start on the jaw, cross the inner ear, or end on the ear. Hair that reaches a braid comes from **behind** the ear and passes under the lobe. Delete any lone hair within reach of the ear.
- The hook goes through the lobe. Find the lobe on the mesh, not in the picture. The pendant hangs along gravity from that point, faces outward, and hair gives way to it at rest and in every frame.

## Motion · `hair_motion.py`

```sh
clideo style hair-motion shot.blend CURV_Name_Hair OUT all --head CTL_Head --collide Head,Body
```

Few guides, many strands: Disney drove about 400,000 hairs on Elsa with some 120 simulated curves ([talk](https://media.disneyanimation.com/uploads/production/publication_asset/121/asset/hairPipeline.pdf)). The solver keeps the haircut (Han and Harada 2012) and strand length ([Müller et al. 2012](https://matthias-research.github.io/pages/publications/FTLHairFur.pdf)). Give the Curves an integer `group` attribute: 0 long, 1 fringe, 2 braid. A braid moves as one rope, and loose hairs lying on it belong to it.

| Fault | Cause and fix |
|---|---|
| Hair crumples like straw after a turn | Nothing stands for its weight. Raise `hang` |
| Fringe turns wavy | Collision noise passed to the strand. Smooth the motion along the strand, never the haircut |
| Spikes at the crown | Hair near the skull must follow the head rigidly |
| Single strands shoot out | Neighbours do not drag each other. Raise `drag` |
| Hair sags on frame 1 | Rest shape is not at rest. `restOffset` must stay under 0.02 |

Read `stretch` (near 0), `folded` and `settled` in report.json, then **watch it**: a sharp turn with a stop, a turn back, a nod, a breath of wind. Blender 5.2 has its own experimental [Hair Dynamics](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/simulation/hair_dynamics.html). Its page lists no input that pulls hair back to a haircut.

## Last look

Beside the picture at the same size, then: eyes and lids at 50 degrees both ways, under the chin, parting, crown from above, behind both ears, lobe and hook, nape, collar all the way round. Compare left with right at mirrored angles. The reviewer sees a moving 360, not one flattering frame.
