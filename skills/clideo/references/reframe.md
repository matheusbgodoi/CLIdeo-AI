# Reframe — a vertical crop that follows the speaker and keeps the face safe

Tags: [H] heuristic (a default chosen by judgement); [M] measured with the tests in §6. Other numbers come from `safe-zones.md`.

## 1. When
- The take is horizontal (16:9) and the reel is vertical: `reframe` turns it into a 9:16 (or 4:5, 1:1) crop that follows the face like a camera operator. The frame stays still while the head moves a little and pans with an ease when the speaker really moves. **The whole face stays inside the platform's safe zone and above the captions**, not only the eye line.
- The take is already vertical but the face leaves the safe zone (it walks, sits too high, or the framing is loose): the same command punches in only as much as it needs and follows. When the face is already safe the crop is the full picture.
- The source may contain cuts. Each one starts a new framing at once, with its own punch-in. Running it on the raw take before cutting is still best: it keeps the most room.

## 2. Run it
```bash
PY=~/.cache/clideo/venv/bin/python   # $CLIDEO_VENV; numpy + opencv-python-headless from `clideo setup`
$PY -I skills/clideo/scripts/reframe.py take.mp4 take-9x16.mp4 --size 1080x1920      # or: clideo reframe …
#   writes take-9x16.reframe.json (the crop path) and prints a JSON report with stats
$PY -I skills/clideo/scripts/reframe.py take.mp4 --path-only --path take.reframe.json   # inspect first
$PY -I skills/clideo/scripts/reframe.py take.mp4 take-9x16.mp4 --from-path take.reframe.json   # render an edited path
```

| Option | Default | What it does |
|---|---|---|
| `--aspect` | `9:16` | crop aspect W:H (`4:5`, `1:1`) |
| `--platform` | `reels` | whose interface the face must clear: `reels`, `tiktok`, `shorts`, `all`, `none` (safe-zones.md; 9:16 only) |
| `--captions` | `920:1000` | the caption band in 1080×1920 pixels, one running card on the fixed baseline (layouts.md §2). `none` when nothing is written there |
| `--zoom` | `auto` | `auto` punches in per shot, only when the face needs it. A number fixes it: crop height = source height / zoom |
| `--max-zoom` | `2.0` [H] | the tightest punch-in `auto` may choose. A 1080p source at 2.0 is a 304×540 crop and looks soft |
| `--no-fill` | — | by default a take with no room over the head gets some: the wall is continued upwards, softer and softer, for at most 75 % [H] of the platform's top bar (315 px on Reels), where the interface covers it |
| `--face-y` | `0.38` [H] | the wished eye line as a fraction of the output height. The safe area comes first and moves it |
| `--smooth` | `0.35` s [H] | pan ease: the sigma of a Gaussian. At 0.35 an instant jump becomes a pan of about 2.2 s, from the first to the last 1 px of motion [M] |
| `--deadzone` | 10 % of the crop width [H] | how far, in source px, the target can move before the frame moves |
| `--hold` | `1.0` s [H] | when the face is lost for good, hold the framing this long, then ease to the centre |
| `--bridge` | `4.0` s [H] | a face that is back within this time (a look away, a hand) keeps its framing all along |
| `--no-cuts` | — | treat the source as one shot |
| `--subject` | `auto` | who to follow when there are several faces: `auto` (area × centrality), `largest`, `center`, `left`, `right`, `speaking` (§4) |
| `--switch-after` | `1.0` s [H] | how long another face must keep winning before the subject changes |
| `--size` | `native` | `native` (crop pixels, e.g. 608×1080 from 1080p) or `WxH` (`1080x1920`). With `--from-path` it overrides the size stored in the path |
| `--detect-fps` | `5` [H] | how many frames per second are searched for faces |
| `--min-score` | `0.7` [H] | YuNet confidence threshold |
| `--detections FILE` / `--save-detections FILE` | — | reuse saved detections (or hand-written ones: `{"width","height","fps","frames","samples":[{"frame","faces":[{"box":[x,y,w,h],"score","speech"}]}]}`), or save them |
| `--crf` / `--preset` | `16` / `medium` | libx264 quality |

**Read the report.** `shots` lists each shot with its `zoom` and `fit`: `above-captions` (safe and clear of the captions), `safe` (clear of the interface, the chin may reach the captions), `tight` (no crop can make it safe: the take is framed too close), `no-face` (centred). In `stats`, `face_in_safe_zone_pct` and `face_above_captions_pct` should be ≈ 100, `eye_outside_crop_pct` and `face_box_clipped_pct` 0. The script warns under 95 %. `still_frames_pct` is the share of frames where the camera does not move. Then run `clideo faces` on the finished video (qa.md).

