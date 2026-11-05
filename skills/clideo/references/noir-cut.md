# Noir Cut / Noir — dark paper and organic type

Approved by Matheus on 2026-11-04 after reviewing the V2 reference reconstruction. This is a native Python + FFmpeg style for landscape title clips, illustrated inserts and effects. Select it when the user asks for Noir Cut, its short name Noir, or this dark, grainy cut-paper look; the default viral split-screen preset remains unchanged.

## Evidence and provenance

The approved calibration follows a user-supplied animation. Its opening and MATHEUS sequence are **source-contour reconstructions**: packaged vector coordinates preserve measured silhouettes, poses and chronology. They are not independently invented geometry. The renderer creates new raster images and procedural grain; it never opens the reference movie, extracted frames or reference audio. Other title words use a parameterized glyph renderer. MATHEUS remains the approved composition reference. The Pulse sequence was rejected as visually crowded; retain it only as a historical experiment. Follow [approved composition](../experiments/noir-cut/STYLE.md#approved-composition) for new work. “Noir” is a request alias; the CLI name remains `noir-cut`. The user liked the earlier V1 `demo`, including its idea metaphor; it remains available as that historical demonstration. The later `story` scene was rejected as too sparse and is retained for comparison, not as the direction for new work.

Measured timing, palette and texture figures are documented in [STYLE.md](../experiments/noir-cut/STYLE.md). Similarity results there describe particular geometric or texture measurements; they do not establish a perfect perceptual or audio clone. All shipped sound generators synthesize original waveforms from deterministic seeds.

## Runtime

Source stays in `experiments/noir-cut/`; the supported entry is `clideo noir-cut`. It uses no browser and does not need an engine refresh. Do not run `clideo setup` merely to render this style.

- Interpreter: `CLIDEO_NOIR_PYTHON`, otherwise `python3`. This is separate from the general Clideo Python venv.
- Pinned image packages: [requirements-local.txt](../experiments/noir-cut/requirements-local.txt). Install them into the selected interpreter with `python3 -m pip install -r <skill-dir>/experiments/noir-cut/requirements-local.txt`, or use a dedicated venv and set `CLIDEO_NOIR_PYTHON` to its interpreter. No automatic installation occurs.
- Font: Montserrat Black at `~/Library/Fonts/Montserrat-Black.ttf`, or set `CLIDEO_NOIR_FONT` to the font file. A different face changes the generic title shapes; keep Montserrat Black for calibrated output.
- FFmpeg with `libx264`; ffprobe for the readiness check and output verification.

`clideo noir-cut check` reports the selected interpreter, imported package versions, readable font, packaged vector profile coverage and encoding tools. Missing packages, fonts or tools fail before a render writes its output.

## Commands and defaults

```bash
clideo noir-cut check
clideo noir-cut render --scene title --word matheus --out title-silent.mp4
clideo noir-cut render --scene title --word ideia --still 12.5 --width 640 --out title.png
clideo noir-cut sound --scene title --out audio-title
```

`render` options: `--scene title|demo|story|pulse` (title), `--word TEXT`, `--out FILE` (required), `--width N` (1920), `--frames N` (optional prefix length), `--still SECONDS` (one PNG instead of a clip). Width must be a multiple of 32 and at least 320. The stage is always 16:9 at 24 fps. Clips are silent H.264, yuv420p; the master is 1920×1080. These are backend contracts, not platform requirements.

| Scene | Default word | Full length | Purpose |
|---|---|---|---|
| `title` | `matheus` | 341 frames | Approved calibration; change the word for a reusable title |
| `pulse` | `pulso` | 384 frames | Historical experiment; rejected as visually crowded |
| `demo` | `matheus` (unused by scene) | 432 frames | Earlier four-metaphor demonstration liked by the user |
| `story` | `possível` | 480 frames | Historical thread-to-bird study; rejected as too sparse |

Titles accept 1–24 ASCII letters or digits without spaces. The historical story also accepts Unicode alphanumeric text; this is not a comprehensive multilingual typography guarantee. Long generic words fit within the stage. For a new composition, use the brief opening burst, actual shape deformation and focused chosen-letter holds of the approved MATHEUS study.

`sound` options: `--scene title|demo|story|pulse` (title), `--out DIR` (required), `--seed N` (title/story/pulse only), `--duration SECONDS` (title only, 0.5–120). Without `--duration`, title audio matches its 341-frame clip. Demo uses its fixed seed. Sound durations do not follow a render's shortened `--frames`; trim deliberately when making a preview.

| Scene | Full mix | Effects | Bed | Cues |
|---|---|---|---|---|
| `title` | `noir-full.wav` | `noir-sfx-only.wav` | `noir-suspense-bed.wav` | `cues.json` |
| `pulse` | `pulse-full.wav` | `pulse-sfx-only.wav` | `pulse-bed.wav` | `pulse-cues.json` |
| `demo` | `noir-usecases-full.wav` | `noir-usecases-sfx-only.wav` | `noir-usecases-bed.wav` | `usecases-cues.json` |
| `story` | `story-full.wav` | `story-sfx-only.wav` | `story-bed.wav` | `story-cues.json` |

All stems are stereo 48 kHz WAV. Their levels are synthesis masters, not a promise of delivery loudness. Measure and normalize audio for the intended delivery using the [audio workflow](audio.md). Keep a full mix and an effects-only version.

Finalize the soundtrack as audio only, then stream-copy both tracks. This preserves the calibrated picture grain; passing the picture through the normal finalize video encoder suppresses fine texture.

```bash
clideo finalize audio-title/noir-full.wav title-full.m4a
ffmpeg -i title-silent.mp4 -i title-full.m4a -map 0:v:0 -map 1:a:0 -c copy -shortest -movflags +faststart title.mp4
```

## Reuse and checks

For a title, change `--word`; for an original visual explanation, author new geometry/timing with `kit.Canvas` and the existing deformable glyph/shape functions. Use seeded randomness, random-access frame evaluation and material-specific grain. Motion mainly advances on twos; source-calibrated title poses retain their measured exceptions. Cues must follow the new picture's events, including deliberate silence.

Render stills across all morphs, verify a contact sheet, then inspect the final clip and sound. Keep the source-specific calibration separate from claims about new original animation. Measurement utilities (`measure_motion.py`, `measure_typography.py`) need the source only when creating a new vector profile; they are never render dependencies.

Current output is an opaque landscape clip. Transparency, automated caption placement and portrait safe-zone composition are not implemented by this backend. To use the result as b-roll, place the rendered clip inside the existing edit composition and validate that composition's face and platform safe zones.

## Noir as a style: continuing a title into a brand wordmark (approved 2026-11-05)

The calibrated title is a source, not a fixed template. Approved use (Keymatic sting, `examples/farm-aura/README.md` §5,
code `examples/farm-aura/source/ending_16x9.py`):
- Recolour instead of re-drawing: remap the cobalt hue to the brand colour (HSV hue 100–145 → brand hue, saturation > 70),
  keep paper white, yellow accents and grain.
- Keep Noir's own flow (burst, explosion, the word assembling itself); trim its head, never cut away from it mid-flow.
- Hand off on the frame where the word is complete. Measure Noir's word box on that frame and **lock** it: the new
  typography takes exactly that width and centre line; nothing grows or moves.
- Continue letter by letter, left to right (~0.05 s stagger), each swapping **in place** through 3 cut-paper faces
  (~0.12 s each: a condensed sans on a torn brand-colour tile, a serif italic in white paper, a heavy sans on a tile) and
  landing on the official wordmark letter. Until its turn a letter stays Noir's own pixels; erased letters reveal Noir's
  background inpainted from that frame (a flat fill shows a box).
- Glyphs sit on the baseline (centring each glyph's box makes punctuation float).
- A TV look (bloom, scanlines, slight RGB split, flicker) may cover the sting; dissolve it and the grain into a solid
  resting frame when the slogan arrives.
- Do not reuse the title's own soundtrack on a different picture: design the sound on the new picture's measured events
  (`sfx.md` §6).
