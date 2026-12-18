#!/usr/bin/env bash
set -euo pipefail

# Mechanically block edits to protected paths once a T1 lock tag is pinned.
# Resolves goal-scoped tags (harness-t1/GOAL-XXX) from optional arg, active
# goal/GOAL-XXX (or swarm goal/GOAL-XXX-t2) branch, merged ancestor tag, or
# legacy global harness-t1 fallback.
#
# Usage: ./scripts/check-protected-paths.sh [GOAL-ID]
#
# Exit codes:
#   0 = clean (or no active T1 lock tag for current branch)
#   1 = environment error (e.g., not a git repository)
#   2 = protected path violation detected

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: check-protected-paths.sh must be run inside a git repository." >&2
  exit 1
fi

cd "$REPO_ROOT"

# The lock tag prefix comes from harness.env only, never from the caller's environment
# (an exported HARNESS_T1_TAG would otherwise silently disable the lock).
unset HARNESS_T1_TAG
if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

TAG_PREFIX="${HARNESS_T1_TAG:-harness-t1}"
GOAL_ARG="${1:-}"

resolve_lock_tag() {
  local goal_arg="$1"

  # 1. Explicit GOAL-ID argument
  if [[ -n "$goal_arg" ]]; then
    if git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}/${goal_arg}" >/dev/null; then
      echo "${TAG_PREFIX}/${goal_arg}"
      return
    fi
    return
  fi

  # 2. Active goal/<GOAL-ID> (or swarm goal/<GOAL-ID>-t2) branch
  local branch
  branch="$(git symbolic-ref --short HEAD 2>/dev/null || true)"
  if [[ "$branch" =~ ^goal/(GOAL-[0-9A-Za-z_-]+)$ ]]; then
    local raw_goal="${BASH_REMATCH[1]}"
    if git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}/${raw_goal}" >/dev/null; then
      echo "${TAG_PREFIX}/${raw_goal}"
      return
    fi
    # Strip swarm track suffix (e.g. -t2, -t3, -t3b)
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

  # 3. Ancestor goal-scoped tag reachable from HEAD (safe across concurrent branches)
  local merged_tag=""
  if (( on_goal_branch == 0 )); then
    merged_tag="$(git tag --merged HEAD --sort=-creatordate --list "${TAG_PREFIX}/*" 2>/dev/null | head -n 1 || true)"
  fi
  if [[ -n "$merged_tag" ]]; then
    echo "$merged_tag"
    return
  fi

  # 4. Legacy global fallback tag (harness-t1)
  if git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}" >/dev/null; then
    echo "${TAG_PREFIX}"
    return
  fi
}

TAG="$(resolve_lock_tag "$GOAL_ARG")"

if [[ -z "$TAG" ]]; then
  echo "INFO: No active '${TAG_PREFIX}' lock tag for current branch; protected-path lock inactive."
  exit 0
fi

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

  # Protected *contract* test files (never false-positive on docs/, .agents/, .claude/, or non-test domain files like src/models/contract.ts)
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

declare -a VIOLATIONS=()

check_list() {
  local state="$1"
  local list="$2"
  local file
  while IFS= read -r file; do
    [[ -z "$file" ]] && continue
    if is_protected_path "$file"; then
      VIOLATIONS+=("[${state}] ${file}")
    fi
  done <<< "$list"
}

COMMITTED="$(git diff --name-only --no-renames "${TAG}..HEAD" || true)"
STAGED="$(git diff --cached --name-only --no-renames || true)"
UNSTAGED="$(git diff --name-only --no-renames || true)"
UNTRACKED="$(git ls-files --others --exclude-standard || true)"

check_list "committed" "$COMMITTED"
check_list "staged" "$STAGED"
check_list "unstaged" "$UNSTAGED"
check_list "untracked" "$UNTRACKED"

if (( ${#VIOLATIONS[@]} > 0 )); then
  echo "BLOCKED (exit 2): Protected path modification detected after '${TAG}' lock!" >&2
  for v in "${VIOLATIONS[@]}"; do
    echo "  - ${v}" >&2
  done
  echo "Revert unauthorized edits or follow the Contract Amendment Protocol via [ROLE: ORCHESTRATOR]." >&2
  exit 2
fi

echo "OK: No protected paths modified since '${TAG}'."
exit 0
