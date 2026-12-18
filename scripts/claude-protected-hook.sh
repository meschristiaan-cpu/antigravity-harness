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

TAG_PREFIX="${HARNESS_T1_TAG:-harness-t1}"

resolve_lock_tag() {
  # 1. Active goal/<GOAL-ID> (or swarm goal/<GOAL-ID>-t2) branch
  local branch
  branch="$(git symbolic-ref --short HEAD 2>/dev/null || true)"
  if [[ "$branch" =~ ^goal/(GOAL-[0-9A-Za-z_-]+)$ ]]; then
    local raw_goal="${BASH_REMATCH[1]}"
    if git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}/${raw_goal}" >/dev/null; then
      echo "${TAG_PREFIX}/${raw_goal}"
      return
    fi
    local base_goal
    base_goal="$(printf '%s' "$raw_goal" | sed -E 's/-t[0-9]+[a-z]?$//')"
    if [[ "$base_goal" != "$raw_goal" ]] && git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}/${base_goal}" >/dev/null; then
      echo "${TAG_PREFIX}/${base_goal}"
      return
    fi
  fi

  # On a goal/<GOAL-ID> branch only that goal's own tag applies: a new goal branched
  # from a commit that still carries another goal's unreleased tag must not inherit it.
  local on_goal_branch=0
  [[ "$branch" =~ ^goal/GOAL- ]] && on_goal_branch=1

  # 2. Ancestor goal-scoped tag reachable from HEAD
  local merged_tag=""
  if (( on_goal_branch == 0 )); then
    merged_tag="$(git tag --merged HEAD --sort=-creatordate --list "${TAG_PREFIX}/*" 2>/dev/null | head -n 1 || true)"
  fi
  if [[ -n "$merged_tag" ]]; then
    echo "$merged_tag"
    return
  fi

  # 3. Legacy global fallback tag
  if git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}" >/dev/null; then
    echo "${TAG_PREFIX}"
    return
  fi
}

TAG="$(resolve_lock_tag)"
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

is_protected_path() {
  local path="$1"
  local lower_path
  lower_path="$(printf '%s' "$path" | tr '[:upper:]' '[:lower:]')"

  # Protected exact files
  if [[ "$path" == "docs/INVARIANTS.md" ]] || [[ "$path" == "scripts/harness.env" ]]; then
    return 0
  fi

  # Protected scripts/*.sh
  if [[ "$path" == scripts/*.sh ]] || [[ "$path" == scripts/*/*.sh ]]; then
    return 0
  fi

  # Protected goals/*/spec.md
  if [[ "$path" =~ ^goals/[^/]+/spec\.md$ ]]; then
    return 0
  fi

  # Protected *contract* test files (never false-positive on harness docs/skills or domain models)
  case "$lower_path" in
    .agents/*|.antigravity/*|.claude/*|docs/*|goals/*|evals/*)
      return 1
      ;;
  esac
  if [[ "$lower_path" == *contract* ]]; then
    local base
    base="$(basename "$lower_path")"
    if [[ "$lower_path" =~ (^|/)(test|tests|__tests__|spec|specs|e2e)/ ]] \
      || [[ "$base" =~ (test|spec) ]]; then
      return 0
    fi
  fi

  return 1
}

if is_protected_path "$REL_PATH"; then
  echo "BLOCKED (exit 2): Cannot modify protected path '${REL_PATH}' while T1 lock '${TAG}' is active." >&2
  echo "Follow the Contract Amendment Protocol via [ROLE: ORCHESTRATOR] instead of editing locked files." >&2
  exit 2
fi

exit 0
