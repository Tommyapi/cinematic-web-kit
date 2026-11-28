#!/usr/bin/env bash
# Video -> scroll frame sequence (desktop + mobile WebP sets), poster images and a manifest.
# Usage: bash make_frames.sh <input.mp4> <out-dir> [frames=120] [desktop-width=1920] [mobile-width=828] [quality=72]
# Output: <out>/f_001.webp ... (desktop), m_001.webp ... (mobile, centre-cropped 9:16), poster.webp, poster-m.webp, manifest.json
# Size targets: desktop frame 60-120 KB, whole set <= 12 MB; mobile set <= 5 MB. Lower frames or quality if you exceed them.
# Keep the important subject in the middle third of the frame: the mobile set is a centre crop.
set -euo pipefail
if [ $# -lt 2 ]; then sed -n '2,6p' "$0"; exit 1; fi
IN="$1"; OUT="$2"; N="${3:-120}"; DW="${4:-1920}"; MW="${5:-828}"; Q="${6:-72}"
command -v ffmpeg >/dev/null || { echo "ffmpeg not found" >&2; exit 1; }
mkdir -p "$OUT"
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
FPS=$(awk -v n="$N" -v d="$DUR" 'BEGIN{printf "%.5f", n/d}')
ffmpeg -v error -y -i "$IN" -vf "fps=$FPS,scale=${DW}:-2:flags=lanczos" -frames:v "$N" \
  -c:v libwebp -quality "$Q" -compression_level 6 "$OUT/f_%03d.webp"
ffmpeg -v error -y -i "$IN" -vf "fps=$FPS,crop=ih*9/16:ih,scale=${MW}:-2:flags=lanczos" -frames:v "$N" \
  -c:v libwebp -quality "$((Q-4))" -compression_level 6 "$OUT/m_%03d.webp"
cp "$OUT/f_001.webp" "$OUT/poster.webp"; cp "$OUT/m_001.webp" "$OUT/poster-m.webp"
CNT=$(ls "$OUT"/f_*.webp | wc -l | tr -d ' ')
SZD=$(cat "$OUT"/f_*.webp | wc -c | tr -d ' '); SZM=$(cat "$OUT"/m_*.webp | wc -c | tr -d ' ')
printf '{"count":%s,"desktop_bytes":%s,"mobile_bytes":%s,"source":"%s"}\n' "$CNT" "$SZD" "$SZM" "$(basename "$IN")" > "$OUT/manifest.json"
cat "$OUT/manifest.json"
