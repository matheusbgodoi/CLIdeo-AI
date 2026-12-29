# 3D b-roll in Blender

Realistic 3D b-roll — a product, a device, hardware exploding and assembling — rendered in Blender Cycles with a transparent background, then laid over the speaker's take. Everything is modelled and animated from a Python script, so a change is a code edit and a re-render. Example: `examples/blender-broll/servidor-ia-local/` (an RTX 3090 explodes, the VRAM close-up, a PC assembles cable by cable, powers on and turns). The first edition was approved by the user on 2026-11-03; the second (2026-12-28) rebuilds it with real products.

Use it when the line names a physical thing that a page capture or a drawn panel would undersell.

## 1. Setup
- Blender 4.2+ (tested 5.2.2 LTS) on the machine that renders: `$CLIDEO_BLENDER`, else the usual install path (macOS `/Applications/Blender.app`, Windows `Program Files\Blender Foundation\Blender *`, Linux `/usr/bin/blender`, …), else `blender` on PATH.
- Cycles picks the best GPU it finds: OptiX (NVIDIA RTX) > CUDA > HIP (AMD) > Metal (Apple silicon) > oneAPI (Intel) > CPU. `clideo blender probe` prints the Blender version, the backend it will use and, with an NVIDIA card, the GPU load.
- A GPU already busy (a game, a local AI model holding the VRAM) slows the render: the command says so; free it first.

## 2. The scene contract
A scene is one Python file that builds and animates everything and saves a `.blend`:

```bash
blender -b --factory-startup --python SCENE.py -- HDRI.exr OUT.blend [--preview]
```

