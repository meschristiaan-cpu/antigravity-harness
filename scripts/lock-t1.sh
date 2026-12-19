#!/usr/bin/env bash
set -euo pipefail

# Lock T1 contract state by committing goals/<GOAL-ID>/t1.lock, which records the
# locked commit's SHA. The lock travels with the goal branch (no tags), so cloud
# threads and fresh clones that resume the goal enforce it too.
#
# Usage:
#   ./scripts/lock-t1.sh <GOAL-ID> [--verify-red "<contract_test_cmd>"] [--force]
#   ./scripts/lock-t1.sh <GOAL-ID> --release   # T6 (after T5 PASS) or an approved amendment

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: lock-t1.sh must be run inside a git repository." >&2
  exit 1
fi

cd "$REPO_ROOT"

GOAL_ID=""
FORCE=0
RELEASE=0
VERIFY_RED_CMD=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force)
      FORCE=1
      shift
      ;;
    --release)
      RELEASE=1
      shift
      ;;
    --verify-red)
      VERIFY_RED_CMD="${2:-}"
      if [[ -z "$VERIFY_RED_CMD" ]]; then
        echo "ERROR: --verify-red requires a test command string." >&2
        exit 1
      fi
      shift 2
      ;;
    --verify-red=*)
      VERIFY_RED_CMD="${1#*=}"
      shift
      ;;
    -h|--help)
      echo "Usage: $0 <GOAL-ID> [--verify-red \"<contract_test_cmd>\"] [--force] | <GOAL-ID> --release"
      exit 0
      ;;
    -*)
      echo "ERROR: Unknown option '$1'" >&2
      exit 1
      ;;
    *)
      if [[ -z "$GOAL_ID" ]]; then
        GOAL_ID="$1"
      else
        echo "ERROR: Unexpected argument '$1'" >&2
        exit 1
      fi
      shift
      ;;
  esac
done

if [[ -z "$GOAL_ID" ]]; then
  echo "Usage: $0 <GOAL-ID> [--verify-red \"<contract_test_cmd>\"] [--force]" >&2
  exit 1
fi

if [[ ! "$GOAL_ID" =~ ^GOAL-[0-9A-Za-z_-]+$ ]]; then
  echo "ERROR: Invalid GOAL-ID '$GOAL_ID' (expected format GOAL-XXX)." >&2
  exit 1
fi

LOCK_FILE="goals/${GOAL_ID}/t1.lock"

# shellcheck source=harness-lib.sh
source "$SCRIPT_DIR/harness-lib.sh"

if (( RELEASE == 1 )); then
  if ! harness_lock_in_head "$GOAL_ID"; then
    echo "ERROR: ${GOAL_ID} has no committed T1 lock (${LOCK_FILE}) to release." >&2
    exit 1
  fi
  if [[ -n "$(git status --porcelain)" ]]; then
    echo "ERROR: Working tree is not clean. The lock release must be its own commit." >&2
    exit 1
  fi
  git rm -q "$LOCK_FILE"
  git commit -q -m "chore(${GOAL_ID}): release T1 contract lock"
  echo "OK: Released the T1 lock for ${GOAL_ID} at $(git rev-parse --short HEAD). Protected paths are editable again."
  exit 0
fi

if [[ ! -f "goals/${GOAL_ID}/spec.md" ]]; then
  echo "ERROR: Missing goals/${GOAL_ID}/spec.md. Run /draft-goal before locking T1." >&2
  exit 1
fi

# A goal may only lock once every goal it depends on is merged (exit 6).
"$SCRIPT_DIR/check-goal-deps.sh" "$GOAL_ID" >/dev/null || exit $?

if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: Working tree is not clean. Commit all T1 interfaces, *contract* tests, and spec.md before locking." >&2
  git status --short >&2
  exit 1
fi

# When this branch has diverged from the default branch, the goal's own commits must
# add or change a *contract* test: contract tests left over from earlier goals do not count.
contract_scope_base() {
  local ref base head_sha
  head_sha="$(git rev-parse HEAD)"
  for ref in "$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)" \
             origin/main main origin/master master; do
    [[ -z "$ref" ]] && continue
    git rev-parse --verify --quiet "$ref" >/dev/null || continue
    base="$(git merge-base HEAD "$ref" 2>/dev/null || true)"
    if [[ -n "$base" && "$base" != "$head_sha" ]]; then
      echo "$base"
      return
    fi
  done
}

SCOPE_BASE="$(contract_scope_base)"
CONTRACT_FOUND=0
while IFS= read -r tracked; do
  [[ -z "$tracked" ]] && continue
  if harness_is_contract_test_file "$tracked"; then
    CONTRACT_FOUND=1
    break
  fi
done < <(if [[ -n "$SCOPE_BASE" ]]; then git diff --name-only --diff-filter=AMR "$SCOPE_BASE" HEAD; else git ls-files; fi)

if (( CONTRACT_FOUND == 0 )); then
  if [[ -n "$SCOPE_BASE" ]]; then
    echo "ERROR: No *contract* test added or changed since $(git rev-parse --short "$SCOPE_BASE"). T1 must commit this goal's Red *contract* tests before locking." >&2
  else
    echo "ERROR: No tracked *contract* test files found. T1 must commit Red *contract* tests before locking." >&2
  fi
  exit 1
fi

if [[ -n "$VERIFY_RED_CMD" ]]; then
  echo "==> Verifying Red state: ${VERIFY_RED_CMD}"
  set +e
  bash -c "$VERIFY_RED_CMD"
  RED_RC=$?
  set -e
  if (( RED_RC == 0 )); then
    echo "ERROR: --verify-red command PASSED (exit 0). T1 contract tests must FAIL (Red) before locking." >&2
    exit 1
  fi
  echo "OK: Contract test failed as expected (Red, exit ${RED_RC})."
fi

if harness_lock_in_head "$GOAL_ID"; then
  echo "ERROR: ${GOAL_ID} is already locked at $(harness_lock_sha "$GOAL_ID" | cut -c1-7)." >&2
  echo "Follow the Contract Amendment Protocol: --release, commit the approved change, then re-lock with --force." >&2
  exit 1
fi
if [[ -n "$(git log --format=%H -n 1 HEAD -- "$LOCK_FILE" 2>/dev/null)" ]] && (( FORCE != 1 )); then
  echo "ERROR: ${GOAL_ID} was locked before. Re-locking is a contract amendment: pass --force only with explicit human approval." >&2
  exit 1
fi

LOCK_SHA="$(git rev-parse HEAD)"
SUBJECT="chore(${GOAL_ID}): lock T1 contract at ${LOCK_SHA:0:7}"
(( FORCE == 1 )) && SUBJECT="chore(${GOAL_ID}): re-lock amended T1 contract at ${LOCK_SHA:0:7}"
printf '%s\n' "$LOCK_SHA" > "$LOCK_FILE"
git add "$LOCK_FILE"
git commit -q -m "$SUBJECT"

# Clear any stale loop attempt counter on fresh/amended T1 lock.
GIT_DIR="$(git rev-parse --git-dir)"
rm -f "${GIT_DIR}/harness-loop-attempts"

echo "OK: Locked ${GOAL_ID} at ${LOCK_SHA:0:7} (${LOCK_FILE} committed; push it with goal-sync.sh --push T1)."
echo "Protected paths are now mechanically frozen (exit 2 on edit)."
