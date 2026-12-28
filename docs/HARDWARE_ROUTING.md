# Hardware routing

[Studio](guide/studio.md) · [Reproduce the visual tests](guide/stylized.md) · [Portable decision guide](../skills/clideo/references/studio-hardware.md)

Use the smallest available host that can deliver the approved shot. A host already committed to production is unavailable. The studies create new folders and launch separate processes. CLIdeo does not open a remote session, buy capacity or alter a running project.

## Local measurements · 28 Dec 2026

MacBook Pro, Apple M5, 24 GiB unified memory. Original synthetic scenes, 640×360, 24 fps. Blender 5.2.2 LTS, factory startup, three CPU threads, BLENDER_EEVEE, eight render samples, Standard, RGBA PNG output. Three.js figures in this first table came from a Playwright capture, ANGLE Metal on Apple M5. The renderer has since moved to HyperFrames with identical pictures (next table). One sequential timed run per entry with dependencies installed and shaders previously exercised. Times are observed wall seconds from `/usr/bin/time -l`, including process startup and scene construction. Wall times vary. No sustained throughput, energy or cold-start guarantee.

| Same camera and planes, 24 frames | To PNG sequence | Extra H.264 encode | Typical frame after first |
|---|---:|---:|---:|
| [Three.js, particles and optics](videos/studio-three.mp4) | 1.37 s **including MP4** | included | 11 ms |
| [EEVEE, plates](videos/studio-plates.mp4) | 2.82 s | 0.09 s | 92 ms |
| [EEVEE, tram, GP and compositor](videos/studio-anime.mp4) | 3.28 s | 0.12 s | 105 ms |
| EEVEE, same with keyed Defocus | 3.43 s | 0.11 s | 106 ms|

Typical frame is the median of report.json renderSeconds excluding the first. The Three.js figure includes GPU readback, PNG transfer and write. Its internal FFmpeg interval was 98 ms. The browser starts separately on each invocation. The plate control omits the tram, drawing and compositor. The WebGL variant has moving dust, softer edges and visible grain. The GP version has outlines and held animation. Compare cloud edges and the relative travel of the nearest pine and far ridge. These are different looks, with a common camera problem. This test cannot rank renderers on a fully rigged character or a 4K master.

### HyperFrames 0.10.79 on the same Mac

| Job | Wall seconds |
|---|---:|
| Kinetic type and three registry blocks, 1920×1080, 240 frames to MP4, one worker / four | 4.5 / 3.8 |
| The parallax scene, 640×360, 24 frames: HyperFrames / Playwright capture | 1.7 / 1.05 |
| The parallax scene, 1920×1080, 96 frames: HyperFrames one worker / four / Playwright capture | 5.1 / 4.2 / 9.9 |
| Caption track, 1080×1920, 201 frames to MP4: `clideo render` / Remotion 4.0.484 | 4.3 / 3.4 |

Short clips pay the browser start. Larger pictures and longer clips gain from it. The caption figure includes the discovery pass and the bundle.

### Paint, character and motion without a rig

Same M5, 640×640, six frames each, one study at a time, no other Blender running. Cycles ran on Metal with adaptive sampling, up to 32 samples (48 for the character).

| Study | Engine | Build and bakes | Typical frame after first | Whole command, 6 frames |
|---|---|---:|---:|---:|
| `style painterly` | Cycles, AgX | 4.5 s | 1.7 s | 15.5 s |
| `style brush-normal`, strokes baked at 1024 px | Cycles, AgX | 2.2 s | 1.5 s | 12.0 s |
| `style character`, 11,858 strands | Cycles, AgX | 2.8 s | 2.0 s | 15.7 s |
| `style voronoi` | EEVEE, Standard | 0.1 s | 0.86 s | 6.0 s |
| `style organic` | EEVEE, Standard | 0.4 s | 0.27 s | 2.5 s |

**When the Mac is enough.** Scale the typical frame by pixels and frames. A ten-second character turntable (240 frames) comes to about 40 minutes at 1080p and 2.7 hours at 4K. The Voronoi scene at 1080p takes about 17 minutes. These are linear projections from the table, not timed renders, and real scenes with more hair, bounces or samples cost more. Keep EEVEE looks, look development, bakes up to 1024 px and Cycles shots that finish within your review window on the Mac.

**When to try the RTX 3090.** Move a Cycles shot when the projection runs past the time you have, when a groom or texture set presses on the shared 24 GB, or when the Mac has to stay free for editing. Send the packed scene with its baked maps, never a half-finished cache. Time the same three frames there first. No 3090 time has been measured for these studies.

