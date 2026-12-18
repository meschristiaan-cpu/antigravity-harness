#!/usr/bin/env bash
# Shared helpers for harness scripts. Source it; do not execute it.
# Callers must set TAG_PREFIX (from harness.env) and run inside the repo root.

# 0 if the repo-relative path is a *contract* test (never harness docs/skills or
# non-test domain files such as src/models/contract.ts).
harness_is_contract_test_file() {
  local lower_path base
  lower_path="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
  case "$lower_path" in
    .agents/*|.antigravity/*|.claude/*|docs/*|goals/*|evals/*) return 1 ;;
  esac
  [[ "$lower_path" == *contract* ]] || return 1
  base="$(basename "$lower_path")"
  [[ "$lower_path" =~ (^|/)(test|tests|__tests__|spec|specs|e2e)/ ]] || [[ "$base" =~ (test|spec) ]]
}

# 0 if the repo-relative path is frozen while a T1 lock is active.
harness_is_protected_path() {
  local path="$1"
  [[ "$path" == "docs/INVARIANTS.md" || "$path" == "scripts/harness.env" ]] && return 0
  [[ "$path" == scripts/*.sh ]] && return 0
  [[ "$path" =~ ^goals/[^/]+/spec\.md$ ]] && return 0
  harness_is_contract_test_file "$path"
}

# Prints the active lock tag (empty if none). Order: explicit GOAL-ID arg, the
# current goal/<GOAL-ID>[-tN] branch's own tag, an ancestor goal tag (only when
# not on a goal branch), then the legacy global tag.
harness_resolve_lock_tag() {
  local goal_arg="${1:-}" branch raw_goal base_goal merged_tag g
  if [[ -n "$goal_arg" ]]; then
    git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}/${goal_arg}" >/dev/null && echo "${TAG_PREFIX}/${goal_arg}"
    return 0
  fi
  branch="$(git symbolic-ref --short HEAD 2>/dev/null || true)"
  if [[ "$branch" =~ ^goal/(GOAL-[0-9A-Za-z_-]+)$ ]]; then
    raw_goal="${BASH_REMATCH[1]}"
    base_goal="$(printf '%s' "$raw_goal" | sed -E 's/-t[0-9]+[a-z]?$//')"
    for g in "$raw_goal" "$base_goal"; do
      if git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}/${g}" >/dev/null; then
        echo "${TAG_PREFIX}/${g}"
        return 0
      fi
    done
  else
    # Another goal's unreleased tag must not lock a new goal branch, but it does lock others.
    merged_tag="$(git tag --merged HEAD --sort=-creatordate --list "${TAG_PREFIX}/*" 2>/dev/null | head -n 1 || true)"
    if [[ -n "$merged_tag" ]]; then
      echo "$merged_tag"
      return 0
    fi
  fi
  if git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}" >/dev/null; then
    echo "${TAG_PREFIX}"
  fi
  return 0
}
