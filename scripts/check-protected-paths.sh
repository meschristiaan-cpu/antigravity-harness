#!/usr/bin/env bash
set -euo pipefail

# Mechanically block edits to protected paths once harness-t1 is pinned.
# Checks: committed (harness-t1..HEAD), staged, unstaged, and untracked files.
# Exit codes:
#   0 = clean (or harness-t1 not pinned)
#   1 = environment error (e.g., not a git repository)
#   2 = protected path violation detected

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: check-protected-paths.sh must be run inside a git repository." >&2
  exit 1
fi

cd "$REPO_ROOT"

if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

TAG="${HARNESS_T1_TAG:-harness-t1}"

if ! git rev-parse --verify --quiet "refs/tags/${TAG}" >/dev/null; then
  echo "INFO: '${TAG}' is not pinned; protected-path lock inactive."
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

  # Protected *contract* test files (exclude Tier-1 docs/CONTRACTS.md)
  if [[ "$path" != "docs/CONTRACTS.md" ]] && [[ "$lower_path" == *contract* ]]; then
    return 0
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
  echo "Revert unauthorized edits or escalate to [ROLE: ORCHESTRATOR]." >&2
  exit 2
fi

echo "OK: No protected paths modified since '${TAG}'."
exit 0
