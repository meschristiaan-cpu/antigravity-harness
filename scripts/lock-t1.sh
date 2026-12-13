#!/usr/bin/env bash
set -euo pipefail

# Lock T1 contract state by pinning a goal-scoped git tag: harness-t1/<GOAL-ID>.
# Usage: ./scripts/lock-t1.sh <GOAL-ID> [--force]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: lock-t1.sh must be run inside a git repository." >&2
  exit 1
fi

cd "$REPO_ROOT"

if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

TAG_PREFIX="${HARNESS_T1_TAG:-harness-t1}"
GOAL_ID="${1:-}"
FORCE="${2:-}"

if [[ -z "$GOAL_ID" ]]; then
  echo "Usage: $0 <GOAL-ID> [--force]" >&2
  exit 1
fi

if [[ ! "$GOAL_ID" =~ ^GOAL-[0-9A-Za-z_-]+$ ]]; then
  echo "ERROR: Invalid GOAL-ID '$GOAL_ID' (expected format GOAL-XXX)." >&2
  exit 1
fi

TAG="${TAG_PREFIX}/${GOAL_ID}"

if [[ ! -f "goals/${GOAL_ID}/spec.md" ]]; then
  echo "ERROR: Missing goals/${GOAL_ID}/spec.md. Run /draft-goal before locking T1." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: Working tree is not clean. Commit all T1 interfaces, *contract* tests, and spec.md before locking." >&2
  git status --short >&2
  exit 1
fi

is_contract_test_file() {
  local path="$1"
  local lower_path base
  lower_path="$(printf '%s' "$path" | tr '[:upper:]' '[:lower:]')"
  case "$lower_path" in
    .agents/*|.antigravity/*|docs/*|goals/*|evals/*)
      return 1
      ;;
  esac
  [[ "$lower_path" == *contract* ]] || return 1
  base="$(basename "$lower_path")"
  if [[ "$lower_path" =~ (^|/)(test|tests|__tests__|spec|specs|e2e)/ ]] \
    || [[ "$base" =~ (test|spec) ]]; then
    return 0
  fi
  return 1
}

CONTRACT_FOUND=0
while IFS= read -r tracked; do
  [[ -z "$tracked" ]] && continue
  if is_contract_test_file "$tracked"; then
    CONTRACT_FOUND=1
    break
  fi
done < <(git ls-files)

if (( CONTRACT_FOUND == 0 )); then
  echo "ERROR: No tracked *contract* test files found. T1 must commit Red *contract* tests before locking." >&2
  exit 1
fi

if git rev-parse --verify --quiet "refs/tags/${TAG}" >/dev/null; then
  if [[ "$FORCE" != "--force" ]]; then
    echo "ERROR: Tag '${TAG}' is already pinned at $(git rev-parse --short "refs/tags/${TAG}")." >&2
    echo "Follow the Contract Amendment Protocol and pass --force only with explicit human approval." >&2
    exit 1
  fi
  git tag -f -a "$TAG" -m "T1 contract lock for ${GOAL_ID} (amended)"
else
  git tag -a "$TAG" -m "T1 contract lock for ${GOAL_ID}"
fi

# Clear any stale loop attempt counter on fresh/amended T1 lock.
GIT_DIR="$(git rev-parse --git-dir)"
rm -f "${GIT_DIR}/harness-loop-attempts"

LOCK_SHA="$(git rev-parse --short HEAD)"
echo "OK: Pinned '${TAG}' at ${LOCK_SHA} for ${GOAL_ID}."
echo "Protected paths are now mechanically frozen (exit 2 on edit)."
