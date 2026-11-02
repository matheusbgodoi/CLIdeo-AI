#!/bin/bash
# finish.sh FRAMES_DIR FPS_IN AUDIO.wav OUT.mp4 [GRADE_FILE]
# Frames rendered at FPS_IN (e.g. 240) → real motion blur by averaging FPS_IN/60 frames (tmix) → 60 fps → soft grade +
# grain (create/kit/grade.txt by default) → H.264 High CRF 15 + AAC 320k (master) and OUT_upload.mp4 (CRF 20, for posting).
# The audio must already be mixed and loudness-normalised (−14 LUFS, −1 dBTP); it is only encoded here.
set -e
FR=$1; FPS=$2; WAV=$3; OUT=$4; SKILL=$(cd "$(dirname "$0")/../.." && pwd); G=$(cat "${5:-$SKILL/create/kit/grade.txt}")
N=$((FPS / 60)); W=$(printf '1 %.0s' $(seq 1 $N))
mkdir -p "$(dirname "$OUT")"
ffmpeg -y -loglevel error -framerate "$FPS" -i "$FR/%05d.jpg" -i "$WAV" -map 0:v -map 1:a \
  -vf "tmix=frames=$N:weights='${W% }',fps=60,$G,format=yuv420p" -c:v libx264 -preset slow -crf 15 -profile:v high \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$OUT"
ffmpeg -y -loglevel error -i "$OUT" -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -c:a copy -movflags +faststart "${OUT%.mp4}_upload.mp4"
ls -la "$OUT" "${OUT%.mp4}_upload.mp4"
