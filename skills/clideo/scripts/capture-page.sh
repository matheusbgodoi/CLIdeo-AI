#!/usr/bin/env bash
# Screenshot a web page for b-roll (e.g. a GitHub repo) with headless Chrome:
# dark mode, 2x pixel density, temporary profile (never the user's), hard timeout.
#   scripts/capture-page.sh <url> <out.png> [css_height=3600] [css_width=1100] [light]
# Notes: GitHub never goes idle, so --virtual-time-budget hangs; a fixed
# --timeout wait is used instead. Output width = 2 x css_width.
set -euo pipefail
url="$1"; out="$2"; height="${3:-3600}"; width="${4:-1100}"; theme="${5:-dark}"
chrome="${CHROME_BIN:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
if [[ ! -x "$chrome" ]]; then
  for c in google-chrome chromium chromium-browser; do command -v "$c" >/dev/null && chrome="$(command -v "$c")" && break; done
fi
profile="$(mktemp -d)"
trap 'rm -rf "$profile"' EXIT
dark=(); [[ "$theme" == "dark" ]] && dark=(--force-dark-mode)
case "$out" in /*) abs="$out" ;; *) abs="$PWD/$out" ;; esac
perl -e 'alarm 60; exec @ARGV' "$chrome" --headless=new --disable-gpu --no-first-run --no-default-browser-check \
  --user-data-dir="$profile" --hide-scrollbars "${dark[@]}" --window-size="${width},${height}" \
  --force-device-scale-factor=2 --timeout=7000 --screenshot="$abs" "$url" >/dev/null 2>&1 || true
[[ -s "$abs" ]] || { echo "capture failed: $url" >&2; exit 1; }
echo "$abs"
