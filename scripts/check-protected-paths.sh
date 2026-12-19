#!/usr/bin/env bash
set -euo pipefail

# Mechanically block edits to protected paths once a T1 lock is committed.
# The lock is goals/<GOAL-ID>/t1.lock at HEAD (see harness-lib.sh): from an optional
# GOAL-ID arg, the goal/GOAL-XXX (or track goal/GOAL-XXX-t2) branch's own lock, or any
# lock the current branch carries.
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

GOAL_ARG="${1:-}"

# shellcheck source=harness-lib.sh
source "$SCRIPT_DIR/harness-lib.sh"
LOCK_GOAL="$(harness_resolve_lock "$GOAL_ARG")"

if [[ -z "$LOCK_GOAL" ]]; then
  echo "INFO: No committed T1 lock (goals/*/t1.lock) for current branch; protected-path lock inactive."
  exit 0
fi

LOCK_FILE="goals/${LOCK_GOAL}/t1.lock"
LOCK_BASE="$(harness_lock_sha "$LOCK_GOAL")"
if ! git cat-file -e "${LOCK_BASE}^{commit}" 2>/dev/null; then
  echo "ERROR: Locked commit '${LOCK_BASE}' from ${LOCK_FILE} is not in this clone." >&2
  echo "Fetch full history (git fetch --unshallow, or ./scripts/preflight.sh) and retry." >&2
  exit 1
fi
# The lock file must be exactly what lock-t1.sh wrote: the commit that last changed it
# sits directly on the locked commit. A hand-edited SHA would hide earlier tampering.
LOCK_COMMIT="$(git log -n 1 --format=%H HEAD -- "$LOCK_FILE")"
if [[ "$(git rev-parse "${LOCK_COMMIT}^" 2>/dev/null)" != "$(git rev-parse "$LOCK_BASE")" ]]; then
  echo "BLOCKED (exit 2): ${LOCK_FILE} was not written by lock-t1.sh (its commit does not sit on ${LOCK_BASE:0:7})." >&2
  echo "Restore it, or re-lock through the Contract Amendment Protocol (lock-t1.sh --force)." >&2
  exit 2
fi
TAG="${LOCK_GOAL} T1 lock @ ${LOCK_BASE:0:7}"
# A re-lock (lock-t1.sh --force) is a human-approved amendment; surface every one so
# T5 can match each to its ADR in goals/<GOAL-ID>/decisions.md.
RELOCKS="$(git log --format=%s HEAD -- "$LOCK_FILE" | grep -c 're-lock' || true)"
if (( RELOCKS > 0 )); then
  echo "NOTICE: ${LOCK_GOAL} contract was re-locked ${RELOCKS} time(s); each needs an amendment ADR in goals/${LOCK_GOAL}/decisions.md."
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

COMMITTED="$(git diff --name-only --no-renames "${LOCK_BASE}..HEAD" | grep -vxF "$LOCK_FILE" || true)"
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
