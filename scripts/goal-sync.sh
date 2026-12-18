#!/usr/bin/env bash
set -euo pipefail

# Goal branch remote-sync gate. Every goal step (T0-T6) ends with a commit and a
# push of the goal branch, so a run that stops mid-goal (crash, lost session, spent
# credits) can resume from the remote on any machine. The next step refuses to
# start until the local branch and the remote branch agree.
#
# Usage:
#   ./scripts/goal-sync.sh --check [GOAL-ID]          # start of a step: exit 7 unless clean and in sync
#   ./scripts/goal-sync.sh --push <STEP> [GOAL-ID]    # end of a step: push branch + T1 lock tag, then verify
#
# The goal comes from GOAL-ID, else the goal/<GOAL-ID>[-tN] branch name, else the
# only goals/GOAL-*/ folder. It decides which harness-t1/<GOAL-ID> lock tag travels
# with the branch. The branch pushed is the current branch, whatever its name.
#
# Settings (scripts/harness.env or the environment):
#   HARNESS_REMOTE        remote to sync with (default: origin)
#   HARNESS_REQUIRE_PUSH  true (default) | false to skip the gate for offline/local-only repos
#
# Never force-pushes a branch. Only the T1 lock tag is overwritten on the remote, and
# only lock-t1.sh --force (the human-approved Contract Amendment Protocol) moves it.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: goal-sync.sh must be run inside a git repository." >&2
  exit 1
fi

cd "$REPO_ROOT"

# The lock tag prefix comes from harness.env only, never from the caller's environment.
unset HARNESS_T1_TAG
if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

TAG_PREFIX="${HARNESS_T1_TAG:-harness-t1}"
REMOTE="${HARNESS_REMOTE:-origin}"
REQUIRE_PUSH="${HARNESS_REQUIRE_PUSH:-true}"
SYNC_EXIT=7

usage() {
  echo "Usage: $0 --check [GOAL-ID] | --push <STEP> [GOAL-ID]"
}

MODE=""
STEP=""
GOAL_ID=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --check)
      MODE="check"
      shift
      ;;
    --push)
      MODE="push"
      STEP="${2:-}"
      if [[ -z "$STEP" || "$STEP" == -* ]]; then
        echo "ERROR: --push requires the step that just finished (e.g. T0, T1, T2, T5, T6)." >&2
        exit 1
      fi
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    GOAL-*)
      GOAL_ID="$1"
      shift
      ;;
    *)
      echo "ERROR: Unexpected argument '$1'" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ -z "$MODE" ]]; then
  usage >&2
  exit 1
fi

if [[ "$REQUIRE_PUSH" == "false" ]]; then
  echo "SKIP: HARNESS_REQUIRE_PUSH=false; goal branch is not synced with a remote."
  exit 0
fi

BRANCH="$(git symbolic-ref --quiet --short HEAD 2>/dev/null || true)"
if [[ -z "$BRANCH" ]]; then
  echo "ERROR: Detached HEAD. Check out the goal branch (goal/GOAL-XXX) before ${MODE}." >&2
  exit "$SYNC_EXIT"
fi

