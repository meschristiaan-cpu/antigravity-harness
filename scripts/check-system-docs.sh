#!/usr/bin/env bash
set -euo pipefail

# Keep Tier-2 docs/system/*.md in step with the code.
#
# Usage:
#   ./scripts/check-system-docs.sh [base_ref]
#
# If the branch changed code (anything outside harness, docs, test and Markdown paths) since it
# left the default branch, it must also change docs/system/*.md, or one of its commits must carry
# a "System-Docs: unchanged (<reason>)" trailer that records the conscious decision.
# Extra paths to ignore: HARNESS_SYSTEM_DOCS_IGNORE in harness.env (space-separated globs).
#
# Exit codes:
# While a T1 lock is active it only prints INFO and exits 0: docs/system/ is refreshed at T6,
# after lock-t1.sh --release, so T5 can pass pre-merge-check.sh without editing it.
#
#   0 = docs/system/ updated, no code changed, decision recorded, no base, or T1 lock active
#   8 = code changed without a docs/system/ update or a System-Docs trailer

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
  echo "OK: Not a git repository; skipping docs/system check."
  exit 0
fi
cd "$REPO_ROOT"

HARNESS_SYSTEM_DOCS_IGNORE=""
if [[ -f "$SCRIPT_DIR/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/harness.env"
fi

# shellcheck source=harness-lib.sh
source "$SCRIPT_DIR/harness-lib.sh"
LOCK_GOAL="$(harness_resolve_lock)"
if [[ -n "$LOCK_GOAL" ]]; then
  echo "INFO: ${LOCK_GOAL} T1 lock is active; docs/system/ is checked at T6, after lock-t1.sh --release."
  exit 0
fi

base="${1:-}"
if [[ -z "$base" ]]; then
  for candidate in "$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)" origin/main main origin/master master; do
    if [[ -n "$candidate" ]] && git rev-parse --verify --quiet "$candidate" >/dev/null; then
      base="$candidate"
      break
    fi
  done
fi
merge_base="$(git merge-base "$base" HEAD 2>/dev/null || true)"
if [[ -z "$base" || -z "$merge_base" || "$merge_base" == "$(git rev-parse HEAD)" ]]; then
  echo "OK: No unmerged commits to compare; skipping docs/system check."
  exit 0
fi

is_ignored() {
  local path="$1" glob
  case "$path" in
    docs/*|goals/*|.agents/*|.antigravity/*|.claude/*|.github/*|scripts/*|evals/*) return 0 ;;
    *.md|VERSION|LICENSE*|.gitignore|.gitattributes) return 0 ;;
    tests/*|test/*|*/tests/*|*/test/*|*/__tests__/*|*_test.*|*.test.*|*.spec.*|test_*|*/test_*) return 0 ;;
  esac
  for glob in $HARNESS_SYSTEM_DOCS_IGNORE; do
    # shellcheck disable=SC2254
    case "$path" in $glob) return 0 ;; esac
  done
  return 1
}

code_files=()
while IFS= read -r path; do
  [[ -z "$path" ]] && continue
  if [[ "$path" == docs/system/*.md ]]; then
    echo "OK: docs/system/ updated on this branch."
    exit 0
  fi
  is_ignored "$path" || code_files+=("$path")
done < <(git diff --name-only "$merge_base" HEAD)

if (( ${#code_files[@]} == 0 )); then
  echo "OK: No code changes since ${base}; docs/system/ needs no update."
  exit 0
fi

trailer="$(git log --format='%B' "${merge_base}..HEAD" | grep -iE '^System-Docs:[[:space:]]*unchanged' | head -n 1 || true)"
if [[ -n "$trailer" ]]; then
  echo "OK: docs/system/ left unchanged on purpose (${trailer})."
  exit 0
fi

echo "FAIL: ${#code_files[@]} code file(s) changed since ${base} but docs/system/*.md did not:" >&2
printf '  %s\n' "${code_files[@]:0:10}" >&2
(( ${#code_files[@]} > 10 )) && echo "  ..." >&2
echo "Fix: update docs/system/FUNCTIONAL.md or TECHNICAL.md to the shipped flows and topology," >&2
echo "or, if they are still accurate, add the trailer 'System-Docs: unchanged (<reason>)' to a commit." >&2
exit 8
