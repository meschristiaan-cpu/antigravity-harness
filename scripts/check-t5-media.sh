#!/usr/bin/env bash
set -euo pipefail

# Lightweight mechanical sanity gate for committed T5 visual QA media.
#
# Usage:
#   ./scripts/check-t5-media.sh [media_root_or_goal_dir]
#
# Checks each goal media folder (e.g., docs/media/goal-001/):
#   1. Contains at least one non-empty screenshot (.png/.jpg/.jpeg/.webp).
#   2. No 0-byte screenshot or video files.
#   3. No byte-identical duplicate screenshots within the same goal folder
#      (catches silent no-op before/after captures).
#   4. Any video (.mp4/.webm/.mov) is non-empty and <= HARNESS_T5_MAX_VIDEO_MB (default 15 MB).
#   5. Unless HARNESS_COMMIT_DEMO_VIDEO=true, no goal video is added on this branch: T5 videos
#      belong in the PR, not git (the /demo-media set under <media>/demo/ is exempt).
#
# Skips cleanly (exit 0) when no media directory exists (e.g., headless repos or template repo).
#
# Exit codes:
#   0 = all checked T5 media directories are sane (or none present)
#   1 = environment / usage error
#   5 = T5 media sanity violation detected

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

MEDIA_ROOT="${1:-${HARNESS_T5_DEMO_MEDIA_DIR:-docs/media}}"
MAX_VIDEO_MB="${HARNESS_T5_MAX_VIDEO_MB:-15}"

if ! [[ "$MAX_VIDEO_MB" =~ ^[0-9]+$ ]] || (( MAX_VIDEO_MB <= 0 )); then
  echo "ERROR: HARNESS_T5_MAX_VIDEO_MB must be a positive integer (got '${MAX_VIDEO_MB}')." >&2
  exit 1
fi
MAX_VIDEO_BYTES=$(( MAX_VIDEO_MB * 1024 * 1024 ))

if [[ ! -d "$MEDIA_ROOT" ]]; then
  echo "OK: No T5 media directory at '${MEDIA_ROOT}' (headless or no committed UI media)."
  exit 0
fi

hash_file() {
  local f="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$f" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$f" | awk '{print $1}'
  else
    echo "ERROR: Neither sha256sum nor shasum is available." >&2
    exit 1
  fi
}

file_size_bytes() {
  wc -c < "$1" | tr -d '[:space:]'
}

declare -a TARGET_DIRS=()
# If caller passed a specific goal directory (contains files directly) or subdirectories exist
shopt -s nullglob
subdirs=("$MEDIA_ROOT"/*/)
shopt -u nullglob

if (( ${#subdirs[@]} > 0 )); then
  for d in "${subdirs[@]}"; do
    TARGET_DIRS+=("${d%/}")
  done
else
  # Treat MEDIA_ROOT itself as a single goal media directory if it contains any files
  if [[ -n "$(find "$MEDIA_ROOT" -maxdepth 1 -type f -print -quit)" ]]; then
    TARGET_DIRS+=("${MEDIA_ROOT%/}")
  fi
fi

if (( ${#TARGET_DIRS[@]} == 0 )); then
  echo "OK: No goal media folders under '${MEDIA_ROOT}'."
  exit 0
fi

declare -a VIOLATIONS=()
CHECKED_DIRS=0

for dir in "${TARGET_DIRS[@]}"; do
  CHECKED_DIRS=$((CHECKED_DIRS + 1))
  img_count=0
  SEEN_HASHES=""   # "<sha256> <file>" lines (Bash 3.2 has no associative arrays)

  while IFS= read -r -d '' f; do
    size="$(file_size_bytes "$f")"
    lower="$(printf '%s' "$f" | tr '[:upper:]' '[:lower:]')"
    case "$lower" in
      *.png|*.jpg|*.jpeg|*.webp)
        img_count=$((img_count + 1))
        if (( size == 0 )); then
          VIOLATIONS+=("${f}: Empty (0-byte) screenshot")
          continue
        fi
        h="$(hash_file "$f")"
        first="$(awk -v h="$h" '$1 == h { sub(/^[^ ]+ /, ""); print; exit }' <<< "$SEEN_HASHES")"
        if [[ -n "$first" ]]; then
          VIOLATIONS+=("${f}: Byte-identical duplicate screenshot of '${first}' (sha256: ${h:0:12})")
        else
          SEEN_HASHES+="${h} ${f}"$'\n'
        fi
        ;;
      *.mp4|*.webm|*.mov)
        if (( size == 0 )); then
          VIOLATIONS+=("${f}: Empty (0-byte) video file")
        elif (( size > MAX_VIDEO_BYTES )); then
          VIOLATIONS+=("${f}: Video exceeds ${MAX_VIDEO_MB}MB cap ($(( size / 1024 / 1024 ))MB); shorten/compress or set HARNESS_COMMIT_DEMO_MEDIA=false")
        fi
        ;;
    esac
  done < <(find "$dir" -maxdepth 1 -type f -print0 | sort -z)


  if (( img_count == 0 )); then
    VIOLATIONS+=("${dir}: Contains no screenshots (.png/.jpg/.jpeg/.webp)")
  fi
done

if [[ "${HARNESS_COMMIT_DEMO_VIDEO:-false}" != "true" ]]; then
  BASE=""
  # shellcheck source=harness-lib.sh
  source "$SCRIPT_DIR/harness-lib.sh"
  ref="$(harness_default_base_ref)"
  [[ -n "$ref" ]] && BASE="$(git merge-base HEAD "$ref" 2>/dev/null || true)"
  while IFS= read -r f; do
    [[ -z "$f" || "$f" == "${MEDIA_ROOT%/}/demo/"* ]] && continue
    case "$(printf '%s' "$f" | tr '[:upper:]' '[:lower:]')" in
      *.mp4|*.webm|*.mov)
        VIOLATIONS+=("${f}: Video added on this branch; attach it to the PR instead, or set HARNESS_COMMIT_DEMO_VIDEO=true") ;;
    esac
  done < <({
    [[ -n "$BASE" ]] && git diff --name-only --diff-filter=A "$BASE" -- "$MEDIA_ROOT" 2>/dev/null
    git diff --cached --name-only --diff-filter=A -- "$MEDIA_ROOT" 2>/dev/null
    git ls-files --others --exclude-standard -- "$MEDIA_ROOT" 2>/dev/null
  } | sort -u)
fi

if (( ${#VIOLATIONS[@]} > 0 )); then
  echo "BLOCKED (exit 5): T5 media sanity violations in '${MEDIA_ROOT}':" >&2
  for v in "${VIOLATIONS[@]}"; do
    echo "  - ${v}" >&2
  done
  echo "Re-capture and visually inspect screenshots/video with view_file before T6." >&2
  exit 5
fi

echo "OK: Checked ${CHECKED_DIRS} T5 media folder(s) under '${MEDIA_ROOT}' (non-empty, unique screenshots, video size within ${MAX_VIDEO_MB}MB)."
exit 0
