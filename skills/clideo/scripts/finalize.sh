#!/usr/bin/env bash
# Final delivery encode for a reel: two-pass loudnorm to -14 LUFS / TP -1.5 (AAC overshoots ~0.1-0.5 dB; delivery limit TP <= -1) /
# LRA 7, H.264 yuv420p (Remotion renders yuvj420p), AAC 192k, faststart.
#   scripts/finalize.sh <in.mp4> <out.mp4> [target_lufs]
set -euo pipefail
in="$1"; out="$2"; target="${3:--14}"

measure=$(ffmpeg -hide_banner -i "$in" -af "loudnorm=I=${target}:TP=-1.5:LRA=7:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
field() { printf '%s' "$measure" | sed -n "s/.*\"$1\" : \"\([^\"]*\)\".*/\1/p"; }
mi=$(field input_i); mtp=$(field input_tp); mlra=$(field input_lra); mth=$(field input_thresh); off=$(field target_offset)
if [[ -z "$mi" ]]; then echo "loudness measurement failed (no audio stream?)" >&2; exit 1; fi

ffmpeg -v error -y -i "$in" \
  -af "loudnorm=I=${target}:TP=-1.5:LRA=7:measured_I=${mi}:measured_TP=${mtp}:measured_LRA=${mlra}:measured_thresh=${mth}:offset=${off}:linear=true,aformat=sample_rates=48000:channel_layouts=stereo" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -color_range tv -movflags +faststart \
  -c:a aac -b:a 192k "$out"

after=$(ffmpeg -hide_banner -i "$out" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p')
echo "measured before: I=${mi} LUFS TP=${mtp} dBTP"
echo "after:$(printf '%s' "$after" | grep -E '^\s+I:' | head -1) |$(printf '%s' "$after" | grep -E '^\s+Peak:' | head -1)"
ffprobe -v error -show_entries stream=codec_name,pix_fmt,width,height -of compact "$out"