if [[ -z "$GOAL_ID" ]]; then
  if [[ "$BRANCH" =~ ^goal/(GOAL-[0-9A-Za-z_-]+)$ ]]; then
    GOAL_ID="$(printf '%s' "${BASH_REMATCH[1]}" | sed -E 's/-t[0-9]+[a-z]?$//')"
  else
    declare -a GOAL_DIRS=()
    for d in goals/GOAL-*; do
      [[ -d "$d" && "$d" != "goals/GOAL-TEMPLATE" ]] && GOAL_DIRS+=("$(basename "$d")")
    done
    if (( ${#GOAL_DIRS[@]} == 1 )); then
      GOAL_ID="${GOAL_DIRS[0]}"
    fi
  fi
fi
TAG=""
[[ -n "$GOAL_ID" ]] && TAG="${TAG_PREFIX}/${GOAL_ID}"

if ! git remote get-url "$REMOTE" >/dev/null 2>&1; then
  echo "ERROR: No git remote '${REMOTE}'. Add one (or set HARNESS_REMOTE), or set HARNESS_REQUIRE_PUSH=false for a local-only repo." >&2
  exit "$SYNC_EXIT"
fi

if [[ -n "$(git status --porcelain)" ]]; then
  if [[ "$MODE" == "push" ]]; then
    echo "ERROR: Working tree is not clean. Commit ${STEP}'s work atomically before pushing it." >&2
  else
    echo "ERROR: Working tree is not clean: the previous step left uncommitted work. Commit and push it (--push <STEP>) before starting the next step." >&2
  fi
  git status --short >&2
  exit "$SYNC_EXIT"
fi

fetch_failed() {
  echo "ERROR: git fetch ${REMOTE} failed; cannot prove the goal branch is in sync." >&2
  exit "$SYNC_EXIT"
}

# Fetches the remote, then the goal branch by explicit refspec: single-branch and
# shallow clones (common in cloud agent sessions) do not track it otherwise.
fetch_remote() {
  local rc=0
  git fetch --quiet --no-tags "$REMOTE" 2>/dev/null || fetch_failed
  git ls-remote --exit-code --heads "$REMOTE" "refs/heads/${BRANCH}" >/dev/null 2>&1 || rc=$?
  if (( rc == 0 )); then
    git fetch --quiet --no-tags "$REMOTE" "+refs/heads/${BRANCH}:refs/remotes/${REMOTE}/${BRANCH}" 2>/dev/null || fetch_failed
  elif (( rc == 2 )); then
    git update-ref -d "refs/remotes/${REMOTE}/${BRANCH}" 2>/dev/null || true
  else
    fetch_failed
  fi
}

# Default branch on the remote (same order as lock-t1.sh), used when the goal branch
# has never been pushed: any commit beyond it is unpushed work.
remote_base_ref() {
  local ref
  for ref in "$(git symbolic-ref --quiet --short "refs/remotes/${REMOTE}/HEAD" 2>/dev/null || true)" \
             "${REMOTE}/main" "${REMOTE}/master"; do
    [[ -z "$ref" ]] && continue
    if git rev-parse --verify --quiet "${ref}^{commit}" >/dev/null; then
      echo "$ref"
      return
    fi
  done
}

remote_tag_sha() {
  git ls-remote "$REMOTE" "refs/tags/${TAG}" 2>/dev/null | awk 'NR == 1 { print $1 }'
}

# Prints one problem per line; prints nothing when local and remote agree.
sync_problems() {
  local remote_ref="${REMOTE}/${BRANCH}" counts ahead behind base unpushed local_tag remote_tag
  if git rev-parse --verify --quiet "refs/remotes/${remote_ref}" >/dev/null; then
    counts="$(git rev-list --left-right --count "HEAD...${remote_ref}")"
    ahead="${counts%%[[:space:]]*}"
    behind="${counts##*[[:space:]]}"
    if (( ahead > 0 && behind > 0 )); then
      echo "DIVERGED: ${BRANCH} has ${ahead} local and ${behind} remote commit(s) the other side lacks. Integrate by hand (never force-push)."
    elif (( ahead > 0 )); then
      echo "AHEAD: ${ahead} commit(s) on ${BRANCH} are not pushed. Finish the previous step with ./scripts/goal-sync.sh --push <STEP>."
    elif (( behind > 0 )); then
      echo "BEHIND: ${remote_ref} has ${behind} commit(s) this checkout lacks. Run git pull --ff-only ${REMOTE} ${BRANCH}."
    fi
  else
    base="$(remote_base_ref)"
    if [[ -n "$base" ]]; then
      unpushed="$(git rev-list --count "${base}..HEAD")"
    else
      unpushed="$(git rev-list --count HEAD)"
    fi
    if (( unpushed > 0 )); then
      echo "AHEAD: ${BRANCH} was never pushed and has ${unpushed} commit(s). Finish the previous step with ./scripts/goal-sync.sh --push <STEP>."
    fi
  fi

  [[ -n "$TAG" ]] || return 0
  local_tag="$(git rev-parse --verify --quiet "refs/tags/${TAG}" 2>/dev/null || true)"
  remote_tag="$(remote_tag_sha)"
  if [[ -n "$local_tag" && "$local_tag" != "$remote_tag" ]]; then
    echo "AHEAD: T1 lock ${TAG} is not pushed (or was amended). Run ./scripts/goal-sync.sh --push <STEP>."
  elif [[ -z "$local_tag" && -n "$remote_tag" ]]; then
    if [[ -d "goals/${GOAL_ID}" ]]; then
      echo "BEHIND: ${REMOTE} has T1 lock ${TAG} that this checkout lacks. Run git fetch ${REMOTE} tag ${TAG}."
    else
      echo "AHEAD: T1 lock ${TAG} was released locally (goal closed) but is still on ${REMOTE}. Run ./scripts/goal-sync.sh --push T6."
    fi
  fi
  return 0
}

report_and_exit() {
  local label="$1" problems
  problems="$(sync_problems)"
  if [[ -n "$problems" ]]; then
    echo "ERROR: ${label}: ${BRANCH} is not in sync with ${REMOTE} (exit ${SYNC_EXIT})." >&2
    while IFS= read -r line; do
      echo "  - ${line}" >&2
    done <<< "$problems"
    exit "$SYNC_EXIT"
  fi
}

if [[ "$MODE" == "check" ]]; then
  fetch_remote
  report_and_exit "Step refused"
  echo "OK: ${BRANCH} @ $(git rev-parse --short HEAD) is clean and in sync with ${REMOTE}${TAG:+ (lock ${TAG} checked)}."
  exit 0
fi

# --push: publish the branch (never forced), then the T1 lock tag, then verify.
if ! git push --quiet -u "$REMOTE" "refs/heads/${BRANCH}:refs/heads/${BRANCH}"; then
  echo "ERROR: Push of ${BRANCH} after ${STEP} was rejected. Fetch and integrate ${REMOTE}/${BRANCH} (git pull --ff-only, or merge by hand if diverged), then retry. Never force-push." >&2
  exit "$SYNC_EXIT"
fi

if [[ -n "$TAG" ]]; then
  if git rev-parse --verify --quiet "refs/tags/${TAG}" >/dev/null; then
    # The lock only moves through lock-t1.sh --force (human-approved amendment).
    if ! git push --quiet "$REMOTE" "+refs/tags/${TAG}:refs/tags/${TAG}"; then
      echo "ERROR: Push of T1 lock ${TAG} after ${STEP} failed." >&2
      exit "$SYNC_EXIT"
    fi
  elif [[ ! -d "goals/${GOAL_ID}" && -n "$(remote_tag_sha)" ]]; then
    # T6 released the lock and removed the goal folder: release it on the remote too.
    if ! git push --quiet "$REMOTE" ":refs/tags/${TAG}"; then
      echo "ERROR: Could not delete released T1 lock ${TAG} on ${REMOTE} after ${STEP}." >&2
      exit "$SYNC_EXIT"
    fi
  fi
fi

fetch_remote
report_and_exit "Push after ${STEP} did not converge"
echo "OK: ${STEP} pushed: ${BRANCH} @ $(git rev-parse --short HEAD) is in sync with ${REMOTE}${TAG:+ (lock ${TAG} synced)}."
