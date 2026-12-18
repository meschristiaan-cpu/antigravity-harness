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
# Output goes to $(git rev-parse --git-dir)/harness-tdd-loop.log; failures print the last
# HARNESS_LOG_TAIL lines (default 120). HARNESS_VERBOSE=1 streams full output instead.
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

# Attempt file format: line 1 = failure count, line 2 = hash of the last failing command.
read_attempts() {
  if [[ -f "$ATTEMPT_FILE" ]]; then
    local val
    val="$(head -n 1 "$ATTEMPT_FILE" | tr -d '[:space:]')"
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

cmd_hash() {
  local text="$*"
  if command -v sha256sum >/dev/null 2>&1; then
    printf '%s' "$text" | sha256sum | awk '{print $1}'
  else
    printf '%s' "$text" | shasum -a 256 | awk '{print $1}'
  fi
}
CMD_HASH="$(cmd_hash "$@")"
LAST_FAIL_HASH="$(sed -n '2p' "$ATTEMPT_FILE" 2>/dev/null | tr -d '[:space:]' || true)"

# Output is captured to a log; only a tail is printed on failure (HARNESS_VERBOSE=1 streams everything).
LOG_FILE="${GIT_DIR}/harness-tdd-loop.log"
LOG_TAIL="${HARNESS_LOG_TAIL:-120}"
set +e
if [[ "${HARNESS_VERBOSE:-0}" == "1" ]]; then
  if (( $# == 1 )); then bash -c "$1"; else "$@"; fi
else
  if (( $# == 1 )); then bash -c "$1" >"$LOG_FILE" 2>&1; else "$@" >"$LOG_FILE" 2>&1; fi
fi
CMD_STATUS=$?
set -e

if (( CMD_STATUS == 0 )); then
  # Only a pass of the command that was failing clears the counter; an unrelated
  # passing command must not silently reset the circuit breaker.
  if [[ -z "$LAST_FAIL_HASH" || "$LAST_FAIL_HASH" == "$CMD_HASH" ]]; then
    rm -f "$ATTEMPT_FILE"
    echo "PASS: Scoped test succeeded; loop attempt counter reset."
  else
    echo "PASS: Scoped test succeeded (counter kept at ${ATTEMPTS}/${MAX_ATTEMPTS}: a different command is still failing)."
  fi
  exit 0
fi

if [[ "${HARNESS_VERBOSE:-0}" != "1" ]]; then
  tail -n "$LOG_TAIL" "$LOG_FILE" >&2
  echo "(last ${LOG_TAIL} lines shown; full output: ${LOG_FILE})" >&2
fi

ATTEMPTS=$((ATTEMPTS + 1))
printf '%s\n%s\n' "$ATTEMPTS" "$CMD_HASH" > "$ATTEMPT_FILE"

if (( ATTEMPTS >= MAX_ATTEMPTS )); then
  echo "CIRCUIT BREAKER (exit 3): Scoped test failed ${ATTEMPTS}/${MAX_ATTEMPTS} times." >&2
  echo "Halt worker and escalate to [ROLE: DEBUGGER] (.agents/skills/debugger-escalation/SKILL.md)." >&2
  exit 3
fi

echo "FAIL: Scoped test failed (attempt ${ATTEMPTS}/${MAX_ATTEMPTS}; exit ${CMD_STATUS})." >&2
exit 1
