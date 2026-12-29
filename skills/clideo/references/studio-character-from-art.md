# From one approved picture to a 3D character · order, gates and faults already met

Use it when a drawing or generated picture **is** the brief: same face, same haircut, now from every side and in motion. For looks and shader groups read studio-character.md. Everything below comes from one production test (Blender 5.2.2, M5, December 2026) unless it names a source. Numbers assume a head about 5 units high. Scale them.

## The goal and the gate

The model is a clone of its reference: proportions, anatomy, hair, skin, cloth, light and expression, from every side. A picture that looks good from the front is not a result. **Show nothing before these pass:**

| Gate | Command | Passes when |
|---|---|---|
| Outline from six sides | `clideo style views refs/ renders/ OUT` | every view overlaps 93 percent or more. Below that, name the cause of each red (missing) and blue (too much) area to the user |
| Detail, side by side | `clideo style pairs ART.png RENDER.png OUT 4` | you looked at **every** tile: colour, edges, gaps, thickness, pattern |
| Hair and attachments | `clideo style hair-check ...` | no fault, or `--cut layered` with a reason |
| Movement | `hair-motion` report, then the film at speed | see Motion |

## Step 0: one subject, seen from everywhere

Separate pictures of "the same" character disagree: here the front had loose hair and the back had it tied. Models built on that are wrong before they start. Make the reference set in this order, with an image model that edits from a picture (tested: Nano Banana 3 and Omni Flash in Google Flow, December 2026):

1. **Anchor.** The approved picture. Settle the design now, in words a hairdresser would use: is the hair tied or loose, where is it gathered, where does it go? Edit the anchor until every answer is visible.
2. **Six views in one picture.** One wide sheet: front, three-quarter, profile, back, other profile, other three-quarter; "the same girl standing still like a statue, only the camera moves", neutral face, even light, plain grey. Describe hidden parts (nape, back of the collar, under the braid). One picture agrees with itself.
3. **A full turn as video.** Start from a full front view on a **plain** background, whole head and sleeves in frame. A vignette makes the camera turn back half way, and a crop loses the top of the head. Give the back view as the last frame and make the two halves apart if a full turn fails. It settles what the sheet gets wrong: here one profile hid the braid.
4. **Scan it.** `clideo style scan turn.mp4 OUT` (macOS, local, under a minute) returns a rough textured model and the camera of each picture. Use it for depth: volume of the hair, path of the braid, neck, shoulders. It is too coarse to be the model. Generated turns are not perfectly even: solved angles drifted up to 25 degrees here, so take **angles** from the sheet and **shape** from the scan.
5. **Contradictions.** List them. The approved anchor wins, then the majority of views. Tell the user which one you followed. In the example the sheet sets the body 3 percent further to one side than the anchor, so its views stay between 90 and 94 percent.

Stop when a service refuses requests as unusual activity. Do not look for a way round it.

## Order. Do not start a step before the last one holds from every side

1. **Measure before modelling.** On the sheet, one unit is the head from hair top to chin. Read positions as numbers: ears, collar at the nape, hem of the sleeves inside and outside, width of the hair at ear height, start and end of the braid. The body stands under the head: check its offset in the front **and** the side view.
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

**Tied hair** is one flow that ends in the braid: crown, over the ear, down behind it, across the nape to the gathering point, all roots included. Nothing hangs free. It moves with the head, only the braid is a rope: simulated guides near an ear were pushed aside and tore tufts out of a smooth nape. Lift the strands that would cross an ear over its rim and let them fall behind it; cutting them leaves the skin behind the ear bare. Name the scalp with `--scalp GROUP`, because the ears are surrounded by hair now.

```sh
clideo style hair-check shot.blend CURV_Hair,CURV_Fringe OUT --head Head --attach Earring_L,Earring_R
```

It fails when strands do not start on the head, when part of the scalp is bare, when hair lies so flat on one side that it looks shaved (under 65 percent of its usual depth), or when something that hangs on the head is loose or drifts. Run it before the first picture is shown and on the moving file.

- **Never read a hair's colour from the pixel under it.** At the edge of a brow or lock that pixel is skin: the brows glowed orange. One dark tone per part, varied per hair, finer and sparser at the edges, a tinted skin below.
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

## Faults already made here

| Seen by the user | Cause | Now caught by |
|---|---|---|
| "The hair is patched and moves" | hair cut from a generated mesh, gravity guessed | `hair-check`, `--metre` |
| "Shaved above the ear" | strands present but flat; no layer falling from the crown | depth in `hair-check` |
| "Orange eyebrows" | colour sampled at the edge | `pairs` |
| Skin between ear and hair, plank-like lock, braid with twice the turns, blunt tips | only the front was compared | `pairs` at 4 by 4 |
| Bell-shaped hair, wrong back, purple shoulder, no sleeve border | one picture used as the whole truth | `views`, step 0 |
| Collar raised on the chest instead of the nape | sign of an axis assumed | print the axis, look at the back view after every change |
| Earring invisible in profile | turned to one camera | a leaf faces half way between front and side |
| Grainy white dot in the eye, iris too orange | mirror cornea (roughness 0) under a light bright enough to clip | `pairs` on the eyes at 4x: cornea roughness about 0.12, light lowered until the glint stays under white, iris colour set beside the picture |
| A view scores low and the model looks right | the reference crop was cut or stitched, not the sheet itself | cut each view whole from the sheet and look at the crops before measuring |
| One frame missing from a finished film | a render resumed after a stop | list the frame numbers before encoding: `ffmpeg` with `%03d` ends at the gap without an error |

## Speed

- Look at eight close-ups of 800 px before any film: ears, behind both ears, nape, crown. Faults found in a finished film cost a whole render.
- Render one heavy scene at a time. Two hair scenes of 13 GB each pushed a Mac into swap: 36 s a frame instead of 8 s. Check free memory and disk first.
- Change one part, rebuild only what depends on it, run the gates by script. Keep the script with the character.

## Last look

Beside the picture at the same size, then: eyes and lids at 50 degrees both ways, under the chin, parting, crown from above, behind both ears, lobe and hook, nape, collar all the way round. Compare left with right at mirrored angles. The reviewer sees a moving 360, not one flattering frame.
