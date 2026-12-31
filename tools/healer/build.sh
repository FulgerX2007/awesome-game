#!/bin/sh
# Builds all pictures of «The Healer» from the unpacked asset pack: tools/healer/build.sh PACK
# Sheets that are drawn or recoloured use sprites cut before them, so the cutting is done between the steps.
set -e
PACK="$(cd "$1" && pwd)"
cd "$(dirname "$0")/../.."
cut() { python3 -B tools/healer/slice.py "$PACK" "$1" > /dev/null; }
cut cut; node tools/healer/draw.cjs 10 11 12 13 14 15 23 25 28 29; python3 -B tools/healer/remake.py
cut drawn; node tools/healer/draw.cjs 24
cut drawn; python3 -B tools/healer/atlas.py
