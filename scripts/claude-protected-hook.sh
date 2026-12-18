#!/usr/bin/env bash
set -euo pipefail

# Claude Code PreToolUse hook for Edit|Write tool calls.
# Reads Claude Code hook JSON from stdin and blocks edits to protected paths
# BEFORE hitting disk whenever a T1 lock tag (harness-t1/GOAL-XXX) is active.
#
# Exit codes (Claude Code hook protocol):
#   0 = allow tool call
#   2 = block tool call and feed stderr message back to Claude

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  exit 0
fi

cd "$REPO_ROOT"
REPO_ROOT_PHYS="$(pwd -P)"

# The lock tag prefix comes from harness.env only, never from the caller's environment
# (an exported HARNESS_T1_TAG would otherwise silently disable the lock).
unset HARNESS_T1_TAG
if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

# shellcheck disable=SC2034 # read by harness-lib.sh
TAG_PREFIX="${HARNESS_T1_TAG:-harness-t1}"


# shellcheck source=harness-lib.sh
source "$SCRIPT_DIR/harness-lib.sh"
TAG="$(harness_resolve_lock_tag)"
if [[ -z "$TAG" ]]; then
  exit 0
fi

INPUT_JSON="$(cat)"
if [[ -z "$INPUT_JSON" ]]; then
  exit 0
fi

extract_file_path() {
  local json="$1"
  if command -v jq >/dev/null 2>&1; then
    printf '%s' "$json" | jq -r '.tool_input.file_path // empty' 2>/dev/null || true
    return
  fi
  if command -v python3 >/dev/null 2>&1; then
    printf '%s' "$json" | python3 -c 'import json,sys
try:
    d = json.load(sys.stdin)
    print((d.get("tool_input") or {}).get("file_path") or "", end="")
except Exception:
    pass' 2>/dev/null || true
    return
  fi
}

RAW_PATH="$(extract_file_path "$INPUT_JSON")"
if [[ -z "$RAW_PATH" ]]; then
  exit 0
fi

# Normalize Windows separators and strip repository root / leading ./
REL_PATH="${RAW_PATH//\\//}"
if [[ "$REL_PATH" == "${REPO_ROOT}/"* ]]; then
  REL_PATH="${REL_PATH#"${REPO_ROOT}/"}"
elif [[ "$REL_PATH" == "${REPO_ROOT_PHYS}/"* ]]; then
  REL_PATH="${REL_PATH#"${REPO_ROOT_PHYS}/"}"
fi
while [[ "$REL_PATH" == ./* ]]; do
  REL_PATH="${REL_PATH#./}"
done


if harness_is_protected_path "$REL_PATH"; then
  echo "BLOCKED (exit 2): Cannot modify protected path '${REL_PATH}' while T1 lock '${TAG}' is active." >&2
  echo "Follow the Contract Amendment Protocol via [ROLE: ORCHESTRATOR] instead of editing locked files." >&2
  exit 2
fi

exit 0
