# B-roll effects — 3D screen camera and typewriter

Two edit-ready b-roll clips rendered by the engine from JSON props, each with its own sound cues computed from the
same props (so every whoosh, marker and key strike lands on its frame). Render them as clips and place them like any
b-roll (full frame or the split panel): `clideo render Screen3D|Typewriter props.json clip.mp4 --muted --crf=16`.
Clip props: `width`, `height` (default 1080×1080; the split panel is 1230×600), `fps` (30), `durationInSeconds`.

## 1. `Screen3D` — a page capture filmed in 3D
The "3D screen" motion designers build in After Effects with a camera layer: the picture lies on a plane, the camera
tilts in, pushes, whips across with ease-and-wizz curves and settles; depth of field keeps the focus sharp; highlights
are drawn ON the page, so they tilt with it.

```json
{"src": "clideo/<reel>/page.png", "imageSize": {"w": 2200, "h": 1800}, "pageTheme": "dark", "durationInSeconds": 5.6,
 "keys": [
  {"atS": 0,    "fx": 0.5,  "fy": 0.5,  "zoom": 0.8, "rx": 50, "ry": -20, "rz": 8},
  {"atS": 1.2,  "fx": 0.14, "fy": 0.22, "zoom": 2.4, "rx": 12, "ry": -10, "rz": 0, "ease": "expoOut"},
  {"atS": 2.3,  "fx": 0.16, "zoom": 2.5, "ease": "linear"},
  {"atS": 2.95, "fx": 0.84, "fy": 0.37, "zoom": 2.2, "ry": 14, "ease": "whizz"}],
 "highlights": [{"atS": 1.25, "x": 124, "y": 376, "w": 200, "h": 56, "kind": "marker"},
                {"atS": 3.9, "x": 1592, "y": 1018, "w": 200, "h": 56, "kind": "circle"}]}
```
- **Keys** (`lib/camera3d.ts`): `fx, fy` = the point of the picture at the centre of the frame (0..1); `zoom` = picture
  width in frame widths (log-space interpolation, so 1→4 and 4→1 feel even); `rx/ry/rz` = plane rotation in degrees.
  Each value moves to the next key with that key's `ease`. Unset values carry over.
- **Presets** instead of keys: `"preset": "tilt-in" | "push-in" | "flyover" | "orbit" | "throw"` with `focus` and `zoom`.
- **Eases** (`lib/easeWizz.ts`): `linear, in, out, inOut, expoIn, expoOut, expoInOut, quintOut, quintInOut, backOut,
  backInOut, elasticOut, bounceOut, whizz` — `expoOut` for a camera that arrives and settles, `whizz` for a throw that
  is fastest mid-way, `backOut` for an overshoot, `linear` for the slow drift between beats.
- **Highlights**: picture pixels; `kind` marker (highlighter swipe; multiply on light pages, screen on dark pages —
  set `pageTheme`), underline, box, circle (hand-drawn strokes that draw themselves); `drawS` (0.35), `color`.
- `frame`: `browser` (window bar, default) or `plain`; `dof` (7 px; 0 = off); `perspective` (1500 px); `background`.
- Coordinates come from the capture: `clideo capture URL page.png` (2× density) and the OCR in `clideo analyze`, or
  read them off the image. Crop the capture to the part you film (a 7200 px page is mostly never seen).

Grammar: one idea per move — arrive on a line (expoOut ~1.2 s), hold with a drift (1–1.5 s) while the highlight
draws, throw to the next (whizz ~0.6 s), pull back to end. Highlight 0.05–0.3 s after the camera lands, while the
line is said.

## 2. `Typewriter` — words typed on paper
Letters strike on a fixed grid like a real machine (same advance per key), each a little off its baseline, tilted and
inked unevenly; the carriage moves so the strike point stays put, the paper jolts on every key and feeds up on a
carriage return; when the typing ends the text glides to the centre. Marks afterwards: marker, underline, strike.
```json
{"lines": ["vídeo bom não", "é sorte."], "cps": 10, "startS": 0.4, "seed": 7, "durationInSeconds": 4.2,
 "marks": [{"atS": 3.2, "line": 1, "from": 0, "to": 7, "kind": "marker"}]}
```
`cps` (13; ~8 reads as deliberate), `pauseAfterPunctS` (0.22), `returnS` (0.55), `fontPx` (9 % of the width),
`paper`, `ink`, `follow` (true), `machineSrc` (optional picture of a typewriter front over the bottom edge — the
user's licensed pack can supply one locally). Font: Special Elite (Apache 2.0), fetched by `clideo setup`.
Timing is seeded: the same `seed` gives the same rhythm and the same misalignments, so picture and sound agree.

## 3. Sound cues
```bash
clideo broll-sfx screen3d page-props.json --at 12.4 --plan audio-plan.json   # appends sfx entries to the plan
clideo broll-sfx typewriter type-props.json --at 3.0 --out cues.json
```
- Screen3D: a whoosh on every camera move of size ≥ 18 (rotation degrees + 60 per zoom doubling + 90 per picture
  width travelled; ≥ 45 = big), **peak** on the move's fastest moment; marker/underline → marker scribble; box/circle
  → pop. Drifts stay silent.
- Typewriter: one key per strike (`typewriter key`, ±6 % rate and ±1.5 dB jitter), the space bar on spaces, the
  carriage-return/bell (`typewriter ending`) between lines; falls back to `keyboard` when the library has no typewriter.
- `--at` is where the clip starts in the reel. Then `clideo mix` places them (sfx.md §4).