| Other local jobs | Frames | Wall seconds |
|---|---:|---:|
| [Pastel glass](videos/studio-pastel.mp4) | 24 | 2.86 |
| Contact and spin study | 24 | 2.07 |
| Fire / comic / waterfall / explosion | 24 each | 2.25 / 2.27 / 3.17 / 2.58 |
| Smoke / impact / slash | 24 each | 2.66 / 2.13 / 2.17 |
| Quick Liquid mesh bake and selected Alembic export | 12 | 12.55 |
| Fresh process importing ABC and shading liquid | 12 | 1.42 |
| Cycles Metal orrery, half resolution, four samples | one | 2.84 |
| Cycles Metal fire / impact / slash, 320×180, four samples | one each | 3.42 / 3.37 / 2.91 |

Metal checks enabled the M5 GPU alone and disabled denoising. They exercise compatibility at frame 8. They do not establish final sample budgets. The fluid test used a 100-cell maximum domain resolution, mesh enabled and particle radius 1. The reimported mesh had 11,716 / 13,790 / 60,866 vertices at frames 1 / 6 / 12 in one run. Exact counts can vary. The regression checks for a real, changing surface. A blank final liquid image is expected after shader dissolution.

## Dispatch decisions

| Work | Default host | Trigger and fallback |
|---|---|---|
| Preproduction, FFmpeg, Python validators, sampler, stems, HyperFrames previews | Mac, locally exercised | Keep local for quick revisions. If a source codec fails, verify stream interpretation and make a proxy with frame mapping. Keep masters intact. |
| Three.js UI / parallax | Mac, locally exercised | Check the GPU string. If WebGL2 fails, fix the headless runtime or use EEVEE plates. |
| GP / Line Art, pastel and stylized effects | Mac, locally exercised | Render Shader to RGB passes in EEVEE with alpha. Composite over Cycles. Use identical hardware and versions for contiguous shots if the look changes. |
| Resolve Studio MCP, Faceit, Animation Layers | Mac where installed, licensed and compatible | Inspect the actual bridge, edition and add-on API in a disposable project. Use a manual timeline exchange or baked controls if missing. No live application or paid add-on tested here. |
| Light Cycles | Mac, Metal exercised | Test a difficult and typical frame at output size. Preserve the approved samples, passes and denoise settings. |
| Heavy Cycles final | RTX 3090 via OptiX preferred if it wins a matched trial | OptiX requires the NVIDIA path. Cycles also runs on Metal or CPU. Test fit, noise, transfer time and frame parity. Fall back to local or approved workers when the PC is busy. |
| Mantaflow / Alembic | Small jobs local | Move the whole bake to a free CPU / memory / disk-rich host if memory pressure, swapping, scratch space or predicted deadline requires it. CUDA is not a requirement for this recipe. Test the proposed Windows machine first. Keep one cache writer. |
| Cascadeur 2026 and existing CEB | Designated Windows machine for this installation | Require a verified local bridge handshake on port 8765 and the intended project. Do not bind publicly. If absent, stage FBX with axes, units and frame handles for manual exchange. |
| NVIDIA Audio2Face-3D, CUDA-only image-to-3D or ComfyUI graph | Configured RTX 3090 host or an approved compatible NVIDIA worker | Verify exact model, memory, driver, licences and in-use devices. A CUDA-only node blocks the Mac path. A portable ComfyUI graph may have other backends. Keep timed phonemes or a proxy mesh locally when blocked. |
| Portable long renders | Authorized Google workers if needed | Only for cleared workloads. Verify costs, region, runtime, dependencies, data access, and a matching seam frame. Bake dependencies that cannot run remotely. Never ship paid add-ons without rights. |

No Windows, Google, CUDA or remote-worker times were measured. A forced host choice above comes from a specific installed service or backend. Recheck the configuration before acting.

## Before handing off

1. Measure the same representative frames with the same scene revision, OCIO, seeds, device backend, resolution, samples, passes and asset paths. Check RAM, GPU memory, scratch headroom and current jobs.
2. Compare local finish with remote queue + transfer + load + bake + remaining frames × representative seconds per frame + download + QA. Use [the offline planner](../skills/clideo/references/studio-clock.md) only for available nodes. Include non-render costs separately.
3. For an authorized SSH job use an existing private host alias. Verify identity and free capacity, submit only a versioned portable package and assign disjoint ranges. Keep simulations sequential until baked. Follow [render review](../skills/clideo/references/studio-render.md). Resume from verified frames, never file existence alone.