**Edit the path.** The path file holds per-frame `x`/`y` arrays: the crop's top-left corner in source pixels. `shots` holds each shot's own `crop` size; `output` and `fps` are global. You can replace `x`/`y` with `"keys": [{"frame": 0, "x": 656, "y": 0}, …]`, eased (cosine) between keys, and render with `--from-path`.

## 3. How it works
1. **Cuts.** Every frame is compared with the one before at 96 px wide. A cut is a one-frame jump, 3× [H] the motion around it, that is still there two frames later (a flash is not) — then checked against the face: when the face is in the same place on both sides (within 0.12 face widths [H]) the framing simply goes on.
2. **Detect.** YuNet, through OpenCV `FaceDetectorYN`, searches one frame in K (K = fps / `--detect-fps`) and both sides of every cut, downscaled to ≤ 1280 px.
3. **Track and select.** Inside a shot, faces get track ids by nearest centre. The matching gate grows with the time since the face was last seen, about 3 face widths/s [H]. A challenger replaces the subject only after beating it by 1.25× [H] for `--switch-after`. A new face that appears when the subject vanishes is adopted at once, because the subject moved fast. After a cut the choice is made over the first second, and a person recognised by the colours of head and clothes is kept unless somebody else scores 2× better [H].
4. **Punch-in, per shot.** The largest crop in which the whole face box fits between the top bar and the captions on nearly every sample; else with room added over the head; else inside the zone but touching the captions. Neighbouring shots that need nearly the same zoom (within 10 % [H]) share one. Tolerances: 40 px of forehead in the top bar (layouts.md §3), 25 px of chin in the caption band [H]; the plan uses 40 % of them so that detector noise stays inside.
5. **Path, per shot and axis.**
   - The eye target is denoised with a 0.15 s Gaussian [H].
   - **Holds**: the frame stays constant while the target stays within ± dead zone of the hold's median. Excursions shorter than 0.7 s [H] (a lean, a gesture) do not end a hold. Holds shorter than 0.5 s [H] become follow segments.
   - A zero-phase Gaussian of `--smooth` turns the steps into eased pans. It does not lag; instead the pan starts about 1.1 s before an instant jump [M]. A delayed ease was tried and trailed a walking speaker by about 90 px.
   - A clamp keeps the whole face in the safe area, and never lets the crop's edge cut it, however fast it moves. Without a platform zone it keeps a tenth of a face of air [H].
   - Lost face: hold the framing until it is back, else ease to the centre.
6. **Render.**
   - Decoding uses the same `fps` filter as the analysis, so frame n of the path is frame n of the video.
   - The crop is sub-pixel (cubic; area pre-filter when downscaling).
   - Output is libx264 High, yuv420p, tagged BT.709. The first audio stream is copied and aligned to the video start; it is re-encoded to AAC only when MP4 cannot hold it.

## 4. Two or more people
- `auto` / `largest` / `center` keep one person consistently. Hysteresis stops flip-flopping when face sizes jitter (tested).
- `speaking` follows the face whose mouth moves:
  - **Score.** The difference between frames k and k+1 over the mouth, after removing the head shift (phase correlation over the face box), minus half the same residual over the eyes. It is averaged over a centred 1.5 s window [H].
  - **Cost.** One extra decoded frame per sample.
  - **Limits.** It is a heuristic. On synthetic tests it found the talking face every time, including a turn change. It has **not been tested on a real two-person conversation**: a listener who nods or chews also scores, and so does a face that is too small (< about 60 px).
- `left` / `right` name the person by where they sit.
- A change of subject inside a shot is a pan across, not a cut.
- Identity across a cut is only colours and position. Two people in the same shirt can be confused: use `left` / `right`, or split the take.

## 5. Limits
- **Tight takes.** A face taller than the free space (500 px of 1920 on Reels with captions, about a quarter of the frame) cannot be clear of both the top bar and the captions. The script keeps it in the zone and says so. A wider take or a split layout solves it.
- **Dissolves** are not cuts: the camera eases across them.
- **A strong punch-in is an upscale**: 1024×576 at zoom 2 becomes a 162×288 crop and looks soft at 1080×1920.
- **Added room over a busy background** (shelves, a window) shows as soft vertical streaks. It sits under the top bar, but look at it once; `--no-fill` turns it off.
- **Faces.** It follows faces, not bodies. A profile or a face turned away (YuNet misses those) counts as a lost face.
- **Colour.** Frames pass through 8-bit BGR, so HDR / 10-bit sources (HLG, PQ, iPhone Dolby Vision) are tone-clipped. Convert them to SDR first.
- **VFR sources** are normalised to their average frame rate (constant frame count). Audio is copied unchanged.
- **Speed.** Python moves every decoded frame through a pipe [M, §6].

