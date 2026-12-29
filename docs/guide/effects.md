[← CLIdeo AI](../../README.md) · [All guides](README.md)

# Effects: 3D screen camera, typewriter, 3D b-roll in Blender and LUTs

Edit-ready b-roll rendered by the engine from a few lines of JSON, each with its own sound cues computed from the same
props, so every whoosh, marker and key strike lands on its frame. Agent reference:
[`broll-effects.md`](../../skills/clideo/references/broll-effects.md), [`lut.md`](../../skills/clideo/references/lut.md), [`blender-broll.md`](../../skills/clideo/references/blender-broll.md).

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

Words typed on paper by a real machine. With the user's typewriter template (the After Effects opener by soundeleon), the
effect uses that template's own photographed typebar strikes, paper, ink texture and paper bail and matches its look
frame for frame — its geometry read from the template's own project file: where the machine sits, the print line, the
type size and tracking, the carriage, the line feed and the final slide. Every letter appears exactly where its typebar
meets the paper, on the impact frame; the carriage (paper, text and bail) then moves one column left, so the line grows
to the left; after the last letter the paper feeds a line and slides back so the text ends centred. The type size keeps
every letter inside the frame. One key sound per letter on its impact, the space bar on spaces, the bell at the end —
the template's own sounds through the SFX catalogue. 16:9 as the template, 9:16 for Reels (the machine scaled to a band
and slid sideways so the strike point sits where the text fits).

<p align="center">
  <img src="../images/typewriter.gif" width="420" alt="A typebar strikes for every letter of 'vídeo bom / não é sorte.' on warm grey paper, each letter appearing where the typebar hits, the photographed typewriter across the bottom">
</p>
<p align="center"><sub>With sound: <a href="../videos/typewriter-with-sound.mp4">typewriter-with-sound.mp4</a> (21 strikes, a carriage return, the bell; −14.2 LUFS, −2.9 dBTP).</sub></p>

```bash
clideo typewriter-pack "<the template's Assets folder>" --name typewriter-soundeleon   # once: a local pack, never shipped
clideo render Typewriter type.json type.mp4 --muted        # {"lines": [...], "pack": "clideo/packs/typewriter-soundeleon/pack.json"}
clideo broll-sfx typewriter type.json --plan audio-plan.json
```
Without a pack the same layout is drawn in code (paper noise, platen, type guide).

## 3D b-roll in Blender

Realistic hardware and product shots rendered in Blender Cycles with a transparent background and laid over your take:
a graphics card that explodes into its layers, a close-up of its memory chips, a PC that assembles itself part by part
and turns. Every model, light and move is written in a Python scene script, so a change is an edit and a re-render. It
renders on the best GPU of the machine it runs on (NVIDIA OptiX/CUDA, AMD HIP, Apple Metal) and needs nothing but
Blender; the studio HDRI comes from Poly Haven (CC0).

<p align="center">
  <img src="../images/blender-broll.gif" width="260" alt="An RTX 3090 explodes into its layers, the camera closes on the GPU die, a PC assembles cable by cable in a glass case, powers on and turns">
</p>
<p align="center"><img src="../images/blender-broll-strip.jpg" width="760" alt="Eight frames of the 3D b-roll, from the graphics card to the running PC"></p>
<p align="center"><sub>With sound: <a href="../videos/blender-broll-with-sound.mp4">blender-broll-with-sound.mp4</a> (22 s, 660 frames, 34 minutes on an RTX 3090 and a MacBook M5 together). The master is transparent; the backdrop here is only for the preview.</sub></p>

The example is a real build, modelled from photos and manuals: every connector, cable and label sits where it does on the
product. Three small tools come with it. `clash.py` lists parts that pass through each other on any frame, and `finish.py`
adds a lens glow that also reaches the transparency; `flicker.py` finds single frames that rendered wrong. The sound is
made with ElevenLabs effects. Product names and marks belong to their owners.

```bash
clideo blender probe                                                   # Blender version and the GPU Cycles will use
clideo blender render scene.py prev/ --preview --frames 20,60,175     # stills to check against the take
clideo blender render scene.py frames/                                 # the full render (resumable: --resume)
clideo blender encode frames/ overlay.mov --audio sfx.wav             # ProRes 4444 with alpha
clideo blender comp take.mp4 overlay.mov comp.mov --at 3 --audio sfx.wav && clideo finalize comp.mov final.mp4
```
Start from [`examples/blender-broll/`](../../skills/clideo/examples/blender-broll/README.md): a starter scene and the
"servidor de IA local" build.

## LUTs: log conversion and looks

Your `.cube` packs stay in your folder; `clideo lut index` catalogues them as **log** (one per camera profile:
Apple Log, S-Log2/3, C-Log, D-Log, F-Log, N-Log, Samsung) or **normal** (a look over Rec.709 footage), so a look is
picked by name and, for log footage, by camera.

![Three scenes split in half, flat S-Log3 on the left and graded on the right, then one frame with the looks Neutro, Venice and ArriBlue](../images/log-to-colour.jpg)
<p align="center"><sub>Renders of this repository encoded as S-Log3, then converted by <code>clideo lut apply --log sony-slog3</code> with the author's LUTs. A simulation, not a camera test.</sub></p>

![Original take and the Venice, Warm and ArriBlue looks](../images/lut-looks.jpg)
<p align="center"><sub>Original · Venice · Warm · ArriBlue (normal LUTs on a Rec.709 take). The same take through an Apple Log LUT turns skin orange — a log LUT only belongs on log footage.</sub></p>

```bash
clideo lut index "<pack folder>"
clideo lut compare take.mov check.png --look Venice [--log apple]      # before | after
clideo lut apply take.mov graded.mp4 --look Venice --strength 0.8 [--log apple] [--prores]
```
