#!/usr/bin/env bash
set -euo pipefail

# Mechanically block edits to protected paths once a T1 lock tag is pinned.
# Resolves goal-scoped tags (harness-t1/GOAL-XXX) from optional arg, active
# goal/GOAL-XXX (or a track branch goal/GOAL-XXX-t2) branch, merged ancestor tag, or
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


# shellcheck source=harness-lib.sh
source "$SCRIPT_DIR/harness-lib.sh"
TAG="$(harness_resolve_lock_tag "$GOAL_ARG")"

if [[ -z "$TAG" ]]; then
  echo "INFO: No active '${TAG_PREFIX}' lock tag for current branch; protected-path lock inactive."
  exit 0
fi


declare -a VIOLATIONS=()

check_list() {
  local state="$1"
  local list="$2"
  local file
  while IFS= read -r file; do
    [[ -z "$file" ]] && continue
    if harness_is_protected_path "$file"; then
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