- Read `HDRI` and `OUT` from `sys.argv` after `--`; `--preview` = half resolution and fewer samples (the starter shows the pattern).
- Set the render settings in the script (§7); `clideo` adds only the GPU choice and resumable frames.
- Units metres, real dimensions; Z up. Scenes start from `examples/blender-broll/starter.py` (a block with an ease-and-whizz entrance, the lights and settings of the approved example) or from the example itself.
- Models: built from primitives, bevels, booleans and procedural materials. Downloaded models are allowed when their licence permits it (record it in the example's README); never commit them.

## 3. Workflow
1. **Story on the line.** One beat per idea of the speech: what enters, what the close-up proves, what closes. Count frames at 30 fps; keep b-roll moves on the beats of the line.
2. **Preview stills** — `clideo blender render scene.py prev/ --preview --frames 20,60,175,275,380` → composite each over the take at its time (`clideo blender comp`, or a still overlay) and look at a contact sheet: face never covered, parts enter through the frame edges, black reads as black.
3. **Full render** — `clideo blender render scene.py frames/` (blocks until done; agents run it in the background). `--resume` continues an interrupted render (frames already written are kept).
4. **Transparent master** — `clideo blender encode frames/ overlay.mov [--audio sfx.wav]`: ProRes 4444 with alpha; it prints the alpha range of the middle frame (min < max = transparency present). The colours are straight, which `clideo blender comp` expects. For an editor or a player on a Mac add `--premultiplied`: Apple's decoder reads alpha as premultiplied, so a straight file shows glaring halos round every glow, and only files from Apple's own encoder are reported as having alpha there (measured with AVFoundation on macOS 27). If the editor asks, choose "premultiplied". `comp` takes the same flag for such a file.
5. **Over the take** — `clideo blender comp take.mp4 overlay.mov comp.mov --at S [--audio sfx.wav] [--keep-audio]`; labels and captions go in the reel's composition as usual. Then `clideo mix`/`clideo finalize`.
6. **Sound** — ElevenLabs effects (`clideo sfx gen`, sfx-design.md) or the user's library, one weighty sound per gesture. The example's `sfx-cues.json` holds the prompts and `mix_sfx.py` places and mixes them. A synthesised track was rejected by the user on 2026-12-28 ("many small synthetic clicks"). What worked: short prompts that name mass and material ("heavy vault mechanism closing", "heavy steel plate set down on rubber feet"), two takes each, a model that hears audio as judge, then blind comparisons of whole mixes instead of scores. Put a quiet running bed under the assembly and a breath of silence before the power-on.

## 4. Look rules (from the approved example)
- **Render the full 9:16 frame**, not a square crop: parts must enter and leave through the real frame edges. Camera `sensor_fit = 'VERTICAL'`, `shift_y ≈ 0.125` so the object sits below the speaker's chin.
- **Ease and whizz** for every fly-in: `cubic-bezier(0.9, 0, 0.1, 1)`, baked one key per frame; stagger arrivals so each part lands on its own beat (Transformers-style assembly).
- **Light black objects from above and the sides**: a top key hidden from glossy rays (`visible_glossy = False`, or it shows as a white card in glass and gloss) plus thin side strips. A large softbox near the camera axis turns black plastic grey.
- **Glass and gloss** need something to reflect: an HDRI at low strength (0.35) for reflections, the area lights for shape.
- **Moving parts read in motion**: fans at ~0.37 rev/frame with a spin-up, never near 0.5 or 1 rev/frame (they freeze or turn backwards on video); motion blur shutter 0.5.
- **Clear the frame for a close-up**: parts that leave for a close-up go far off (≥ 1.4 m), not just aside — at 9:16 they otherwise cover the face.
- A close-up gets a shallow depth of field (f/2.8) focused on the subject; one label on screen names it (in the composition, not in the render).

## 5. Real products, modelled from photos
**The bar is the real product, one to one**: every visible part, print, connector and light where the real one has it. This is the user's standing request (2026-12-28). Find photos, manuals and teardowns first, measure, and compare the render with the photo side by side before showing it. When a detail cannot be known, say which one and why; never pass an invention off as measured.

What moved the second edition of the example from "3D model" to "photo":
- **Read positions off a photo.** Take one straight front view, find one known length in it (a PCIe x16 edge is 89 mm, a mATX board 244 mm) and write a function from photo pixels to metres. Place every part with it. Manuals give the layout of a motherboard. Photos are for measuring: do not commit them and do not use them as textures.
- **Draw circuit boards as three masks** (copper under the mask, silkscreen, bare metal) at 0.06 to 0.08 mm per pixel, from the same component list that places the geometry. Tracks lift the surface a few microns, pads are metal, the cut edge shows the fibre. Small parts crowd around the chips they serve; spread evenly they look like noise. Test every part against the board outline.
- **Measure a board instead of filling it.** A sharp straight-on teardown photo (4,000 px or more) holds the small parts too. Terminals are bright and warm, the print is bright and blue: separate them by red minus blue, join terminals into parts by distance and by their long side, trace the print as contours, and follow faint tracks as the cheapest path along a ridge filter. Draw the result over the photo and look before using it. Store coordinates, never pixels. The example's card went from invented to recognisable this way (`trinity_pcb.json`). Say what stayed approximate: hidden sides, inner layers.
- **Every edge gets a real bevel, every black its own roughness**: moulded grain, cast grain, brushed or spun metal, plus a large soft noise in the roughness. Eleven blacks with one shader read as CG.
- **Marks are vector contours** cut from the logo or traced from the part. Use them only to identify a product the user really has, say in the README that they belong to their owners, and keep them out of anything that could look like an endorsement.
- **Lights behave like the product's.** Find which zones of the part are lit, in which order they start and what they do afterwards, from photos in the dark and reviews. A graphics card with a glowing name that is only printed on the real one is wrong, however good it looks. Dim the studio for that moment, or the key light washes the LEDs out.
- **An empty wall is a missing part.** A real case fills its walls with fan mounts, a cable bar, tie points, drive trays and stamped relief. If a large flat area remains, look at the photo again.
- **Cables end in the right header.** Model each socket with open cells, give each plug a housing that stops at the socket's face, and let the cable grow along its path carrying the plug (`bevel_factor_end` plus the same arc length for the plug).
- **Nothing passes through anything.** Run `clash.py` on the assembled frame and on every third or fourth frame of the assembly. Give each moving root a `part` property and declare the pairs that are meant to touch. A tube that looks fine from the camera crossed the memory sticks until this test existed.
- **Look for parts that appear from nowhere.** Compare each frame with the one before: the mean change of picture and alpha, against the median of its neighbours. Every spike must be a part flying in. A pump and one screw hung in the air for 16 frames because they inherited the visibility of the board they are parented to; stills had missed it. The same scan finds empty frames between two beats.
- **Look for one-frame faults** with `flicker.py` on the finished film. Two frames of 660 came out without the board's small parts and print (Cycles with persistent data on). The user saw the blink; the motion scan had not. Render such frames again, each in its own process with persistent data off.
- **Parts start outside the picture**, never at a visible offset: with ease and whizz they would hang in the air, already visible, before they move. Add a last push of about nine frames along the axis of the seat.
- Smooth joined moves with a gaussian over time (sigma 1.5 to 2 frames) on the camera and the hero part.

## 6. Light, glass and energy
- **A glass case goes dark inside**: with caustics off, refracting panes block every lamp. Mix the glass with a Transparent shader for shadow and diffuse rays.
- **What makes a glass case look real**: a light smoke in the pane, a green polished edge, a black ceramic print round the border that hides the steel, corner screws, and one soft diagonal gleam. Inside, stamped relief, honeycomb fan mounts, tie points and slotted vents; one even satin tone on the steel. Large smooth noise in the roughness of a big flat panel reads as dirt.
- Lamps inside a glass case also need `visible_transmission = False`; `visible_camera` alone leaves them visible through the pane.
- Soft boxes with a brightness that falls off at the edges (Geometry > Parametric in the light's nodes) give black plastic a gradient. Fade the boxes that show as white bands once a flat pane faces the camera, and use a fill that is hidden from glossy rays.
- **Dim the studio while the machine wakes up**, then bring it back: the LEDs carry the moment. Give each fan a small lamp in the colour its LEDs have at that frame, so the light reaches the tray and the card.
- **Current** is an emission wave: along a cable by its UV, across a board by distance from the connector times the copper mask. Let only one track in six carry it. Bolts are midpoint-displaced curves, replaced every two frames.
- **Moving air** is a short dash travelling along a helix. Long visible curves read as loose hairs.
- **Glow last, with alpha**: a glare node leaves the alpha alone, so the halo stops at the object's edge. `finish.py` adds it to picture and alpha.

## 7. Render settings (Cycles)
| Setting | Value | Why |
|---|---|---|
| Resolution | 1080×1920 (preview 540×960) | the reel's frame |
| Film | transparent, transparent glass | overlay on the take |
| Sampling | adaptive, threshold 0.03, max 384 | measured on the example: clean at 1080p with denoising |
| Denoiser | OpenImageDenoise | runs on the GPU |
| Clamp indirect / filter glossy | 3 / 1.0 | removes fireflies from glossy bounces |
| Motion blur | shutter 0.5 | real-camera blur on fast moves |
| Persistent data | on | faster frames after the first |
| Colour | AgX, Medium High Contrast | filmic highlights on metal and LEDs |

Times measured on the second edition (1080×1920, about 1,350 objects, adaptive 0.02 to 0.03): an RTX 3090 with OptiX took 2 to 6 s/frame, a MacBook M5 with Metal 4 to 16 s/frame (median 9) at 224 samples while other jobs ran on it. Both together finished 660 frames in 34 minutes, one from the first frame up and the other from the last frame down. The first edition, a much simpler scene at 384 samples, took 3.9 s/frame on the 3090. Time one frame of your own scene on each machine before choosing.

## 8. Delivery
- The composite reel (as any edit) plus the transparent master `overlay.mov` and its `sfx.wav`, so the user can reuse the b-roll over a new take.
- Keep the scene script, the audio plan and the master in the engine workspace: `$CLIDEO_ENGINE/public/clideo/broll3d/<name>/` (masters) and the reel folder (scripts).
- Report the GPU, time per frame and total, and that the models are procedural (no brand marks) or which marks and downloaded models were used and their licences.
