[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Effects: 3D screen camera, typewriter and LUTs

Edit-ready b-roll rendered by the engine from a few lines of JSON, each with its own sound cues computed from the same
props, so every whoosh, marker and key strike lands on its frame. Agent reference:
[`broll-effects.md`](../../skills/clideo/references/broll-effects.md), [`lut.md`](../../skills/clideo/references/lut.md).

## 3D screen camera over a page capture

A capture of a real page lies on a plane in 3D: the camera tilts in, pushes, whips across with After Effects-style
"ease and wizz" curves (`expoOut`, `whizz`, `backOut`, `elasticOut`…) and settles; depth of field keeps the focus
sharp; highlights are drawn **on** the page — a marker swipe, an underline, a hand-drawn box or circle — so they tilt
with it.

<p align="center">
  <img src="../images/screen3d.gif" width="360" alt="A GitHub page tipped back in 3D swings up, the camera pushes onto the repo name and a marker highlights it, whips to the About text, two lines get highlighted, a tag is circled, the camera pulls back">
</p>
<p align="center"><sub>Rendered from <code>Screen3D</code> props (5.6 s, 1080×1080). With sound: <a href="../videos/screen3d-with-sound.mp4">screen3d-with-sound.mp4</a> — three whooshes on the camera moves, a marker sound on each highlight, a pop on the circle, all computed by <code>clideo broll-sfx</code>.</sub></p>

```bash
clideo capture https://github.com/<owner>/<repo> page.png
clideo render Screen3D page-props.json page-3d.mp4 --muted
clideo broll-sfx screen3d page-props.json --at 12.4 --plan audio-plan.json
```

Five presets (`tilt-in`, `push-in`, `flyover`, `orbit`, `throw`) or your own keys: what the camera looks at
(`fx`, `fy`), how close (`zoom`), the plane's rotation and the ease of each move.

## Typewriter titles

Words typed on paper: letters strike on a fixed grid like a real machine, each a little off its baseline and inked
unevenly; the carriage moves, the paper jolts on every key and feeds up on a return, and the text settles in the
centre. A marker, underline or strike-through can follow. One key sound per letter, the space bar on spaces, the bell
on the carriage return — from your own sound library when it has them.

<p align="center">
  <img src="../images/typewriter.gif" width="360" alt="'vídeo bom não / é sorte.' typed letter by letter on cream paper above a dark roller, then highlighted in red">
</p>
<p align="center"><sub>With sound: <a href="../videos/typewriter-with-sound.mp4">typewriter-with-sound.mp4</a> (22 key cues, a carriage return).</sub></p>

## LUTs: log conversion and looks

Your `.cube` packs stay in your folder; `clideo lut index` catalogues them as **log** (one per camera profile:
Apple Log, S-Log2/3, C-Log, D-Log, F-Log, N-Log, Samsung) or **normal** (a look over Rec.709 footage), so a look is
picked by name and, for log footage, by camera.

![Original take and the Venice, Warm and ArriBlue looks](../images/lut-looks.jpg)
<p align="center"><sub>Original · Venice · Warm · ArriBlue (normal LUTs on a Rec.709 take). The same take through an Apple Log LUT turns skin orange — a log LUT only belongs on log footage.</sub></p>

```bash
clideo lut index "<pack folder>"
clideo lut compare take.mov check.png --look Venice [--log apple]      # before | after
clideo lut apply take.mov graded.mp4 --look Venice --strength 0.8 [--log apple] [--prores]
```
