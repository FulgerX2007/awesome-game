#!/usr/bin/env bash
# Глубина on Godot: renders the sounds, runs the tests and exports the game to web/deep-godot/.
#   GODOT=/path/to/godot-4.7.2 tools/deep-godot/build.sh
# Needs Godot 4.7.2 with its web export templates, and Python 3.
# The engine goes to web/godot/, shared with the other Godot games (tools/godot-web/export.sh).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
GODOT="${GODOT:-godot}"

cd "$ROOT"
python3 tools/deep-godot/sounds.py
"$GODOT" --headless --path godot/deep --import >/dev/null 2>&1 || true
"$GODOT" --headless --path godot/deep -s res://tests/run.gd

tools/godot-web/export.sh godot/deep web/deep-godot
