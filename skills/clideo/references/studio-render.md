# Render and finish · portable Blender shots

## Freeze inputs

One build manifest per revision. Include source and cache digests, Blender build, enabled features, texture and font versions, linked assets, fps fraction, frame origin, shutter, lens, OCIO, denoiser, seed, resolution, passes, device, destination and a unique output prefix. Record every manual correction as a repeatable post step. A different setting gets a new output path. A reused filename can silently show an old result.

On a clean worker reopen with no missing dependencies. Bake simulations, hair and constraint results for the whole interval including preroll. Use relative paths or pack permitted data. Keep licensed extensions and models on authorized hosts. No credentials or private paths in the scene or manifest.

## Benchmark the difficult frames

Use a fast preview for blocking. Then sample the actual final engine at first, action, last and the hardest hair, contact or glass frames. Render adjacent frames to reveal denoise crawling. Measure scene load, seconds per frame, peak memory, disk and transfer. Test adaptive sampling and a higher reference. Compare at final resolution in motion under the intended grade.

A work-in-progress street test used 48 maximum samples with a 0.02 noise threshold for wides and 96 with 0.015 near hair. These were **shot-specific candidates**. Re-test on the current scene. Increase coverage where the final image still changes, inspect denoised and raw detail and spend on the bottleneck. Do not infer approval from a sample count.

## Assign workers

- **Mac / Metal** for layout, shader and camera proofs, edit, QC or compatible finals. Check actually selected device and available memory in render logs.
- **Windows / RTX 3090 / OptiX** for suitable heavy geometry, simulations and Cycles. Verify VRAM and competing jobs. Keep an active artist or other GPU workload undisturbed. A lens add-on working here may fail on Metal.
- **Google GPU worker** such as an authorized Colab runtime for independent portable shots. Confirm account, runtime terms, data permissions, quota, costs, retention and stop condition before sending anything. Keep build artifacts locally recoverable. Treat a session as interruptible.

Use one small parity job per worker. Compare **the same frame** against the reference machine before dispatching more. Check transform, texture paths, hair, light groups, sample metadata, IDs, orientation and decoded image differences in linear and display space. Investigate visible drift. Do not mix two revisions in a held drawing or split a live simulation across nodes.

Use `clideo studio queue` per studio-clock.md. Keep host mappings outside the repo. Transfer only approved packages through the existing private transport. For a trusted baked scene with output settings and GPU preferences already validated on the worker, run locally on that worker, with the actual inclusive scene range.

```sh
blender -b shot.blend -o //out/rev07/shot_#### -s 1 -e 48 -a
```

For a single approved frame replace the range and animation flag with `-f 24`. This example inherits the scene format and device setup. Inspect the logs. Use separate staging folders per job. Capture job ID, PID and heartbeat. Retry only failed ranges with a bounded policy. Monitor disk, spend and the first returned frame. Stop only owned jobs. Release paid resources when done.

## Return and conform

Prefer multilayer OpenEXR, half-float beauty when appropriate, lossless compression and full precision for data requiring it. Inspect actual channels including Cryptomatte metadata and IDs. Test a matte extraction before bulk rendering. Add denoise normal/albedo, depth, motion, light groups and AO only where a downstream operation needs them. Avoid multiplying AO into already occluded lighting. Reconstruct the beauty before changing light groups.

Decode every returned frame, verify dimensions, channels, build ID and exact inclusive range. Quarantine placeholders, wrong versions and unreadable data. Move checked images atomically into the accepted sequence. Record missing, duplicate and out-of-order frames. Compare adjacent-frame differences against each shot's median. Inspect freezes, jumps, cut boundaries and both pictures of a hold. Review through the show look at speed.

Grade per studio-color.md. Lay stems at a common sample origin. Check the final duration, cadence, join frames, audible sync and decoded peaks. Record separate states for received, technically checked, visually reviewed and explicitly approved. Only the last requires the viewer's acceptance. An unfinished film stays work in progress.
