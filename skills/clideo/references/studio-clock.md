# One clock for cuts, Foley, mouths and render work

Run the following from the skill directory, using `node scripts/clideo.mjs` in place of `clideo` if needed. These are tool contracts. They do not change the existing caption spec or `clideo film` format.

```sh
clideo studio plan examples/studio/timeline.json > clock.json
clideo studio queue examples/studio/timeline.json fleet.json
clideo studio sheet preview.mp4 0,23,47 review.jpg
clideo studio stem examples/studio/timeline.json track.json effects.wav
clideo studio audit study.blend examples/studio/checks.json
```

## Timing

Timeline JSON has a positive integer fraction `fps` (e.g. [24000,1001]) and an ordered `shots` array. Each shot needs a unique `id`, positive `frames`, local zero-based `key` and optional `cues`. Each cue has a globally unique `id`, `kind` (music, voice, sfx, silence or vfx), local zero-based `frame` and optional `attack` in source samples. Use letters, digits, hyphens and underscores for IDs. Use new shot IDs for changed revisions.

Plan emits global zero-based inclusive ranges, sorted review frames, a 48 kHz clock, and absolute cue positions. A cue at display frame F hits at round(F × denominator × 48000 / numerator). Its file starts at that sample minus its attack offset. Compute from the origin on every retime to prevent accumulated rounding drift. Negative preroll fails. Silence and VFX entries are markers. A cut change moves downstream markers, but intra-shot changes require re-spotting. For Blender frame numbers add the scene origin to the local frame. For variable-rate sources conform by timestamps first.

## Proof

Sheet requires FFmpeg, Pillow and a fresh destination. Supply up to 12 display indices from the encoded video. Output is a labelled JPEG in ascending order. Pass exact neighbors on either side of a cut and the contact frame. The CLI decodes from the beginning for accuracy. Use a trimmed, frame-mapped proxy for long shots. Review strips are previews only.

## Stems

A track JSON is an array, for example `[{"cue":"detent","file":"foley/tap.wav","db":-9}]`. Use licensed or original mono/stereo PCM16 WAV files at 48000 Hz under the track folder. The same cue can layer several already aligned sounds. Give each different onset its own cue. Use the exact full file, including preroll and tail. No implicit truncation, time stretching, limiter or normalization. The command renders one stereo PCM16 stem up to ten minutes. It refuses missing cues, silent or excessive sample peaks and tails beyond picture. Supply a fresh output path. Keep high-resolution production sources and DAW masters separately. Measure true peak after the final encode.

## Scheduling

Example fleet file `{"nodes":{"local":8,"gpu":2.5},"completed":[]}`. Enter **measured seconds per frame** from equivalent tests. Only include available, approved nodes. For the current timeline explicitly list completed shot IDs after verifying all frames against the same build. Schedule largest shots first by earliest estimated finish. The JSON is an offline assignment proposal. There is no SSH, provisioning, budget check, automatic skip or dispatch. Reported seconds exclude transfer, queueing and scene load. Convert ranges before dispatch per studio-render.md.

## Blender audit

Use trusted, portable, baked scenes. Script auto-execution is disabled. Unbaked scripted drivers, unsaved work and missing add-ons invalidate the comparison. Checks JSON uses actual inclusive Blender frame numbers.

```json
{"first":1,"last":48,
 "contacts":[{"object":"HeelMarker","from":8,"to":20,"mm":4}],
 "joints":[{"object":"Rig","bone":"Forearm.L","degrees":35}],
 "pairs":[["Coat","Shirt"]]}
```

Set thresholds from the rig and approved motion. The example values are heuristics. A marker is an object origin in world space. Displacement from the first contact uses scene scale and assumes a fixed support. A joint uses parent-relative pose rotation, or local object rotation if bone is absent. The shortest rotational step is measured per frame. Each mesh pair counts intersecting evaluated surface pairs in world space with BVHTree. This misses full containment and near misses. Touching surfaces may flag. The report gives kind, zero-based check index, count of affected frames and worst frame/value. Hits and execution errors exit nonzero. An empty list only covers the specified measurements. Inspect between samples, anatomical limits and shutter blur separately.

For named Action curves, add optional arcs, smears or switches as described in [the curves guide](studio-curves.md). These structural checks exit nonzero on failure before evaluated marker sampling.
