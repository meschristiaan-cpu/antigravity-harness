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

# A lock removed by anything other than lock-t1.sh --release would silently switch the
# lock off, so every deleted goals/*/t1.lock must come from a release commit.
check_lock_deletions() {
  local sha subject path goal
  while IFS= read -r sha; do
    [[ -z "$sha" ]] && continue
    subject="$(git log -n 1 --format=%s "$sha")"
    while IFS= read -r path; do
      [[ "$path" =~ ^goals/([^/]+)/t1\.lock$ ]] || continue
      goal="${BASH_REMATCH[1]}"
      if [[ "$subject" != "chore(${goal}): release T1 contract lock" ]]; then
        echo "BLOCKED (exit 2): ${path} was deleted by ${sha:0:7} ('${subject}'), not by lock-t1.sh --release." >&2
        echo "Restore it (git revert ${sha:0:7}); release a lock only with ./scripts/lock-t1.sh ${goal} --release." >&2
        exit 2
      fi
    done < <(git diff-tree --no-commit-id --name-only --diff-filter=D -r "$sha" -- 'goals/*/t1.lock')
  done < <(git log --format=%H --diff-filter=D HEAD -- 'goals/*/t1.lock' 2>/dev/null)
}
check_lock_deletions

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
TAG="${LOCK_GOAL} T1 lock @ ${LOCK_BASE:0:7}"

declare -a VIOLATIONS=()

# Replay the lock file's whole history, oldest first. Every commit that touched it must be
# one lock-t1.sh writes (lock, re-lock, release), and a lock commit must record its own
# parent. Between a lock and the next release, no commit may touch a protected path: this
# catches tampering that was later hidden by sliding the lock SHA forward.
RELOCKS=0
FIRST_LOCK=""
LOCK_EVENTS=$'\n'
while IFS= read -r line; do
  [[ -z "$line" ]] && continue
  sha="${line%% *}"
  subject="${line#* }"
  if ! harness_is_lock_subject "$LOCK_GOAL" "$subject"; then
    echo "BLOCKED (exit 2): ${LOCK_FILE} was changed by ${sha:0:7} ('${subject}'), which lock-t1.sh did not write." >&2
    echo "Revert that commit; change the lock only with ./scripts/lock-t1.sh (re-lock through the Contract Amendment Protocol, --force)." >&2
    exit 2
  fi
  if [[ "$subject" == *"release T1 contract lock" ]]; then
    LOCK_EVENTS+="release ${sha}"$'\n'
    continue
  fi
  if [[ "$(git show "${sha}:${LOCK_FILE}" 2>/dev/null | head -n 1 | tr -d '[:space:]')" != "$(git rev-parse "${sha}^" 2>/dev/null)" ]]; then
    echo "BLOCKED (exit 2): ${LOCK_FILE} at ${sha:0:7} does not record its parent commit, so lock-t1.sh did not write it." >&2
    echo "Restore it, or re-lock through the Contract Amendment Protocol (lock-t1.sh --force)." >&2
    exit 2
  fi
  [[ "$subject" == *"re-lock"* ]] && RELOCKS=$((RELOCKS + 1))
  [[ -z "$FIRST_LOCK" ]] && FIRST_LOCK="$sha"
  LOCK_EVENTS+="lock ${sha}"$'\n'
done < <(git log --reverse --format='%H %s' HEAD -- "$LOCK_FILE")

if [[ -n "$FIRST_LOCK" ]]; then
  locked=0
  while IFS= read -r sha; do
    case "$LOCK_EVENTS" in
      *$'\n'"lock ${sha}"$'\n'*) locked=1; continue ;;
      *$'\n'"release ${sha}"$'\n'*) locked=0; continue ;;
    esac
    (( locked == 1 )) || continue
    while IFS= read -r file; do
      [[ -z "$file" || "$file" == "$LOCK_FILE" ]] && continue
      harness_is_protected_path "$file" && VIOLATIONS+=("[committed ${sha:0:7}, under lock] ${file}")
    done < <(git diff-tree --no-commit-id --name-only --no-renames -r "$sha")
  done < <(git rev-list --reverse --topo-order "${FIRST_LOCK}^..HEAD")
fi

# A re-lock (lock-t1.sh --force) is a human-approved amendment; surface every one so
# T5 can match each to its ADR in goals/<GOAL-ID>/decisions.md.
if (( RELOCKS > 0 )); then
  echo "NOTICE: ${LOCK_GOAL} contract was re-locked ${RELOCKS} time(s); each needs an amendment ADR in goals/${LOCK_GOAL}/decisions.md."
fi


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
STAGED="$(git diff --cached --name-only --no-renames | grep -vxF "$LOCK_FILE" || true)"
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
