# Motion · type, UI, charts and overlays in HTML

Use for kinetic titles, lower thirds, counters, interface states, logo moves and transparent overlays. Layered PNG depth is studio-three.md. Hand-drawn contour or stylized fire is anime or vfx-2d. Spoken captions stay on the CaptionTrack plan (captions.md).

1. Start from `templates/motion/` in the skill, or `clideo hyperframes init NAME --example blank --non-interactive`. One HTML file holds the design, the timing table and a `draw(t)`. The root names size and duration in `data-*` attributes. Keep fonts and pictures beside it.
2. Draw only from the time in the `hf-seek` event. No requestAnimationFrame, timers, Date or unseeded random. Pass async work to `event.detail.waitUntil(promise)` and load assets under `window.__hf.buildReady`. Register `window.__timelines.main` after the build, otherwise capture waits 45 seconds before it starts.
3. Ready-made parts: `clideo hyperframes catalog --query "lower third"` then `add NAME`. This downloads from the public registry. Read the block before use: most load GSAP from a CDN, whose licence is GreenSock's own, and carry placeholder copy. Save GSAP locally for offline work. Replace names, colours and type. A block with dark ink needs a light ground.
4. `clideo hyperframes check DIR` finds runtime errors, overflow and low contrast at sampled times. Then look: `clideo hyperframes snapshot DIR --at 0,0.6,2`. The first frame is the thumbnail.
5. Render by destination:

| Destination | Command | Alpha |
|---|---|---|
| Finished clip | `clideo hyperframes render DIR --fps 24 -o out.mp4` | no |
| DaVinci Resolve or any editor | `clideo hyperframes render DIR --fps 24 --format mov -o over.mov` | ProRes 4444, 12 bit |
| Blender, Nuke or exact QA | `clideo hyperframes render DIR --fps 24 --format png-sequence -o frames` | straight RGBA |
| Browser or a CLIdeo composition | `clideo hyperframes render DIR --fps 24 --format webm -o over.webm` | VP9 |

For a transparent file leave `html, body` and the root without a background. Test it over white, black and the real plate. In FFmpeg read VP9 alpha with `-c:v libvpx-vp9` before `-i`, or it looks opaque black. Set the import alpha mode to straight.

The wrapper turns off telemetry, update checks and the clipboard copy, and refuses cloud, share, publish, auth and billing commands. No account is needed.

## Evidence · Apple M5, 28 Dec 2026, HyperFrames 0.10.79

- 240 frames at 1920×1080, 24 fps, three registry blocks and kinetic type: 4.5 s with one worker, 3.8 s with four, warm. First run 13.7 s including the browser download.
- Same Three.js scene: every compared frame was identical to a Playwright capture. 640×360, 24 frames: 1.7 s against 1.05 s. 1920×1080, 96 frames: 5.1 s (one worker) or 4.2 s (four) against 9.9 s.
- A 0→100 % ramp, a 50 % square, a blurred disc and an empty corner kept their alpha within 2/255 in PNG, ProRes 4444 and VP9. DaVinci Resolve itself was not opened for this test.
- The caption track, Morph UI, Spot Ink and Golden Hour Anime compositions rendered through the new path and matched Remotion 4.0.484. Still captions were within 1/255. Moving type differs at subpixel edges. Canvas text can be a few pixels wider because the pinned Chrome is newer.
