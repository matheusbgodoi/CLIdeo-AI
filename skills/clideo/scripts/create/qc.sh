#!/bin/bash
# qc.sh VIDEO... [--lang pt] — per file: size/fps/duration, integrated loudness + true peak, black stretches, and the
# last 9 s transcribed (the CTA is the part most often mispronounced). Report these numbers; they are the QA evidence.
LANG_=pt; FILES=()
while [ $# -gt 0 ]; do case $1 in --lang) LANG_=$2; shift 2;; *) FILES+=("$1"); shift;; esac; done
for f in "${FILES[@]}"; do
  v=$(ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate -of csv=p=0 "$f")
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  l=$(ffmpeg -hide_banner -i "$f" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | awk '{print $2}' | tr '\n' ' ')
  b=$(ffmpeg -v error -i "$f" -vf blackdetect=d=0.3:pix_th=0.1 -an -f null - 2>&1 | grep -c black_start)
  echo "QC $f | $v | ${d}s | LUFS/peak ${l:-no audio} | black stretches $b"
  if [ -n "$l" ]; then t=$(mktemp -t qc).wav; ffmpeg -v error -y -sseof -9 -i "$f" -vn -ac 1 -ar 16000 "$t"
    python3 - "$t" "$LANG_" <<'EOF' 2>/dev/null | tail -1
import sys
try:
    import mlx_whisper; print('   ending:', mlx_whisper.transcribe(sys.argv[1], path_or_hf_repo='mlx-community/whisper-large-v3-turbo', language=sys.argv[2])['text'])
except ImportError:
    import whisper; print('   ending:', whisper.load_model('base').transcribe(sys.argv[1], language=sys.argv[2])['text'])
EOF
    rm -f "$t"; fi
done
