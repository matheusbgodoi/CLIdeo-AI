#!/usr/bin/env bash
# Final delivery encode: -14 LUFS integrated, true peak <= -1 dBTP measured on the delivered AAC, H.264 yuv420p
# (Remotion renders yuvj420p), AAC 256k, faststart.
#   scripts/finalize.sh <in.mp4|mov> <out.mp4> [target_lufs] [--copy-video]
#
# Loudness is set with one plain gain; only when that gain would push peaks past the ceiling (spiky audio: typewriter
# keys, clicks, SFX-only clips) a tanh soft clip and a 4x-oversampled limiter follow it. The encoded AAC is measured and
# gain / ceiling corrected for at most 5 rounds, keeping the best result. Why: loudnorm's dynamic fallback missed both
# targets on spiky audio (-16.7 LUFS / +3.3 dBTP; +0.8 dBTP after a pre-limiter), and hard-limited clicks make AAC ring
# (ffmpeg's aac, 192k: +0.6 dBTP; 256k: -0.8 dBTP; macOS AudioToolbox aac_at, 256k: -2.7 dBTP at -14.1 LUFS, measured on
# a typewriter clip), so aac_at is used when this ffmpeg has it. The video is encoded once.
set -euo pipefail
export LC_ALL=C   # awk and printf must write 10.87, not 10,87 (pt_BR locale)
in="$1"; out="$2"; shift 2
target=-14
if [[ $# -gt 0 && $1 != --copy-video ]]; then
  [[ "$1" =~ ^-?[0-9]+([.][0-9]+)?$ ]] || { echo "Invalid LUFS target" >&2; exit 2; }
  target=$1; shift
fi
copy_video=false
if [[ ${1:-} == --copy-video ]]; then copy_video=true; shift; fi
[[ $# == 0 ]] || { echo "Unexpected finalize argument" >&2; exit 2; }
tmpd=$(mktemp -d); trap 'rm -rf "$tmpd"' EXIT

# integrated loudness and true peak of a file: "I TP"
loud() {
  ffmpeg -hide_banner -nostats -i "$1" -map 0:a:0 -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p' |
    awk '/^ *I:/ { i = $2 } /^ *Peak:/ { p = $2 } END { if (i == "") exit 1; print i, p }'
}
read -r src_i src_tp < <(loud "$in") || { echo "loudness measurement failed (no audio stream?)" >&2; exit 1; }

video=$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,pix_fmt -of default=noprint_wrappers=1 "$in")
picture="$tmpd/video.mp4"
if [[ $copy_video == true ]]; then
  if ! grep -qx 'codec_name=h264' <<< "$video" || ! grep -qx 'pix_fmt=yuv420p' <<< "$video"; then
    echo "--copy-video requires approved H.264 yuv420p picture" >&2
    exit 1
  fi
  picture=$in
elif [[ -n $video ]]; then
  if ! ffmpeg -v error -xerror -y -i "$in" -map 0:v:0 -an -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -color_range tv "$picture"; then
    echo "video encode failed, no output delivered" >&2
    exit 1
  fi
fi
gain=$(awk -v t="$target" -v i="$src_i" 'BEGIN { printf "%.2f", t - i }')
ceiling=-1.6   # dBFS at 4x oversampling; AAC adds a few tenths
if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q " aac_at "; then aac=(-c:a aac_at -b:a 256k); else aac=(-c:a aac -b:a 256k); fi
spiky=$(awk -v g="$gain" -v p="$src_tp" -v c="$ceiling" 'BEGIN { print (p + g > c) ? 1 : 0 }')
best=""; best_score=999
for round in 1 2 3 4 5; do
  lim=$(awk -v c="$ceiling" 'BEGIN { printf "%.4f", 10 ^ (c / 20) }')
  if [[ "$spiky" == 1 ]]; then
    chain="volume=${gain}dB,asoftclip=type=tanh:threshold=0.6,alimiter=limit=${lim}:attack=5:release=120:level=disabled,lowpass=f=16000"
  else
    chain="volume=${gain}dB,alimiter=limit=${lim}:attack=5:release=120:level=disabled"
  fi
  ffmpeg -v error -y -i "$in" -map 0:a:0 -af "aformat=channel_layouts=stereo,aresample=192000,${chain},aresample=48000" \
    "${aac[@]}" "$tmpd/audio$round.m4a"
  read -r out_i out_tp < <(loud "$tmpd/audio$round.m4a")
  score=$(awk -v i="$out_i" -v p="$out_tp" -v t="$target" 'BEGIN { d = i - t; if (d < 0) d = -d; print (p <= -1.0) ? d : 100 + p }')
  if awk -v s="$score" -v b="$best_score" 'BEGIN { exit !(s < b) }'; then best="$tmpd/audio$round.m4a"; best_score="$score"; best_i="$out_i"; best_tp="$out_tp"; fi
  awk -v s="$score" 'BEGIN { exit !(s <= 0.5) }' && break
  gain=$(awk -v g="$gain" -v t="$target" -v i="$out_i" 'BEGIN { printf "%.2f", g + (t - i) }')
  ceiling=$(awk -v c="$ceiling" -v p="$out_tp" 'BEGIN { printf "%.2f", (p > -1.0) ? c - (p + 1.2) : c }')
  echo "round $round: I=${out_i} LUFS, TP=${out_tp} dBTP -> gain ${gain} dB, limiter ${ceiling} dBFS"
done

if [[ -n $video ]]; then
  ffmpeg -v error -y -i "$picture" -i "$best" -map 0:v -map 1:a -c copy -movflags +faststart "$out"
  if [[ $copy_video == true ]]; then echo "picture copied"; fi
else
  ffmpeg -v error -y -i "$best" -c copy -movflags +faststart "$out"
fi
echo "measured before: I=${src_i} LUFS TP=${src_tp} dBTP$([[ "$spiky" == 1 ]] && echo ' (spiky: soft clip + limiter)')"
echo "after:    I:  ${best_i} LUFS |    Peak:  ${best_tp} dBFS"
ffprobe -v error -show_entries stream=codec_name,pix_fmt,width,height,color_space,color_transfer,color_primaries -of compact "$out"
