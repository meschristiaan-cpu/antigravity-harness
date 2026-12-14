#!/usr/bin/env bash
set -euo pipefail

# Fail-closed pre-merge verification gate.
# Enforces:
#   1. scripts/harness.env exists and defines HARNESS_BUILD_CMD, HARNESS_LINT_CMD, HARNESS_TEST_CMD.
#   2. scripts/check-protected-paths.sh passes (exit 0; exits 2 on tamper).
#   3. Build, lint, test, and optional integration/E2E commands succeed.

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

# Clear inherited values so fail-closed checks strictly reflect harness.env (unless explicitly exported for tests).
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
fi
"$SCRIPT_DIR/check-t5-media.sh"

echo "==> [pre-merge] Build: ${HARNESS_BUILD_CMD}"
bash -c "$HARNESS_BUILD_CMD"

echo "==> [pre-merge] Lint: ${HARNESS_LINT_CMD}"
bash -c "$HARNESS_LINT_CMD"

echo "==> [pre-merge] Test: ${HARNESS_TEST_CMD}"
bash -c "$HARNESS_TEST_CMD"

if [[ -n "${HARNESS_INTEGRATION_CMD:-}" ]]; then
  echo "==> [pre-merge] Integration: ${HARNESS_INTEGRATION_CMD}"
  bash -c "$HARNESS_INTEGRATION_CMD"
fi

if [[ -n "${HARNESS_E2E_CMD:-}" ]]; then
  echo "==> [pre-merge] E2E: ${HARNESS_E2E_CMD}"
  bash -c "$HARNESS_E2E_CMD"
fi

echo "PASS: All pre-merge checks succeeded."
exit 0
