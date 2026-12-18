#!/usr/bin/env bash
set -euo pipefail

# Mechanically enforce atomic commit principles across unmerged commits.
#
# Usage:
#   ./scripts/check-atomic-commits.sh [base_ref | rev_range]
#
# Exit codes:
#   0 = all audited commits satisfy atomic commit principles
#   1 = environment / usage error
#   4 = atomic commit violation detected

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: check-atomic-commits.sh must be run inside a git repository." >&2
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

TAG="${HARNESS_T1_TAG:-harness-t1}"
MAX_FILES="${HARNESS_ATOMIC_MAX_FILES:-20}"
MAX_SUBJECT_LEN="${HARNESS_ATOMIC_MAX_SUBJECT_LEN:-100}"

resolve_range() {
  local arg="${1:-}"
  if [[ -n "$arg" ]]; then
    if [[ "$arg" == *..* ]]; then
      echo "$arg"
    else
      echo "${arg}..HEAD"
    fi
    return
  fi

  local head_sha
  head_sha="$(git rev-parse HEAD 2>/dev/null || true)"
  if [[ -z "$head_sha" ]]; then
    echo ""
    return
  fi

  # Auto-detect remote default branch (e.g., origin/main, origin/master, origin/trunk)
  local origin_head
  origin_head="$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)"
  if [[ -n "$origin_head" ]] && git rev-parse --verify --quiet "refs/remotes/${origin_head}" >/dev/null; then
    if [[ "$(git rev-parse "refs/remotes/${origin_head}")" != "$head_sha" ]]; then
      echo "${origin_head}..HEAD"
      return
    fi
  fi

  local candidate
  for candidate in refs/remotes/origin/main refs/heads/main refs/remotes/origin/master refs/heads/master; do
    if git rev-parse --verify --quiet "$candidate" >/dev/null; then
      if [[ "$(git rev-parse "$candidate")" != "$head_sha" ]]; then
        echo "${candidate#refs/remotes/}..HEAD" | sed 's|^refs/heads/||'
        return
      fi
    fi
  done

  local scoped_tag
  scoped_tag="$(git tag --merged HEAD --sort=-creatordate --list "${TAG}/*" 2>/dev/null | head -n 1 || true)"
  if [[ -n "$scoped_tag" ]]; then
    if [[ "$(git rev-parse "refs/tags/${scoped_tag}^{commit}")" != "$head_sha" ]]; then
      echo "${scoped_tag}..HEAD"
      return
    fi
  fi

  if git rev-parse --verify --quiet "refs/tags/${TAG}" >/dev/null; then
    if [[ "$(git rev-parse "refs/tags/${TAG}^{commit}")" != "$head_sha" ]]; then
      echo "${TAG}..HEAD"
      return
    fi
  fi

  echo ""
}

is_lockfile() {
  local p="$1"
  case "$p" in
    *package-lock.json|*pnpm-lock.yaml|*yarn.lock|*Cargo.lock|*poetry.lock|*uv.lock|*go.sum|*Gemfile.lock|*composer.lock)
      return 0
      ;;
  esac
  return 1
}

RANGE="$(resolve_range "${1:-}")"
if [[ -z "$RANGE" ]]; then
  echo "OK: No unmerged commits to audit for atomicity."
  exit 0
fi

COMMITS="$(git rev-list --no-merges "$RANGE" 2>/dev/null || true)"
if [[ -z "$COMMITS" ]]; then
  echo "OK: No non-merge commits in range '${RANGE}'."
  exit 0
fi

CONVENTIONAL_RE='^(feat|fix|refactor|test|docs|chore|ci|build|perf|style|revert)(\([a-zA-Z0-9._/-]+\))?!?: [^[:space:]].*$'
SCRATCH_RE='^(wip|fixup!|squash!|amend!|tmp|temp|checkpoint|asdf|test commit)([[:space:]:(-]|$)'

declare -a VIOLATIONS=()
CHECKED=0

while IFS= read -r sha; do
  [[ -z "$sha" ]] && continue
  CHECKED=$((CHECKED + 1))

  short_sha="$(git rev-parse --short "$sha")"
  subject="$(git log -1 --format='%s' "$sha")"
  body="$(git log -1 --format='%b' "$sha")"
  lower_subject="$(printf '%s' "$subject" | tr '[:upper:]' '[:lower:]')"
  has_exception=0
  if grep -qE '^Atomic-Exception:[[:space:]]+.+' <<< "$body"; then
    has_exception=1
  fi

  # 1. Reject WIP / fixup! / squash! / scratch commits
  if [[ "$lower_subject" =~ $SCRATCH_RE ]]; then
    VIOLATIONS+=("${short_sha}: Scratch/WIP commit disallowed ('${subject}')")
  fi

  # 2. Enforce Conventional Commit subject & <= MAX_SUBJECT_LEN chars
  #    (git-generated 'Revert "..."' subjects are accepted, matching the commit-msg hook)
  if [[ ! "$subject" =~ $CONVENTIONAL_RE && ! "$subject" =~ ^Revert\ \" ]]; then
    VIOLATIONS+=("${short_sha}: Non-conventional subject ('${subject}'). Expected '<type>(<scope>): <imperative summary>'")
  fi
  if (( ${#subject} > MAX_SUBJECT_LEN )); then
    VIOLATIONS+=("${short_sha}: Subject exceeds ${MAX_SUBJECT_LEN} chars (${#subject} chars)")
  fi

  # 3. Inspect changed files for empty commits, oversized mega-commits, and mixed control-plane/app commits
  files="$(git diff-tree --no-commit-id --name-only -r --root "$sha" || true)"
  non_lock_count=0
  has_harness_ctl=0
  has_app_src=0
  while IFS= read -r f; do
    [[ -z "$f" ]] && continue
    if ! is_lockfile "$f"; then
      non_lock_count=$((non_lock_count + 1))
    fi
    case "$f" in
      .agents/*|.antigravity/*|.claude/*|CLAUDE.md|scripts/harness.env|scripts/*.sh|.github/*)
        has_harness_ctl=1
        ;;
      src/*|app/*|lib/*|pkg/*|cmd/*|frontend/*|backend/*)
        has_app_src=1
        ;;
    esac
  done <<< "$files"

  if (( non_lock_count == 0 && has_exception == 0 )); then
    # Allow lockfile-only dependency bump commits; reject truly empty commits
    if [[ -z "$files" ]]; then
      VIOLATIONS+=("${short_sha}: Empty commit without 'Atomic-Exception:' trailer")
    fi
  fi

  if (( non_lock_count > MAX_FILES && has_exception == 0 )); then
    VIOLATIONS+=("${short_sha}: Touches ${non_lock_count} non-lockfile files (limit ${MAX_FILES}); split into atomic commits or add 'Atomic-Exception: <reason>'")
  fi

  if (( has_harness_ctl == 1 && has_app_src == 1 && has_exception == 0 )); then
    VIOLATIONS+=("${short_sha}: Mixes harness control files (.agents/scripts/.github) with app source (src/app/lib/...); split into separate atomic commits")
  fi
done <<< "$COMMITS"

if (( ${#VIOLATIONS[@]} > 0 )); then
  echo "BLOCKED (exit 4): Atomic commit violations in '${RANGE}':" >&2
  for v in "${VIOLATIONS[@]}"; do
    echo "  - ${v}" >&2
  done
  echo "Fix with interactive rebase/split following .agents/skills/atomic-commits/SKILL.md." >&2
  exit 4
fi

echo "OK: ${CHECKED} commit(s) in '${RANGE}' satisfy atomic commit principles."
exit 0
