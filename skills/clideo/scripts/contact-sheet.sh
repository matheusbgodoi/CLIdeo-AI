#!/usr/bin/env bash
# Contact sheet for review: one tile every N frames (default 10), 5 columns.
#   scripts/contact-sheet.sh <video> <out.png> [every_n_frames] [crop_y:crop_h]
# Example (caption band only): scripts/contact-sheet.sh out.mp4 sheet.png 8 400:1200
set -euo pipefail
video="$1"; out="$2"; every="${3:-10}"; crop="${4:-}"
filter="select='not(mod(n\,${every}))'"
if [[ -n "$crop" ]]; then
  y="${crop%%:*}"; h="${crop##*:}"
  filter="${filter},crop=iw:${h}:0:${y}"
fi
frames=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of default=nw=1:nk=1 "$video")
rows=$(( (frames / every + 4) / 5 ))
ffmpeg -v error -y -i "$video" -vf "${filter},scale=216:-2,tile=5x${rows}:padding=3:color=0x444444" -frames:v 1 "$out"
echo "$out ($(( frames / every )) tiles)"
