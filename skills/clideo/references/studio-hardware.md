# Where to run a shot

Start on the Mac. Probe tools, sample frames and check current load before queuing work. Keep active renders, shared engines and private data isolated. The CLI never dispatches these studies.

- Local on the M5 with 24 GB in the synthetic tests: Blender 5.2.2 EEVEE pastel, GP, all eight VFX, short Mantaflow bake and Alembic round trip, light Cycles Metal, WebGL on ANGLE Metal, sample playback, Python checks and FFmpeg. For a quick calibration run `clideo style pastel test 1,12,24`.
- Local if installed and licensed: Resolve Studio automation through the configured bridge, Faceit, Animation Layers and compatible Blender tools. Verify the running build, permissions and a disposable project. Use the local host that owns the active application.
- The configured Windows PC is needed for its Cascadeur 2026 CEB session (local port 8765), NVIDIA Audio2Face-3D, OptiX and CUDA-only nodes in Image-to-3D or ComfyUI. Verify device, licences, bridge, idle capacity and authority. Never expose a port publicly. Missing access means a pending handoff. Keep the shot editable.
- Heavy fluid domains favour a machine with CPU, memory and scratch headroom. Keep one bake together. Transfer a verified Alembic rather than a partially populated cache. Heavy Cycles jobs favour OptiX when the scene fits and transfer plus queue plus render plus download beats local finish. Benchmark the same frames at final settings.
- Use approved Google workers only for portable shots and licensed content after explicit authorization and cost checks. Use studio-render.md and the offline queue planner. Match versions, passes, colour, seeds and a seam frame. Never dispatch over a running job.

See docs/HARDWARE_ROUTING.md in the repository for measured times and scope. No remote speedups are assumed.
