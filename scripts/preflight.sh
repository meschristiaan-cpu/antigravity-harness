#!/usr/bin/env bash
set -euo pipefail

# One preflight at the start of every goal step, so a run fails once and early
# instead of mid-step. Runs every start-of-step gate, reports every problem, and
# exits with the first failing gate's code:
#   1 = scripts/harness.env not configured (pre-merge-check.sh would fail closed)
#   7 = goal branch not clean or not in sync with the remote (goal-sync.sh --check)
#   6 = an unmerged `Depends on` goal (check-goal-deps.sh; only before the T1 lock)
#   2 = protected path changed since the T1 lock (check-protected-paths.sh)
# In a shallow clone it first fetches the history the T1 lock needs.
#
# Usage: ./scripts/preflight.sh [GOAL-ID]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: preflight.sh must be run inside a git repository." >&2
  exit 1
fi
cd "$REPO_ROOT"

unset HARNESS_BUILD_CMD HARNESS_LINT_CMD HARNESS_TEST_CMD
if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi
# shellcheck source=harness-lib.sh
source "$SCRIPT_DIR/harness-lib.sh"

GOAL_ID="${1:-}"
if [[ -z "$GOAL_ID" ]]; then
  BRANCH="$(git symbolic-ref --quiet --short HEAD 2>/dev/null || true)"
  if [[ "$BRANCH" =~ ^goal/(GOAL-[0-9A-Za-z_-]+)$ ]]; then
    GOAL_ID="$(printf '%s' "${BASH_REMATCH[1]}" | sed -E 's/-t[0-9]+[a-z]?$//')"
  else
    declare -a GOAL_DIRS=()
    for d in goals/GOAL-*; do
      [[ -d "$d" && "$d" != "goals/GOAL-TEMPLATE" ]] && GOAL_DIRS+=("$(basename "$d")")
    done
    (( ${#GOAL_DIRS[@]} == 1 )) && GOAL_ID="${GOAL_DIRS[0]}"
  fi
fi

FIRST_RC=0
declare -a REPORT=()
record() {
  local rc="$1" name="$2" out="$3"
  if (( rc == 0 )); then
    REPORT+=("OK    ${name}")
  else
    REPORT+=("FAIL  ${name} (exit ${rc})")
    while IFS= read -r line; do
      [[ -n "$line" ]] && REPORT+=("        ${line}")
    done <<< "$out"
    (( FIRST_RC == 0 )) && FIRST_RC="$rc"
  fi
  return 0
}

if [[ -n "${HARNESS_BUILD_CMD:-}" && -n "${HARNESS_LINT_CMD:-}" && -n "${HARNESS_TEST_CMD:-}" ]]; then
  record 0 "harness.env configured" ""
else
  record 1 "harness.env configured" "Set HARNESS_BUILD_CMD, HARNESS_LINT_CMD and HARNESS_TEST_CMD (run /project-configuration)."
fi

set +e
OUT="$("$SCRIPT_DIR/goal-sync.sh" --check 2>&1)"; RC=$?
set -e
record "$RC" "goal branch clean and in sync" "$OUT"

LOCK_GOAL="$(harness_resolve_lock "$GOAL_ID")"
if [[ -n "$LOCK_GOAL" ]]; then
  LOCK_BASE="$(harness_lock_sha "$LOCK_GOAL")"
  if ! git cat-file -e "${LOCK_BASE}^{commit}" 2>/dev/null \
     && [[ "$(git rev-parse --is-shallow-repository 2>/dev/null)" == "true" ]]; then
    git fetch --quiet --unshallow "${HARNESS_REMOTE:-origin}" 2>/dev/null || true
  fi
elif [[ -n "$GOAL_ID" && -f "goals/${GOAL_ID}/spec.md" ]]; then
  set +e
  OUT="$("$SCRIPT_DIR/check-goal-deps.sh" "$GOAL_ID" 2>&1)"; RC=$?
  set -e
  record "$RC" "${GOAL_ID} dependencies merged" "$OUT"
fi

set +e
OUT="$("$SCRIPT_DIR/check-protected-paths.sh" ${GOAL_ID:+"$GOAL_ID"} 2>&1)"; RC=$?
set -e
record "$RC" "protected paths unchanged since T1 lock" "$OUT"

echo "Preflight${GOAL_ID:+ for ${GOAL_ID}}:"
printf '  %s\n' "${REPORT[@]}"
if (( FIRST_RC != 0 )); then
  echo "Step refused (exit ${FIRST_RC}). Fix every FAIL above, then rerun ./scripts/preflight.sh." >&2
  exit "$FIRST_RC"
fi
echo "OK: ready to start the step."