## 6. Measured [M]
**Cuts and safety (2026-12-29, synthetic).** A drawn speaker on a plain wall, 1920×1080, 31 s, 20 shots of 1 to 2.5 s with jumps of 40 to 400 px, three head sizes and slow walks.
- All 19 cuts were found on the exact frame, with no false one.
- `clideo faces` on the result: 100 % of samples safe with `--platform reels` and with `all`. The version before this one, same clip: 33.6 %.
- Analysis ≈ 340 fps and render ≈ 110–150 fps with ffmpeg and OpenCV limited to 3 threads each.
- Not yet measured on a real take with many cuts. A gesture in the same frame as a jump cut can hide it; the clamp then still keeps the face in the picture.

**The numbers below are from 2026-11-02** (Apple M5, opencv-python-headless 5.0.0), before the per-shot framing, at a fixed zoom of 1 unless stated.

**Synthetic pan test.**
- The setup: a vertical take (1620×2880, scaled to 608×1080) laid over a 1920×1080 grid at a known x(t), 30 s at 29.97 fps. The panel holds still, eases 900 px over 3 s, whips 800 px in 0.7 s, sways ±40 px, and leaves the frame for 2 s.
- **Ground truth** = panel x + the face's median offset inside the panel. The speaker also leans by up to about 120 px (p5–p95) inside the take, so part of the "error" is the dead zone working as intended.
- **Tracking error** |crop centre − eye|, visible frames, default options: mean 27 px, p95 66 px, max 225 px (crop width 608).
  - During the 3 s pan: mean 18 px, max 37 px.
  - During the 0.7 s whip: mean 126 px, max 210 px.
- **Face leaves the frame** (ground truth):
  - The eye point was outside the crop on 0 % of frames.
  - The face box was partly cut on 0.95 % of frames: during the whip (13.55–13.68 s) and the first 3 frames after the face came back (25.0 s).
  - At `--zoom 1.4`: 0 % and 2.3 %.
- **Jitter**:
  - Panel still and speaker steady: mean 0.005 px/frame of camera motion.
  - All still windows, which include the speaker's own leans: high-frequency residual RMS 1.7 px. 69 % of their frames have no camera motion at all.
  - Synthetic tests (`tests/reframe.test.mjs`): 0 px for a still face with ±6 px detector noise, and 0 px for moves inside the dead zone.
- **Eye line** at `--zoom 1.4 --face-y 0.38`: p5 / p50 / p95 = 36.0 / 37.8 / 40.6 % of the height, and 100 % of samples are inside the Reels band.
- **Lost face**: the frame holds for 1 s after the last detection, then eases.
- **Frame accuracy.** The rendered frame n matches an independent ffmpeg crop of source frame n: 31–34 dB PSNR, against 17–31 dB for frames n ± 1. Output: 899/899 frames.
- **Determinism.** Two runs give identical detections and path JSON (same SHA-1) and an identical video stream (same MD5).

**Two people (synthetic, 12 s).**
- The setup: a frozen face, larger and on the left, next to a talking face, smaller and more central on the right.
- `largest` / `auto` keep the left face 100 % of the time; `center` / `speaking` keep the right one 100 % of the time. Nobody switched.
- **Turn change.** Talker A freezes at 6.0 s and B starts. `speaking` switches subject at 7.4 s and the frame crosses the centre at 7.3 s.

**Real 16:9 clip** (1024×576 green-screen, standing full body, face about 34 px wide, 10.7 s).
- The face was detected on 100 % of samples.
- At zoom 1 the frame held still for the whole clip (head range 50 px, inside the 32 px dead zone). The eye line sat at 16 % of the height, outside the Reels band, and the script warned about it.
- At `--zoom 2`: eyes inside the band on 100 % of samples, 0 % of faces clipped, max camera speed 36 px/s.

**Speed** (default options, `--size 1080x1920`).

| Source | Analysis | Render |
|---|---|---|
| 1080p | ≈ 380 fps | ≈ 65 fps |
| 4K (3840×2160) | ≈ 280 fps | ≈ 44 fps, ≈ 25 fps at native 1216×2160 |
| 576p | ≈ 650 fps | ≈ 60–78 fps |

## 7. Model and licence
- YuNet `face_detection_yunet_2023mar.onnx` (232 KB), from opencv_zoo: https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet
- Licence: MIT, Copyright (c) 2020 Shiqi Yu: https://github.com/opencv/opencv_zoo/blob/main/models/face_detection_yunet/LICENSE
- It is downloaded on first use into `$XDG_CACHE_HOME/clideo/models` (default `~/.cache/clideo/models`) and checked by SHA-256 (`8f2383e4…2552fa4`). It is never vendored.
- Runtime: `opencv-python-headless` (Apache-2.0) and `numpy` (BSD-3), already in `setup.mjs`.
