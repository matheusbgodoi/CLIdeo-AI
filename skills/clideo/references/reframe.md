# Reframe — horizontal take to vertical, following the speaker

Tags: [H] heuristic (a default chosen by judgement); [M] measured on 2026-11-02 with the tests in §6. Other numbers come from `safe-zones.md`.

## 1. When
- The take is horizontal (16:9) and the reel is vertical: `reframe` turns it into a 9:16 (or 4:5, 1:1) crop that follows the face like a camera operator. The frame stays still while the head moves a little, pans with an ease when the speaker really moves, and keeps the eye line at a set height.
- Run it **on the raw take, before cutting**. It does not detect cuts in the source; a jump cut becomes a fast pan (§5).
- Skip it when the take is already vertical, or when a static centre crop is enough (`ffmpeg -vf crop`) because the speaker never moves.

## 2. Run it
```bash
PY=~/.cache/clideo/venv/bin/python   # $CLIDEO_VENV; numpy + opencv-python-headless from `clideo setup`
$PY -I skills/clideo/scripts/reframe.py take.mp4 take-9x16.mp4 --size 1080x1920
#   writes take-9x16.reframe.json (the crop path) and prints a JSON report with stats
$PY -I skills/clideo/scripts/reframe.py take.mp4 --path-only --path take.reframe.json   # inspect first
$PY -I skills/clideo/scripts/reframe.py take.mp4 take-9x16.mp4 --from-path take.reframe.json   # render an edited path
```

| Option | Default | What it does |
|---|---|---|
| `--aspect` | `9:16` | crop aspect W:H (`4:5`, `1:1`) |
| `--zoom` | `1.0` | crop height = source height / zoom. At 1.0 a 9:16 crop spans the full height, so only x moves |
| `--face-y` | `0.38` [H] | eye line as a fraction of the output height. It only takes effect when `--zoom` > 1. 0.38 × 1920 = y 730, inside the Reels eye band y 420–1000 (below the top dead zone, above the caption baseline) |
| `--smooth` | `0.35` s [H] | pan ease: the sigma of a Gaussian. At 0.35 an instant jump becomes a pan of about 2.2 s, from the first to the last 1 px of motion [M] |
| `--deadzone` | 10 % of the crop width [H] | how far, in source px, the target can move before the frame moves |
| `--hold` | `1.0` s [H] | when the face is lost, hold the framing this long, then ease to the centre |
| `--subject` | `auto` | who to follow when there are several faces: `auto` (area × centrality), `largest`, `center`, `speaking` (§4) |
| `--switch-after` | `1.0` s [H] | how long another face must keep winning before the subject changes |
| `--size` | `native` | `native` (crop pixels, e.g. 608×1080 from 1080p) or `WxH` (`1080x1920`). With `--from-path` it overrides the size stored in the path |
| `--detect-fps` | `5` [H] | how many frames per second are searched for faces |
| `--min-score` | `0.7` [H] | YuNet confidence threshold |
| `--detections FILE` / `--save-detections FILE` | — | reuse saved detections (or hand-written ones: `{"width","height","fps","frames","samples":[{"frame","faces":[{"box":[x,y,w,h],"score","speech"}]}]}`), or save them |
| `--crf` / `--preset` | `16` / `medium` | libx264 quality |

**Read the report before rendering.** In `stats`, `eye_outside_crop_pct` and `face_box_clipped_pct` should be ≈ 0. `eyes_in_reels_band_pct` (9:16 only) should be ≈ 100. When it is low at `--zoom 1`, the script warns: raise `--zoom` (a full-body shot needs about 2). `still_frames_pct` is the share of frames where the camera does not move.

**Edit the path.** The path file holds per-frame `x`/`y` arrays: the crop's top-left corner in source pixels. It also has `crop`, `output` and `fps`. You can replace `x`/`y` with `"keys": [{"frame": 0, "x": 656, "y": 0}, …]`, eased (cosine) between keys, and render with `--from-path`.

## 3. How it works
1. **Detect.** YuNet, through OpenCV `FaceDetectorYN`, searches one frame in K (K = fps / `--detect-fps`), downscaled to ≤ 1280 px wide.
2. **Track and select.** Faces get track ids by nearest centre. The matching gate grows with the time since the face was last seen, about 3 face widths/s [H]. A challenger replaces the subject only after beating it by 1.25× [H] for `--switch-after`. A new face that appears when the subject vanishes is adopted at once, because the subject moved fast.
3. **Path, per axis.**
   - The eye target is denoised with a 0.15 s Gaussian [H].
   - **Holds**: the frame stays constant while the target stays within ± dead zone of the hold's median. Excursions shorter than 0.7 s [H] (a lean, a gesture) do not end a hold. Holds shorter than 0.5 s [H] become follow segments.
   - A zero-phase Gaussian of `--smooth` turns the steps into eased pans. It does not lag; instead the pan starts about 1.1 s before an instant jump [M]. A delayed ease was tried and trailed a walking speaker by about 90 px.
   - A clamp keeps the eye at least 0.6 face widths from each side edge, 0.5 face heights from the top and 0.8 from the bottom [H].
   - Lost face: hold, then ease to the centre.
4. **Render.**
   - Decoding uses the same `fps` filter as the analysis, so frame n of the path is frame n of the video.
   - The crop is sub-pixel (cubic; area pre-filter when downscaling).
   - Output is libx264 High, yuv420p, tagged BT.709. The first audio stream is copied and aligned to the video start; it is re-encoded to AAC only when MP4 cannot hold it.

## 4. Two or more people
- `auto` / `largest` / `center` keep one person consistently. Hysteresis stops flip-flopping when face sizes jitter (tested).
- `speaking` follows the face whose mouth moves:
  - **Score.** The difference between frames k and k+1 over the mouth, after removing the head shift (phase correlation over the face box), minus half the same residual over the eyes. It is averaged over a centred 1.5 s window [H].
  - **Cost.** One extra decoded frame per sample.
  - **Limits.** It is a heuristic. On synthetic tests it found the talking face every time, including a turn change. It has **not been tested on a real two-person conversation**: a listener who nods or chews also scores, and so does a face that is too small (< about 60 px).
- A change of subject is a pan across, not a cut.

## 5. Limits
- **Jump cuts in the source** become a fast clamp-driven pan, about 0.7 s for 800 px [M]. Cut after reframing, or split the take at its cuts.
- **Full height at `--zoom 1`.** The eye line is whatever the shot gives. A wide or full-body shot needs `--zoom` ≈ 2, and the result is an upscale: 1024×576 at zoom 2 becomes a 162×288 crop and looks soft at 1080×1920.
- **Faces.** It follows faces, not bodies. A profile or a face turned away (YuNet misses those) counts as a lost face.
- **Colour.** Frames pass through 8-bit BGR, so HDR / 10-bit sources (HLG, PQ, iPhone Dolby Vision) are tone-clipped. Convert them to SDR first.
- **VFR sources** are normalised to their average frame rate (constant frame count). Audio is copied unchanged.
- **Speed.** Python moves every decoded frame through a pipe [M, §6].

## 6. Measured (2026-11-02, Apple M5, opencv-python-headless 5.0.0) [M]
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
