#!/usr/bin/env bash
set -euo pipefail

# Script-owned bounded TDD retry loop with persistent attempt tracking.
# Persists attempts in $(git rev-parse --git-dir)/harness-loop-attempts.
#
# Usage:
#   ./scripts/tdd-loop.sh "<scoped_test_cmd>"
#   ./scripts/tdd-loop.sh --reset
#   ./scripts/tdd-loop.sh --status
#
# Exit codes:
#   0 = test passed (or --reset / --status succeeded)
#   1 = test failed, retry budget still remaining
#   2 = protected path violation detected
#   3 = circuit breaker tripped -> escalate to [ROLE: DEBUGGER]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: tdd-loop.sh must be run inside a git repository." >&2
  exit 1
fi

cd "$REPO_ROOT"

if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

MAX_ATTEMPTS="${HARNESS_MAX_LOOP_ATTEMPTS:-3}"
GIT_DIR="$(git rev-parse --git-dir)"
ATTEMPT_FILE="${GIT_DIR}/harness-loop-attempts"

read_attempts() {
  if [[ -f "$ATTEMPT_FILE" ]]; then
    local val
    val="$(tr -d '[:space:]' < "$ATTEMPT_FILE")"
    if [[ "$val" =~ ^[0-9]+$ ]]; then
      echo "$val"
      return
    fi
  fi
  echo "0"
}

case "${1:-}" in
  --reset)
    rm -f "$ATTEMPT_FILE"
    echo "OK: Reset TDD loop attempt counter (${ATTEMPT_FILE})."
    exit 0
    ;;
  --status)
    echo "TDD loop attempts: $(read_attempts)/${MAX_ATTEMPTS} (${ATTEMPT_FILE})"
    exit 0
    ;;
  "")
    echo "Usage: $0 \"<scoped_test_cmd>\" | --reset | --status" >&2
    exit 1
    ;;
esac

# Enforce protected paths before executing tests.
"$SCRIPT_DIR/check-protected-paths.sh"

ATTEMPTS="$(read_attempts)"
if (( ATTEMPTS >= MAX_ATTEMPTS )); then
  echo "CIRCUIT BREAKER (exit 3): Retry cap (${ATTEMPTS}/${MAX_ATTEMPTS}) already reached." >&2
  echo "Halt worker and escalate to [ROLE: DEBUGGER] (.agents/skills/debugger-escalation/SKILL.md)." >&2
  exit 3
fi

set +e
if (( $# == 1 )); then
  bash -c "$1"
else
  "$@"
fi
CMD_STATUS=$?
set -e

if (( CMD_STATUS == 0 )); then
  rm -f "$ATTEMPT_FILE"
  echo "PASS: Scoped test succeeded; loop attempt counter reset."
  exit 0
fi

ATTEMPTS=$((ATTEMPTS + 1))
printf '%s\n' "$ATTEMPTS" > "$ATTEMPT_FILE"

if (( ATTEMPTS >= MAX_ATTEMPTS )); then
  echo "CIRCUIT BREAKER (exit 3): Scoped test failed ${ATTEMPTS}/${MAX_ATTEMPTS} times." >&2
  echo "Halt worker and escalate to [ROLE: DEBUGGER] (.agents/skills/debugger-escalation/SKILL.md)." >&2
  exit 3
fi

echo "FAIL: Scoped test failed (attempt ${ATTEMPTS}/${MAX_ATTEMPTS}; exit ${CMD_STATUS})." >&2
exit 1
