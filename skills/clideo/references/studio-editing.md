# Editing long or mixed footage efficiently

## Ingest without losing the clock

```sh
ffprobe -v error -show_entries stream=index,codec_name,width,height,pix_fmt,r_frame_rate,avg_frame_rate,time_base,start_time,duration,color_space,color_transfer,color_primaries,color_range,sample_rate,channel_layout:stream_tags=rotate:stream_side_data=rotation -of json take.mov
ffprobe -v error -select_streams v:0 -read_intervals "%+10" -show_entries frame=best_effort_timestamp_time,duration_time -of csv take.mov
```

Inspect more intervals near joins and the end. Unequal nominal and average rates are clues. Confirm variable timestamps on decoded frames. Keep the original untouched. Catalog source ID, stream index, time base, starting timestamp, rotation, display aspect, audio offset and any missing frames. For a constant-rate edit keep a map from proxy frames to source presentation timestamps. Never convert VFR display indices to source time by assuming nominal fps.

For supported camera gyro footage, preserve original metadata, verify lens profile, sync motion against picture and compare horizon, crop, rolling shutter and corner wobble. Stabilize only where it helps. Check if in-camera stabilization already cropped the frame. Do not assume open gate or gyro support from a camera family name. Inspect the recorded mode. Normalize colour per studio-color.md.

## Offline decisions, online finish

1. Generate a proxy for selection. For constant-rate SDR review an example is `ffmpeg -i take.mov -map 0:v:0 -map '0:a:0?' -vf scale=-2:540 -c:v libx264 -preset veryfast -crf 22 -c:a pcm_s16le review.mov` (heuristic). Quote the optional map in shells with glob expansion. Preserve real timestamps and compare first and last sync. Use lower resolution only for decisions it can support.
2. Align cameras by slate, waveform or verified timecode. Measure residual at the head and tail. A fixed error calls for an offset. A growing error needs a measured drift correction in a derived track. Check middle and end after repair. Keep one dialogue spine. Avoid summing out-of-phase scratch mics.
3. Reuse the transcript with `clideo analyze review.mov review/ --words words.json --no-ocr` if clocks match. Use local vision only for indexing when installed. Keep long JSON on disk. Select by claim, performance, eyeline, gesture and proof. Maintain an edit list with source in/out timestamps, global frame range and reason. Every cut must survive an audio-only pass. Listen for clipped plosives and other speakers leaking into tails.
4. Let incoming sound motivate a J-cut. Carry an outgoing thought over a reaction with an L-cut. Hide an edit under useful proof, match action and keep room continuity. Keep an unhurried reaction where it changes meaning. For split screen place proof on the pointing side. Align new words to the placed voice.
5. Conform from originals. Trim video and audio at their own measured edges, reset timestamps and check offsets before concatenation. Stream copy alone may start on a keyframe. For frame-exact cuts decode and re-encode or use an NLE. Recheck captions after conform. Review adjacent frames around every cut, then inspect delivery at speed.

## Spend render time where it changes the result

Keep a cache key per stage from source digest, selected stream, cut, transform, settings, engine version and dependent assets. A font edit invalidates layout and visual renders. A new voice take invalidates alignment, captions, lips, effects and mix. Reuse identical transcriptions and plates.

For a Remotion change render just the suspect interval with `--frames=60-95 --scale=0.4 --muted` (example inclusive bounds). Preview the cropped high-detail region at full size. Benchmark concurrency on the same scene with warm and cold caches separated. Compare wall time, memory pressure, decoding errors and output parity. Pre-render stable costly layers. Keep deterministic components. The pinned workspace uses OffthreadVideo. Trial a different decoder in an isolated workspace on a real seek, alpha and sync test before changing it.

For a verified SDR Rec.709 path explicitly test `--color-space=bt709` on the pinned Remotion CLI. Probe the encoded output and compare known patches, skin, black level and ramp. A matrix tag alone does not establish transfer or primaries. Prefer a single final lossy encode where possible. Check the delivery after uploading only if upload was authorized.
