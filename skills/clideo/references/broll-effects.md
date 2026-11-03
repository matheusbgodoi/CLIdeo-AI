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
Two looks; both put letters on a fixed grid like a real machine (same advance per key), each a little off its baseline,
tilted and inked unevenly, appearing on the typebar's impact; marks afterwards (marker, underline, strike).

**Pack look — matches the After Effects "Typewriter" opener** (soundeleon, Videohive) **frame for frame**, using that
template's own assets when the user owns them (licensed: they stay on the machine, never in a repository):
```bash
clideo typewriter-pack "<…/Typewriter - AE Opener (soundeleon)/Assets>" --name typewriter-soundeleon   # once
clideo sfxlib index "<…/Assets/Audio>"                                                                  # its key sounds
```
The importer finds the strike sequences ("Key 01…03": the photographed machine with a typebar striking, 6–7 frames at
30 fps; "Key Space"), the paper and ink textures and the paper bail, scales them to 1920 px, measures each sequence's
impact frame (the frame that differs most from the machine at rest: 2, 2, 3) and the **strike point** — the column where
the typebar shows on its impact frame (0.325 of the width, x ≈ 625 at 1920; `--strike-x` overrides) — and writes
`$CLIDEO_ENGINE/public/clideo/packs/<name>/pack.json`. Then:
```json
{"lines": ["vídeo bom", "não é sorte."], "pack": "clideo/packs/typewriter-soundeleon/pack.json", "seed": 4,
 "durationInSeconds": 7.0, "width": 1920, "height": 1080, "fps": 30}
```
Geometry — read from the template's project file (`Typewriter CC (16.x).aep`, 3840×2160 comps; see sources.md),
as fractions of the machine plate:
- the machine frames sit 22.2 % (480/2160) low, so only the ribbon band and the type guide show; they stay still;
- **each letter appears on its typebar's impact frame, centred on the strike point, on the print line** (Cutive Mono's
  baseline 34.1 % (736/2160) below the plate's top, where the typebar meets the paper — the lifted ribbon covers the
  foot of the line being typed, as in the template);
- the carriage — paper, text and bail — moves one column left per letter (the escapement runs as the typebar falls,
  1.5 frames after the impact, done 0.1 s after it), so the line grows to the left from the strike point;
- a carriage return feeds one line (10 frames, eased) and then slides the paper back to column 0 (10 frames, linear);
  after the last letter the paper feeds once more (starting 10 frames after its impact) and slides so the text ends
  centred — the template's "Text Ending Position" move;
- type: Cutive Mono, advance 0.5805 em (the face's 0.6055 with the template's −25 tracking), line feed 1.667 type sizes;
  the template's size (8.33 % of the plate height, 90 px at 1080p) is the ceiling. The size shrinks so that **no typed
  letter ever leaves the frame**: the longest line, growing left from the strike point, stays inside a 4 % margin, and a
  line already typed, slid back to the margin by a return, fits to the right of it. The template itself lets long lines
  run off the left edge; keep lines short (≤ 12 characters at 1080p keeps the template's size) — split longer text into
  `lines`;
- the strike point stays where the photograph has it: landscape fills the width with the plate (strike at 32.5 % of
  the frame); portrait scales the plate to a ~30 % band and slides it sideways (never past an edge) to put the strike
  point where the text fits;
- the paper bail (Typewriter-Part, 172 % of the plate width) rides the carriage but not the line feed;
- a warm desaturated grade, a strong vignette (corners ≈ 38 % of the centre), lifted blacks, flicker, grain and gate
  weave; a hair of paper jolt per key and a slow 2.5 % push. Ink a soft grey with the ink texture clipped to the letters.

`follow: false` keeps the text still and centred; `endBell: false` drops the bell. Defaults with a pack: `cps` 7,
`startS` 0.6, `returnS` 0.7 (the feed plus the slide), `film` on, `font` "cutive". The clip needs ~1.0 s after the
last letter for the final feed and slide, plus a hold.

**Procedural look** (no pack): the same layout drawn in code (paper noise, a dark platen, a type guide), the carriage
moving so the strike point stays put (`follow`), the text gliding to the centre at the end.
```json
{"lines": ["vídeo bom não", "é sorte."], "cps": 10, "startS": 0.4, "seed": 7, "durationInSeconds": 4.2,
 "marks": [{"atS": 3.2, "line": 1, "from": 0, "to": 7, "kind": "marker"}]}
```
Common props: `cps` (13 procedural / 7 pack), `pauseAfterPunctS` (0.22), `returnS` (0.55 procedural / 0.7 pack), `fontPx`, `font`
("cutive" | "special-elite"), `marks`, `film`. Timing is seeded: the same `seed` gives the same rhythm and the same
misalignments, so picture and sound agree.

## 3. Sound cues
```bash
clideo broll-sfx screen3d page-props.json --at 12.4 --plan audio-plan.json   # appends sfx entries to the plan
clideo broll-sfx typewriter type-props.json --at 3.0 --out cues.json
```
- Screen3D: a whoosh on every camera move of size ≥ 18 (rotation degrees + 60 per zoom doubling + 90 per picture
  width travelled; ≥ 45 = big), **peak** on the move's fastest moment; marker/underline → marker scribble; box/circle
  → pop. Drifts stay silent.
- Typewriter: one key per strike on the letter's impact (`typewriter key`, ±6 % rate and ±1.5 dB jitter), the space bar
  on spaces, the carriage return (`typewriter ending`) between lines and the bell 0.3 s after the last letter (props
  `endBell: false` to drop it); falls back to `keyboard` when the library has no typewriter. With the soundeleon pack
  indexed these are its own Key.wav, Space Key.wav and Ending.wav. SFX-only clips this spiky are what `clideo
  finalize`'s soft clip + limiter path is for (measured: −14.2 LUFS, −2.9 dBTP on the 16:9 and 9:16 renders).
- `--at` is where the clip starts in the reel. Then `clideo mix` places them (sfx.md §4).
