# Noir Cut / Noir — approved style, V2

Status: **approved by Matheus on 2026-11-04** for saving and committing into Clideo after V2 review. The approved reference-calibration film establishes the style. The earlier “Caos vira caminho” narrative was rejected as too static; it is retained only as development history. “Pulso” was also rejected, for visual clutter. MATHEUS remains the approved example; its single brief opening burst and focused morphs govern new uses. See `APPROVAL.md` and `VALIDATION.md`.

V2 contains two deliberately distinct modes:

- **Measured reconstruction** (`--word matheus`): numerical vector contours traced from the supplied artwork reproduce its illustrated poses and letter choreography. A newly synthesized material texture is applied. This is reference-derived geometry, not a claim that the source shapes were independently invented.
- **Reusable animation** (other words and authored scenes): parameterized letter deformation and original geometric narratives. The historical `pulse` and `story` candidates remain available for comparison, with their user rejections recorded; neither is the approved composition template.

The renderer does not open reference video, source images or sampled source audio. Measurement is an explicit separate step; the shipped profiles contain coordinates, colors, feature envelopes and provenance, not raster frames. Reference media and study sheets remain local outside Git.

## Run

Use system `python3` on the current machine. Local dependencies are pinned in `requirements-local.txt`; they are not supplied by standard Clideo setup. Font fallback for new words uses `~/Library/Fonts/Montserrat-Black.ttf`, or `CLIDEO_NOIR_FONT` (not redistributed). No browser is launched.

```sh
python3 render.py --word matheus --out renders/matheus-picture.mp4
python3 render.py --word fluxo --out renders/fluxo-picture.mp4
python3 render.py --scene demo --out renders/previous-demo-picture.mp4
python3 render.py --still 11.5 --width 1280 --out renders/check.png
python3 sound.py --out renders/audio
python3 -m unittest discover -p 'test_*.py'
```

Default title: 341 frames / 24 fps. Pulse: 384 frames. Previous demonstrations: 432 (`demo`) and 480 (`story`) frames. Output 1920×1080 by default; width must be a multiple of 32. Alternate single words accept 1–24 ASCII letters/digits. The historical `story` scene includes the Portuguese accent in “possível”. There is no general multilingual-title contract yet.

Finalize the matching WAV **as audio only**, then mux it into the native picture with stream copy. Do not run the already calibrated picture through the standard finalize video encoder: re-encoding at its default CRF visibly suppresses this fine grain.

```sh
node ~/.agents/skills/clideo/scripts/clideo.mjs finalize renders/audio/noir-full.wav renders/title-full.m4a
ffmpeg -i renders/matheus-picture.mp4 -i renders/title-full.m4a \
  -map 0:v -map 1:a -c copy -shortest -movflags +faststart renders/matheus.mp4
```

Native picture uses H.264, `-preset fast -tune grain -crf 14`, YUV420p. Repeat with the SFX-only stem for the no-bed version. Measure and fully decode the actual AAC/MP4 delivery; inspect the final contact sheets. Material calibration must be rechecked if codec settings or resolution change.

## Evidence and provenance

- `measure_motion.py SOURCE.mp4 motion-profile.json.gz`: sparse illustrated contours for the first 63 poses, per-band median colors and radial halo features. Source hash included. Thresholds and simplification are heuristics documented in the profile.
- `measure_typography.py`: rebuilds the title-pose profile from the source; see its CLI help.
- `typography.py`: traced study-glyph geometry, generic alternate-word transformations and the measured-title route.
- `kit.py`: material-specific grain with its own cadence; vector drawing primitives.
- `pulse.py`, `sound_pulse.py`: historical experiment rejected for visual clutter, retaining reusable morph/sound implementation. `story.py` and `sound_story.py` retain the rejected first narrative for history.

Private V2 project: `~/Developer/clideo-engine/reels/noir-cut-v2/`. V1 analysis and source-frame inventory: `~/Developer/clideo-engine/reels/noir-cut-study/`. Desktop archive: `~/Desktop/Noir Cut - estudo de estilo/old/v1-2026-11-04/`.

## Integration boundary

The native backend is discoverable through `clideo noir-cut check|render|sound`; see `../../references/noir-cut.md`. Existing default presets remain unchanged. Alpha/compositing, caption-placement validation and general multilingual typography remain unsupported. Review reference-derived calibration assets before any intended external distribution. Matheus subsequently explicitly authorized the GitHub main merge and publication; release 0.17.0 packages this approved style alongside the existing Spot Ink work. Technical contour overlap is not a perceptual style-fidelity percentage. Audio is original synthesis; no claim of identical timbre is made.

Do not run Clideo setup on the shared customized engine: it replaces local components/lib and preserves only projects/fonts. V1's setup incident was recovered with exact-source evidence; this refinement never invokes setup.
