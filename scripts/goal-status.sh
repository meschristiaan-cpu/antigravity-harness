#!/usr/bin/env bash
set -euo pipefail

# Read-only live Git ground-truth snapshot for crash-safe session resumption.
# Run as [ROLE: ORCHESTRATOR]'s first step on /goal entry or resume.
#
# Usage: ./scripts/goal-status.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: goal-status.sh must be run inside a git repository." >&2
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

# shellcheck disable=SC2034 # read by harness-lib.sh
TAG_PREFIX="${HARNESS_T1_TAG:-harness-t1}"
MAX_ATTEMPTS="${HARNESS_MAX_LOOP_ATTEMPTS:-3}"

BRANCH="$(git symbolic-ref --short HEAD 2>/dev/null || git rev-parse --short HEAD 2>/dev/null || echo 'unborn')"

# Detect active goal from branch name or goals/GOAL-* directory
ACTIVE_GOAL=""
if [[ "$BRANCH" =~ ^goal/(GOAL-[0-9A-Za-z_-]+)$ ]]; then
  RAW_GOAL="${BASH_REMATCH[1]}"
  ACTIVE_GOAL="$(printf '%s' "$RAW_GOAL" | sed -E 's/-t[0-9]+[a-z]?$//')"
else
  declare -a GOAL_DIRS=()
  for d in goals/GOAL-*; do
    [[ -d "$d" ]] || continue
    [[ "$d" == "goals/GOAL-TEMPLATE" ]] && continue
    GOAL_DIRS+=("$(basename "$d")")
  done
  if (( ${#GOAL_DIRS[@]} == 1 )); then
    ACTIVE_GOAL="${GOAL_DIRS[0]}"
  elif (( ${#GOAL_DIRS[@]} > 1 )); then
    ACTIVE_GOAL="multiple (${GOAL_DIRS[*]})"
  fi
fi

# Resolve active T1 lock tag (same rules as check-protected-paths.sh)
# shellcheck source=harness-lib.sh
source "$SCRIPT_DIR/harness-lib.sh"
LOCK_TAG="$(harness_resolve_lock_tag)"

# Commits since lock
COMMITS_SINCE_LOCK="0"
RECENT_COMMITS=""
LOCK_SHA=""
if [[ -n "$LOCK_TAG" ]]; then
  LOCK_SHA="$(git rev-parse --short "refs/tags/${LOCK_TAG}^{commit}" 2>/dev/null || true)"
  COMMITS_SINCE_LOCK="$(git rev-list --count "${LOCK_TAG}..HEAD" 2>/dev/null || echo '0')"
  RECENT_COMMITS="$(git log --oneline -n 5 "${LOCK_TAG}..HEAD" 2>/dev/null || true)"
fi

# Working tree cleanliness
DIRTY_COUNT="$(git status --porcelain | wc -l | tr -d '[:space:]')"

# TDD loop attempts
GIT_DIR="$(git rev-parse --git-dir)"
ATTEMPT_FILE="${GIT_DIR}/harness-loop-attempts"
ATTEMPTS="0"
if [[ -f "$ATTEMPT_FILE" ]]; then
  VAL="$(head -n 1 "$ATTEMPT_FILE" | tr -d '[:space:]')"
  if [[ "$VAL" =~ ^[0-9]+$ ]]; then
    ATTEMPTS="$VAL"
  fi
fi

# Protected paths check
set +e
"$SCRIPT_DIR/check-protected-paths.sh" >/dev/null 2>&1
PROTECTED_RC=$?
set -e

# Tier-1 ACTIVE_STATE.md line budget
ACTIVE_STATE_LINES="missing"
if [[ -f "docs/ACTIVE_STATE.md" ]]; then
  ACTIVE_STATE_LINES="$(wc -l < docs/ACTIVE_STATE.md | tr -d '[:space:]')/40"
fi

# Harness env config state
ENV_CONFIGURED="unconfigured (fail-closed)"
if [[ -n "${HARNESS_BUILD_CMD:-}" && -n "${HARNESS_LINT_CMD:-}" && -n "${HARNESS_TEST_CMD:-}" ]]; then
  ENV_CONFIGURED="configured"
fi

# Goal dependencies (exit 6 = waiting on an unmerged goal)
DEPS_STATUS=""
DEPS_RC=0
if [[ -n "$ACTIVE_GOAL" && "$ACTIVE_GOAL" != multiple* && -f "goals/${ACTIVE_GOAL}/spec.md" ]]; then
  set +e
  DEPS_OUT="$("$SCRIPT_DIR/check-goal-deps.sh" "$ACTIVE_GOAL" 2>&1)"
  DEPS_RC=$?
  set -e
  if (( DEPS_RC == 0 )); then
    DEPS_STATUS="ready"
  else
    DEPS_STATUS="waiting on $(grep -oE '^  - GOAL-[0-9][0-9A-Za-z_]*' <<< "$DEPS_OUT" | sed 's/^  - //' | paste -sd ',' - | sed 's/,/, /g')"
  fi
fi

# Remote sync of the goal branch from the last fetch (read-only; goal-sync.sh --check fetches)
REMOTE="${HARNESS_REMOTE:-origin}"
SYNC_STATUS=""
SYNC_AHEAD=0
if [[ "${HARNESS_REQUIRE_PUSH:-true}" == "false" ]]; then
  SYNC_STATUS="not required (HARNESS_REQUIRE_PUSH=false)"
elif ! git remote get-url "$REMOTE" >/dev/null 2>&1; then
  SYNC_STATUS="no remote '${REMOTE}' (goal-sync.sh exits 7)"
elif git rev-parse --verify --quiet "refs/remotes/${REMOTE}/${BRANCH}" >/dev/null; then
  SYNC_COUNTS="$(git rev-list --left-right --count "HEAD...${REMOTE}/${BRANCH}")"
  SYNC_AHEAD="${SYNC_COUNTS%%[[:space:]]*}"
  SYNC_BEHIND="${SYNC_COUNTS##*[[:space:]]}"
  if (( SYNC_AHEAD == 0 && SYNC_BEHIND == 0 )); then
    SYNC_STATUS="in sync with ${REMOTE}/${BRANCH} (as of last fetch)"
  else
    SYNC_STATUS="${SYNC_AHEAD} unpushed, ${SYNC_BEHIND} behind ${REMOTE}/${BRANCH} (as of last fetch)"
  fi
else
  SYNC_STATUS="${BRANCH} not on ${REMOTE} yet"
fi

# Resume pointer: the "Next:" line the orchestrator updates in progress.md at every push
PROGRESS_NEXT=""
if [[ -n "$ACTIVE_GOAL" && "$ACTIVE_GOAL" != multiple* && -f "goals/${ACTIVE_GOAL}/progress.md" ]]; then
  PROGRESS_NEXT="$(sed -nE 's/^[-*[:space:]]*(\*\*)?Next:(\*\*)?[[:space:]]*//p' "goals/${ACTIVE_GOAL}/progress.md" | head -n 1 || true)"
fi

# Determine suggested next step
NEXT_STEP="Ready for /draft-goal"
if (( PROTECTED_RC == 2 )); then
  NEXT_STEP="HALT: Protected path violation (exit 2) — revert or run Audited Contract Amendment Protocol"
elif (( ATTEMPTS >= MAX_ATTEMPTS )); then
  NEXT_STEP="HALT: TDD circuit breaker tripped (${ATTEMPTS}/${MAX_ATTEMPTS}) — escalate to debugger-escalation"
elif (( SYNC_AHEAD > 0 )); then
  NEXT_STEP="PUSH: the last step's commits are not on ${REMOTE}; run ./scripts/goal-sync.sh --push <STEP> before the next step"
elif [[ -n "$LOCK_TAG" ]]; then
  NEXT_STEP="Locked at ${LOCK_TAG}; resume at ${PROGRESS_NEXT:-the active track (T2–T5)} (stage card in .agents/skills/orchestrator-control/stages/)"
elif (( DEPS_RC == 6 )); then
  NEXT_STEP="WAIT: ${ACTIVE_GOAL} is ${DEPS_STATUS} (merge those first, or pick a READY goal via ./scripts/check-goal-deps.sh)"
elif [[ -n "$ACTIVE_GOAL" && "$ACTIVE_GOAL" != multiple* && -f "goals/${ACTIVE_GOAL}/spec.md" ]]; then
  NEXT_STEP="Goal drafted (${ACTIVE_GOAL}); obtain T0c sign-off then execute T1 + ./scripts/lock-t1.sh ${ACTIVE_GOAL}"
fi

echo "=== Antigravity Harness Status ==="
echo "Branch:              ${BRANCH}"
echo "Active Goal:         ${ACTIVE_GOAL:-none}"
if [[ -n "$LOCK_TAG" ]]; then
  echo "T1 Lock Tag:         ${LOCK_TAG} (${LOCK_SHA})"
  echo "Commits Since Lock:  ${COMMITS_SINCE_LOCK}"
else
  echo "T1 Lock Tag:         unlocked"
fi
if [[ -n "$DEPS_STATUS" ]]; then
  echo "Dependencies:        ${DEPS_STATUS}"
fi
if (( DIRTY_COUNT == 0 )); then
  echo "Working Tree:        clean"
else
  echo "Working Tree:        ${DIRTY_COUNT} uncommitted change(s)"
fi
echo "Remote Sync:         ${SYNC_STATUS}"
echo "TDD Loop Attempts:   ${ATTEMPTS}/${MAX_ATTEMPTS}"
if (( PROTECTED_RC == 0 )); then
  echo "Protected Paths:     OK"
else
  echo "Protected Paths:     VIOLATION (exit ${PROTECTED_RC})"
fi
echo "Harness Env:         ${ENV_CONFIGURED}"
echo "Default Model:       ${HARNESS_DEFAULT_MODEL:-inherit} (browser: ${HARNESS_MODEL_BROWSER:-flash})"
echo "ACTIVE_STATE.md:     ${ACTIVE_STATE_LINES} lines"
if [[ -n "$PROGRESS_NEXT" ]]; then
  echo "Progress Next:       ${PROGRESS_NEXT}"
fi
echo "Suggested Next Step: ${NEXT_STEP}"
if [[ -n "$RECENT_COMMITS" ]]; then
  echo "Recent Commits Since Lock:"
  while IFS= read -r line; do
    echo "  ${line}"
  done <<< "$RECENT_COMMITS"
fi
