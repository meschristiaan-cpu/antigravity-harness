#!/usr/bin/env bash
set -euo pipefail

# Fail-closed pre-merge verification gate.
# Enforces:
#   1. scripts/harness.env exists and defines HARNESS_BUILD_CMD, HARNESS_LINT_CMD, HARNESS_TEST_CMD.
#   2. scripts/check-protected-paths.sh passes (exit 0; exits 2 on tamper), then atomic commits (4)
#      and docs/system sync (8).
#   3. Build, lint, test, and optional integration/E2E commands succeed.
# Step output goes to $(git rev-parse --git-dir)/harness-pre-merge/<step>.log; failures print the
# last HARNESS_LOG_TAIL lines (default 120). HARNESS_VERBOSE=1 streams full output instead.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null)"; then
  :
else
  REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
fi
cd "$REPO_ROOT"

ENV_FILE="$SCRIPT_DIR/harness.env"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "FAIL-CLOSED: Missing ${ENV_FILE}." >&2
  exit 1
fi

# Clear inherited values so fail-closed checks strictly reflect harness.env, not the caller's environment.
unset HARNESS_BUILD_CMD HARNESS_LINT_CMD HARNESS_TEST_CMD HARNESS_INTEGRATION_CMD HARNESS_E2E_CMD HARNESS_T1_TAG
# shellcheck disable=SC1090
source "$ENV_FILE"

MISSING=()
if [[ -z "${HARNESS_BUILD_CMD:-}" ]]; then MISSING+=("HARNESS_BUILD_CMD"); fi
if [[ -z "${HARNESS_LINT_CMD:-}" ]]; then MISSING+=("HARNESS_LINT_CMD"); fi
if [[ -z "${HARNESS_TEST_CMD:-}" ]]; then MISSING+=("HARNESS_TEST_CMD"); fi

if (( ${#MISSING[@]} > 0 )); then
  echo "FAIL-CLOSED: Required command(s) not configured in scripts/harness.env: ${MISSING[*]}" >&2
  echo "Uncomment and configure HARNESS_BUILD_CMD, HARNESS_LINT_CMD, and HARNESS_TEST_CMD." >&2
  exit 1
fi

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  "$SCRIPT_DIR/check-protected-paths.sh"
  "$SCRIPT_DIR/check-atomic-commits.sh"
  "$SCRIPT_DIR/check-system-docs.sh"
fi
"$SCRIPT_DIR/check-t5-media.sh"

# Each step's output goes to a log; success prints one line, failure prints the tail
# (HARNESS_VERBOSE=1 streams full output). Keeps agent context small on green runs.
LOG_DIR="$(git rev-parse --git-dir 2>/dev/null || echo /tmp)/harness-pre-merge"
LOG_TAIL="${HARNESS_LOG_TAIL:-120}"
mkdir -p "$LOG_DIR"

run_step() {
  local name="$1" cmd="$2" log
  log="${LOG_DIR}/$(printf '%s' "$name" | tr '[:upper:]' '[:lower:]').log"
  echo "==> [pre-merge] ${name}: ${cmd}"
  if [[ "${HARNESS_VERBOSE:-0}" == "1" ]]; then
    bash -c "$cmd"
    return
  fi
  if ! bash -c "$cmd" >"$log" 2>&1; then
    tail -n "$LOG_TAIL" "$log" >&2
    echo "FAIL: ${name} failed (last ${LOG_TAIL} lines shown; full output: ${log})" >&2
    exit 1
  fi
}

run_step Build "$HARNESS_BUILD_CMD"
run_step Lint "$HARNESS_LINT_CMD"
run_step Test "$HARNESS_TEST_CMD"
if [[ -n "${HARNESS_INTEGRATION_CMD:-}" ]]; then
  run_step Integration "$HARNESS_INTEGRATION_CMD"
fi
if [[ -n "${HARNESS_E2E_CMD:-}" ]]; then
  run_step E2E "$HARNESS_E2E_CMD"
fi

echo "PASS: All pre-merge checks succeeded."
exit 0
