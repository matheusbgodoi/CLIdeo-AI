# Design studies and editable assets

For PNG parallax and a 24 fps WebGL preview follow studio-three.md.

## Flow

Use an authorized account and the installed gflow-cli skill, if available. Inspect `gflow capabilities` and the specific command's help. Confirm current cost, upload rights and output license before generating. Keep profiles private. If owner verification appears, pause that action. Work on blocking locally.

1. Write design invariants, silhouette, proportion, material scale, palette roles, lens height, key side, expression, negative space and what can vary. Request a single neutral full-body view on a plain field. Example with the locally observed CLI syntax, subject to version checks.
   ```sh
   gflow image t2i "Original wind-up ceramic beetle, three-quarter view, indigo glaze, brass feet, one soft window left, neutral seamless floor" --aspect 16:9
   gflow image i2i --help
   gflow video i2v --help
   ```
2. Choose a design, then use that same approved reference for front, side, back, hand/prop scale, material chips and emotion extremes. Check invariants side by side. Resolve impossible views before modeling. Track prompt, source rights, selected output and rejected changes. Keep concept art distinct from a rendered frame.
3. Rebuild a deformable character with real topology or layered drawings. For textures remove baked light, match scale and check seams under a moving light. For a standalone background clip, inspect every join, identity change and unwanted text. Keep factual screens authentic.

## Three.js scout

Use the engine's pinned `three` in an isolated project. A scout answers camera and blocking questions cheaply. Use metres, a named root for each actor, a ground grid, placeholders at eye and grip height, and the target aspect. Match vertical FOV to the active gate. Record the camera transform, target, focal length, sensor, near/far and frame. Blender uses Z-up and Three.js defaults to Y-up. Export a calibrated test with a labelled axis, a scale cube and a tracked eyeline before transferring cameras.

Drive a pure frame function from the composition's local frame or the HyperFrames `hf-seek` event (studio-motion.md). Await textures and fonts before frame zero. Fix the seed, canvas dimensions and pixel ratio. Seek an AnimationMixer with `mixer.setTime(frame / fps)` at unit time scale. Restore base transforms before procedural offsets. Bake stateful simulations first. Render the same frame after two different seek orders and compare. Reject drift or missing resources.

Use a separate canvas for 2D overlays. Check alpha on coloured backgrounds and one colour conversion at display. Move to Blender for cloth, hair, body contacts or complex indirect light. A Three.js final is viable when deterministic playback at target resolution satisfies the brief. Retain the editable scene, renderer version and asset licenses.
