# Sound design · event, space, mix

Begin with the placed dialogue or picture clock. Listen with the screen hidden. Describe the distance, materials and offscreen causes you can infer. Mark where removing an effect makes a gesture clearer. For original music use studio-score.md (`clideo score`). For speech and lip sync use studio-voice.md (`clideo lips`).

## Make new sounds

1. Keep separate tracks for room, action, character, technology and transitions. Create a spotting row with event ID, shot revision, local frame, surface, direction, distance, onset or peak, tail and license. In a moving effect, anchor each change to the **visible frontier**. For frost crossing a branch, place brittle ticks where it reaches each twig, then a broader crack at the bend.
2. Record isolated Foley or search the authorized library (`clideo sfxlib find "wood"`). For synthesis use `clideo sfx impact body.wav --dur 0.4 --seed 7`, pop or whoosh. For a licensed generator use sfx-design.md and check spend first. Vary one parameter per audition and retain the seed and source.
3. Separate the fast identifying attack, mass and room tail. For a latch try metal contact over a damped wooden knock, then the room response. Remove redundant low end before stacking. Tune resonances against the score where intentional. Choose perspective by camera distance, direct/reflected ratio and occlusion. Preserve a continuous room across edits.
4. Align the audible attack or whoosh peak to the event, accounting for lead-in. Use `clideo studio stem` per studio-clock.md for timed layers or sfx.md for reusable catalog cues. Trim overlapping tails deliberately. Check every cue against picture again after a rebuild, in both directions. A deleted flash must retire its sound.

## Mix and listen

Set dialogue first, then room, story-critical effects, score and decoration. For the house mix keep the bed constant. Make space with arrangement, rests, register, filtering and individual competing sounds. Avoid automatic pumping or applying a second gain ride to a premixed score. Listen across quiet joins for hiss, gate chatter, room jumps and lost breaths. A true-peak limiter cannot repair an overloaded input.

When the score comes from `clideo score`, its `speech` windows already make room (at most 3 dB, slow), and its stems let you lower one instrument instead of the whole band. Its percussion and the effects share a role: decide per scene who has the hit. For a tuned effect look up the key in `score.json`.

Print dialogue, music, effects and shared returns with matching start, duration and sample rate. Compare their sum before master processing. Check a phone, mono and headphones at matched loudness. Inspect the **decoded** delivery AAC with `ffmpeg -hide_banner -i final.mp4 -af ebur128=peak=true -f null -`. Use audio.md for house social targets. Preserve an agreed film or broadcaster spec. For a container-only change rewrap compatible streams once with `-c copy -movflags +faststart`. Recheck sync and peaks. A second lossy encode can overshoot.
