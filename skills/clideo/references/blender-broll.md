# 3D b-roll in Blender

Realistic 3D b-roll — a product, a device, hardware exploding and assembling — rendered in Blender Cycles with a transparent background, then laid over the speaker's take. Everything is modelled and animated from a Python script, so a change is a code edit and a re-render. Approved example: `examples/blender-broll/servidor-ia-local/` (an RTX 3090 explodes, the VRAM close-up, the PC assembles and turns; approved by the user 2026-11-03).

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
- Set the render settings in the script (§5); `clideo` adds only the GPU choice and resumable frames.
- Units metres, real dimensions; Z up. Scenes start from `examples/blender-broll/starter.py` (a block with an ease-and-whizz entrance, the lights and settings of the approved example) or from the example itself.
- Models: built from primitives, bevels, booleans and procedural materials. Downloaded models are allowed when their licence permits it (record it in the example's README); never commit them.

## 3. Workflow
1. **Story on the line.** One beat per idea of the speech: what enters, what the close-up proves, what closes. Count frames at 30 fps; keep b-roll moves on the beats of the line.
2. **Preview stills** — `clideo blender render scene.py prev/ --preview --frames 20,60,175,275,380` → composite each over the take at its time (`clideo blender comp`, or a still overlay) and look at a contact sheet: face never covered, parts enter through the frame edges, black reads as black.
3. **Full render** — `clideo blender render scene.py frames/` (blocks until done; agents run it in the background). `--resume` continues an interrupted render (frames already written are kept).
4. **Transparent master** — `clideo blender encode frames/ overlay.mov [--audio sfx.wav]`: ProRes 4444 with alpha; it prints the alpha range of the middle frame (min < max = transparency present).
5. **Over the take** — `clideo blender comp take.mp4 overlay.mov comp.mov --at S [--audio sfx.wav] [--keep-audio]`; labels and captions go in the reel's composition as usual. Then `clideo mix`/`clideo finalize`.
6. **Sound** — SFX from the user's library on the picture events (whoosh on each fly-in, click on each seat, a riser into the close-up, an impact on power-on): an audio plan for `clideo mix` (sfx.md §4), like the example's `audio-plan.json`.

## 4. Look rules (from the approved example)
- **Render the full 9:16 frame**, not a square crop: parts must enter and leave through the real frame edges. Camera `sensor_fit = 'VERTICAL'`, `shift_y ≈ 0.125` so the object sits below the speaker's chin.
- **Ease and whizz** for every fly-in: `cubic-bezier(0.9, 0, 0.1, 1)`, baked one key per frame; stagger arrivals so each part lands on its own beat (Transformers-style assembly).
- **Light black objects from above and the sides**: a top key hidden from glossy rays (`visible_glossy = False`, or it shows as a white card in glass and gloss) plus thin side strips. A large softbox near the camera axis turns black plastic grey.
- **Glass and gloss** need something to reflect: an HDRI at low strength (0.35) for reflections, the area lights for shape.
- **Moving parts read in motion**: fans at ~0.37 rev/frame with a spin-up, never near 0.5 or 1 rev/frame (they freeze or turn backwards on video); motion blur shutter 0.5.
- **Clear the frame for a close-up**: parts that leave for a close-up go far off (≥ 1.4 m), not just aside — at 9:16 they otherwise cover the face.
- A close-up gets a shallow depth of field (f/2.8) focused on the subject; one label on screen names it (in the composition, not in the render).

## 5. Render settings (Cycles)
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

Times measured on the example (540 frames, 1080×1920, ~120 objects): an RTX 3090 with OptiX ≈ 3.9 s/frame, 35 min in all; a MacBook M5 (Metal) was ≈ 7.4× slower on a benchmark scene — fine for previews and short clips, slow for a long final. Render on the strongest GPU you have.

## 6. Delivery
- The composite reel (as any edit) plus the transparent master `overlay.mov` and its `sfx.wav`, so the user can reuse the b-roll over a new take.
- Keep the scene script, the audio plan and the master in the engine workspace: `$CLIDEO_ENGINE/public/clideo/broll3d/<name>/` (masters) and the reel folder (scripts).
- Report the GPU, time per frame and total, and that the models are procedural (no brand marks) or which downloaded models were used and their licences.
