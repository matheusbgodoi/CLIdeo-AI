[CLIdeo AI](../../README.md) · [All guides](README.md)

# Direct a production with CLIdeo

Start with the result you want. You can ask for a single sound, a shoot plan or an entire film. The agent chooses one guide. The same guide is available as Markdown or through the CLI. Reading a guide launches no render, model or paid service.

| Ask for | Mode | First artifact |
|---|---|---|
| “I'm filming a repair lesson tomorrow. Give me the script, lens positions and inserts.” | [brief](../../skills/clideo/references/studio-brief.md) | Spoken script and coverage by setup |
| “Cut my two cameras. Keep the moment the fix fails.” | [edit](../../skills/clideo/references/studio-edit.md) | Source selects, sync offsets, cut rationale |
| “Draw a hinge that fits this corner during the explanation.” | [asset](../../skills/clideo/references/studio-asset.md) | Timed plate or transparent panel |
| “Make a hand-drawn film about a kite afraid of heights.” | [film-2d](../../skills/clideo/references/studio-film-2d.md) | Silhouettes, storyboard and timed animatic |
| “Direct a 3D short about an apprentice moon keeper.” | [film-3d](../../skills/clideo/references/studio-film-3d.md) | Continuity ledger and blocked camera |
| “Show the product solving this problem in a launch film.” | [create](../../skills/clideo/references/studio-create.md) | Claims and proof, voice and picture plan |
| “Write a new score around my sound of a latch closing.” | [score](../../skills/clideo/references/studio-score.md) | Original parts from recorded instruments, stems and a master (`clideo score`) |
| “Design the latch and a room heard from outside.” | [sound](../../skills/clideo/references/studio-sound.md) | Foley layers and cue sheet |
| “Put a halo behind the prop, occluded by the fingers.” | [vfx](../../skills/clideo/references/studio-vfx.md) | Tracked test composite |
| “Keep this face connected to the practical light.” | [color](../../skills/clideo/references/studio-color.md) | Matched A/B frames through the output transform |

A mixed production has one owner for time. A presenter edit can borrow a 3D insert. A drawn film can use a recorded voice. Decide which timeline receives the render before choosing the tool.

## Try the miniature

[![First, alignment and last frames of the original orrery study](../images/studio-review.jpg)](../videos/orrery.mp4)

[Watch the two-second silent study](../videos/orrery.mp4) · [Blender source](../../skills/clideo/examples/studio/orrery.py) · [Shot clock](../../skills/clideo/examples/studio/timeline.json) · [Audit](../../skills/clideo/examples/studio/checks.json)

A green enamel moon crosses a warm disc. A cool edge separates brass from the wall. The study demonstrates lighting, camera timing and review. It uses procedural geometry and modest preview samples. It contains no third-party characters, commercial plug-ins or production footage.

From the repository root, with Blender on PATH, FFmpeg and the CLIdeo Python environment available, use a fresh destination.

```sh
E=skills/clideo/examples/studio
node bin/clideo.mjs studio plan "$E/timeline.json"
blender -b --factory-startup --python-exit-code 1 -P "$E/orrery.py" -- /tmp/orrery
node bin/clideo.mjs studio audit /tmp/orrery/study.blend "$E/checks.json"
blender -b --factory-startup /tmp/orrery/study.blend -a
ffmpeg -framerate 24 -start_number 1 -i /tmp/orrery/study_%04d.png \
  -vf 'scale=out_color_matrix=bt709,format=yuv420p' -colorspace bt709 \
  -color_primaries bt709 -color_trc iec61966-2-1 -c:v libx264 -crf 15 -movflags +faststart /tmp/orrery/study.mp4
node bin/clideo.mjs studio sheet /tmp/orrery/study.mp4 0,23,47 /tmp/orrery/proof.jpg
```

Blender frame 24 maps to video frame 23 in this scene. For an optional sound test, synthesize a short effect and place it on that cue. Adjust the attack marker in a working timeline after listening to the waveform.

```sh
node bin/clideo.mjs sfx pop /tmp/orrery/tick.wav --seed 3
echo '[{"cue":"detent","file":"tick.wav","db":-9}]' > /tmp/orrery/track.json
node bin/clideo.mjs studio stem "$E/timeline.json" /tmp/orrery/track.json /tmp/orrery/effects.wav
```

## Scale to a film

- [Story and camera](../../skills/clideo/references/studio-direction.md) · [Flow and Three.js](../../skills/clideo/references/studio-design.md) · [Long takes and multicam](../../skills/clideo/references/studio-editing.md)
- [Which add-on, when and how](../../skills/clideo/references/studio-plugins.md) · [Character and cloth passes](../../skills/clideo/references/studio-acting.md) · [Dialogue and lips](../../skills/clideo/references/studio-voice.md)
- [Sample performance](../../skills/clideo/references/studio-sampler.md) · [Timeline and JSON contracts](../../skills/clideo/references/studio-clock.md) · [Mac, Windows, cloud and Resolve](../../skills/clideo/references/studio-render.md)
- [Agent choices and evidence](../studio-research.md) · [CLI](cli.md)

## Boundaries

Plan and queue are offline JSON tools. Queue proposes work for hosts you measured. The audit measures nominated markers, rotation steps and mesh intersections in saved Blender scenes. It cannot certify acting or detect every possible collision. The sampler plays authored parts from your own recordings. Flow, voice services, DAWs, third-party add-ons, Cascadeur, Resolve and GPU workers are optional external workflows. Bring the licenses and integrations that apply to your project. Keep private profiles, media, bank contents and network credentials outside the repository.
