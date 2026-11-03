# LUTs — log conversion and looks from the user's library

`.cube` packs are licensed for use, not redistribution: they stay in the user's folder and are reached through a
private catalogue (`$CLIDEO_LUT_LIB`, default `~/.config/clideo/lut-library.json`).

## Two kinds — never mix them up
- **Log LUTs** are made for one camera's log profile (Apple Log, S-Log2/S-Log3, C-Log, D-Log, F-Log, N-Log, Samsung
  Log). They convert that footage to Rec.709 and apply the look in one step. Only on footage shot in that profile.
- **Normal LUTs** are a look over footage that is already Rec.709 (most phone video, screen recordings, renders).

A log LUT on Rec.709 footage crushes the shadows and over-saturates (skin turns orange): measured on the "calendário
2030" take with the Apple Log "Venice". A normal LUT on log footage leaves it grey and flat.

## Commands
```bash
clideo lut index "<pack folder>"                 # e.g. Cinema Life Luts 2.3: Normal/ and Log/<Camera>/
clideo lut list [--kind log|normal] [--camera apple]
clideo lut detect take.mov                       # colour tags + how flat the picture is
clideo lut compare take.mov check.png --look Venice [--log apple] [--strength 0.8] [--at 3]   # before | after
clideo lut apply take.mov graded.mp4 --look Venice [--log apple] [--strength 0.8] [--prores]
```
- `--log CAMERA`: `apple`/`iphone`, `sony-slog3`, `sony-slog2`, `canon`, `dji`, `fuji`, `nikon`, `samsung`.
- `--strength` mixes the graded picture over the original (1 = as made; 0.6–0.85 is usual for a look on a face).
- Output: H.264 CRF 14 tagged Rec.709 with the audio copied, or ProRes 422 HQ 10-bit with `--prores` (for further
  editing). Interpolation is tetrahedral.

## Procedure
1. Ask or read how it was shot (camera, log profile on/off). `detect` only hints: a flat picture can be log or a
   low-contrast Rec.709 take; few cameras tag log in the file.
2. `compare` the candidates on a frame with skin, both with and without `--log` when unsure. Look at it.
3. Grade **before** compositing captions and graphics (on `cut_video.mp4`), never over burned-in captions.
4. Keep skin natural: back the strength off before pushing a look.
