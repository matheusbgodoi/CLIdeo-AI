#!/usr/bin/env bash
# Final delivery encode for a reel: two-pass loudnorm to -14 LUFS / TP -1.5 (AAC overshoots ~0.1-0.5 dB; delivery limit TP <= -1) /
# LRA 7, H.264 yuv420p (Remotion renders yuvj420p), AAC 192k, faststart.
#   scripts/finalize.sh <in.mp4> <out.mp4> [target_lufs]
set -euo pipefail
export LC_ALL=C   # awk and printf must write 10.87, not 10,87 (pt_BR locale)
in="$1"; out="$2"; target="${3:--14}"

field() { printf '%s' "$measure" | sed -n "s/.*\"$1\" : \"\([^\"]*\)\".*/\1/p"; }
measure_it() {
  measure=$(ffmpeg -hide_banner -i "$1" -af "loudnorm=I=${target}:TP=-1.5:LRA=7:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
  mi=$(field input_i); mtp=$(field input_tp); mlra=$(field input_lra); mth=$(field input_thresh); off=$(field target_offset)
  if [[ -z "$mi" ]]; then echo "loudness measurement failed (no audio stream?)" >&2; exit 1; fi
}
measure_it "$in"
src="$in"
# Spiky audio (key strikes, clicks, SFX-only clips) can't reach the target with one linear gain without clipping, and
# loudnorm's dynamic fallback then misses both targets (measured: a typewriter clip came out at -16.7 LUFS, +3.3 dBTP).
# Then: raise it by the missing gain into an oversampled peak limiter first, and normalise that linearly.
feasible() { awk -v t="$target" -v i="$mi" -v p="$mtp" 'BEGIN { exit !((t - i) + p <= -2) }'; }
tmpd=$(mktemp -d); trap 'rm -rf "$tmpd"' EXIT
for pass in 1 2 3; do   # very spiky material (typewriter keys) needs a second pass: limiting also lowers the loudness
  feasible && break
  gain=$(awk -v t="$target" -v i="$mi" 'BEGIN { printf "%.2f", (t - i) + 1.5 }')
  ffmpeg -v error -y -i "$src" -map 0:a:0 -af "aresample=192000,volume=${gain}dB,alimiter=limit=0.75:attack=0.5:release=40:level=disabled,aresample=48000" -c:a pcm_s24le "$tmpd/limited$pass.wav"
  echo "spiky audio (pass $pass): +${gain} dB into a peak limiter before normalising"
  src="$tmpd/limited$pass.wav"
  measure_it "$src"
done

ffmpeg -v error -y -i "$in" -i "$src" -map 0:v? -map 1:a:0 \
  -af "loudnorm=I=${target}:TP=-1.5:LRA=7:measured_I=${mi}:measured_TP=${mtp}:measured_LRA=${mlra}:measured_thresh=${mth}:offset=${off}:linear=true,aformat=sample_rates=48000:channel_layouts=stereo" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -color_range tv -movflags +faststart \
  -c:a aac -b:a 192k "$out"

after=$(ffmpeg -hide_banner -i "$out" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p')
echo "measured before: I=${mi} LUFS TP=${mtp} dBTP"
echo "after:$(printf '%s' "$after" | grep -E '^\s+I:' | head -1) |$(printf '%s' "$after" | grep -E '^\s+Peak:' | head -1)"
ffprobe -v error -show_entries stream=codec_name,pix_fmt,width,height -of compact "$out"
