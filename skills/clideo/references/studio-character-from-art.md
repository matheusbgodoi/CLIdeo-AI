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

**Hair is grown, never copied.** The first edition cut its hair out of the generated mesh and patched the gaps. It matched the picture from the front, and `hair-check` finds that 70 percent of its strands start in the air: skin above the ears, a sheet that ends in a straight cut, a notch at the crown. The user saw all three. Use the generated mesh to measure proportions, then build:

1. **Scalp.** Draw the hairline on the skull as one closed line: forehead, temple, over the ear, behind it, nape. Darken the skin inside it with a soft edge, so a parting shows scalp and not a hole.
2. **One flow.** Choose the crown. Lay a family of curves from it over the skull to a line that runs behind both ears and round the nape. Scatter the roots evenly over the whole scalp, and let each root join the flow where it stands. Coverage is then a property of the method.
3. **Layers.** A root near the crown travels on top, one near the exit line underneath. Height above the skull grows with the distance from the root, up to about a tenth of the head's height.
4. **Ears.** Lift the flow over the ear and bring it down behind. Give the solver an ellipsoid for each ear.
5. **Fringe.** Its own fan, from the crown to the cut line in the picture. It leaves the forehead where that bulges most and falls from there. It is one sheet at the crown and parts into locks only in the lower half. Lower its outer edge into the side hair, or it reads as a helmet.
6. **Braid.** Three strands crossing on a centre line, made of hairs that start on the scalp and gather behind the ear. Start the crossing below the earring.
7. **Locks last, large to small.** Broad waves, small clumps, fine clumps, single hairs, a few flyaways. Vary the length inside every lock. Thin strands with a crisp highlight; a flat emission or thick strands look like plastic.
8. **Let it hang** under real gravity until it rests, then compare with the picture.

```sh
clideo style hair-check shot.blend CURV_Hair,CURV_Fringe OUT --head Head --attach Earring_L,Earring_R
```

It fails when strands do not start on the head, when part of the scalp is bare, or when something that hangs on the head is loose or drifts. Run it before the first picture is shown and on the moving file.

- Colour strands from inside the lock. Samples near its edge pick up skin.
- [Groom notes](https://jesusfc.net/blog/digidouble-groom-feedback) on working from silhouette to flyaways.

## Ears and earrings

- No strand may start on the jaw, cross the inner ear, or end on the ear. Hair that reaches a braid comes from **behind** the ear and passes under the lobe.
- The hook goes through the lobe. Find the lobe on the mesh, not in the picture. The pendant is a damped pendulum of its real length that turns about that point: a 4 cm earring in calm acting swings 3 or 4 degrees. Put the origin of its control at the hole, so `hair-check --attach` can measure it. Keep the hair clear of it in the groom, not by pushing hair away while it moves.

## Motion · `hair_motion.py`

```sh
clideo style hair-motion shot.blend CURV_Name_Hair OUT all --head CTL_Head --collide Head,Body --metre 21.7
```

- **Scale first.** `--metre` is how many scene units make one metre. A child's head is about 22 cm from chin to crown, so a head 4.78 units high gives 21.7, and gravity is 213 units/s2. The first edition used 98: everything floated, and the earring swung like a slow bell.
- **A person's timing.** A calm turn of 20 degrees takes about a second and peaks under 60 degrees per second. The first edition turned 54 degrees in 14 frames, 170 degrees per second. The head dips a little in the middle of the turn, tilts slightly and stops softly. The eyes stay on the viewer for part of it.
- **A solver that cannot add energy.** Position based strands ([XPBD](https://matthias-research.github.io/pages/publications/XPBD.pdf), [small steps](https://matthias-research.github.io/pages/publications/smallsteps.pdf)): the speed comes from what really moved. The earlier shape-keeping solver fed its corrections back as speed and trembled when gravity was set right.
- Few guides, many strands: Disney drove about 400,000 hairs on Elsa with some 120 simulated curves ([talk](https://media.disneyanimation.com/uploads/production/publication_asset/121/asset/hairPipeline.pdf)). Give the Curves an integer `group` attribute: 0 long, 1 fringe, 2 braid. A braid moves as one rope with grip on the cloth.
- For a loop, simulate two laps and keep the second.

| Fault | Cause and fix |
|---|---|
| Hair or jewellery floats | Gravity does not match the size. Set `--metre` |
| It trembles at rest | `jerk` above 0.03 or `settled` not near 0. Shorten the step before softening anything |
| Fringe swings like a curtain | It is short and stiff: raise its `set` |
| Long hair falls into straight sheets | Lower `soft` so waves survive their weight, keep a few percent of `set` |
| Hair slides off the shoulder in one go | Raise `grip` |
| The whole head of hair lags | Roots near the skull must follow the head rigidly |

Read `sag`, `settled`, `jerk` and `headDegreesPerSecond` in report.json, then **watch it at speed**: a turn with a stop, a turn back, a nod. Blender 5.2 has its own experimental [Hair Dynamics](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/simulation/hair_dynamics.html).

## Last look

Beside the picture at the same size, then: eyes and lids at 50 degrees both ways, under the chin, parting, crown from above, behind both ears, lobe and hook, nape, collar all the way round. Compare left with right at mirrored angles. The reviewer sees a moving 360, not one flattering frame.
