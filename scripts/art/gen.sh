#!/usr/bin/env bash
# Generates one image with Codex image_gen and copies it to docs/art/raw/<name>.png.
# Usage: scripts/art/gen.sh <name> [reference-image ...]   (prompt read from docs/art/prompts/<name>.txt)
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NAME="$1"; shift
PROMPT_FILE="$ROOT/docs/art/prompts/$NAME.txt"
OUT="$ROOT/docs/art/raw/$NAME.png"
LOG="$ROOT/docs/art/raw/.logs/$NAME.jsonl"
mkdir -p "$(dirname "$LOG")"
IMG_ARGS=()
for ref in "$@"; do IMG_ARGS+=(-i "$ref"); done
{
  echo "Use your built-in image generation tool (image_gen) to create exactly one image. Do not write code, do not draw with scripts, do not edit any files. If image generation is unavailable, reply 'image_gen unavailable' and stop."
  echo
  cat "$PROMPT_FILE"
} | codex exec --json --skip-git-repo-check --sandbox workspace-write -C "$ROOT" "${IMG_ARGS[@]}" - > "$LOG" 2>&1
THREAD=$(grep -o '"thread_id":"[^"]*"' "$LOG" | head -1 | cut -d'"' -f4)
DIR="$HOME/.codex/generated_images/$THREAD"
SRC=$(ls -t "$DIR"/*.png 2>/dev/null | head -1)
if [ -z "$THREAD" ] || [ -z "$SRC" ]; then
  echo "FAIL $NAME thread=$THREAD (no image)"; tail -5 "$LOG"; exit 1
fi
cp "$SRC" "$OUT"
python - "$OUT" <<'PY'
import sys
from PIL import Image
im = Image.open(sys.argv[1]); print("OK", sys.argv[1], im.size, im.mode)
PY
