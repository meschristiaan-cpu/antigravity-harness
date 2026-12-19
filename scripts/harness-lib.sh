#!/usr/bin/env bash
# Shared helpers for harness scripts. Source it; do not execute it.
# Callers must run inside the repo root.
#
# The T1 lock is a committed file, goals/<GOAL-ID>/t1.lock, whose first line is the
# locked commit's SHA. It travels with every push of the goal branch, so a fresh clone
# or a cloud thread that resumes the goal enforces the same lock. No tags are involved.

# 0 if the repo-relative path is a *contract* test (never harness docs/skills or
# non-test domain files such as src/models/contract.ts).
harness_is_contract_test_file() {
  local lower_path base
  lower_path="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
  case "$lower_path" in
    .agents/*|.antigravity/*|.claude/*|docs/*|goals/*|evals/*) return 1 ;;
  esac
  [[ "$lower_path" == *contract* ]] || return 1
  base="$(basename "$lower_path")"
  [[ "$lower_path" =~ (^|/)(test|tests|__tests__|spec|specs|e2e)/ ]] || [[ "$base" =~ (test|spec) ]]
}

# 0 if the repo-relative path is frozen while a T1 lock is active.
harness_is_protected_path() {
  local path="$1"
  [[ "$path" == "docs/INVARIANTS.md" || "$path" == "scripts/harness.env" ]] && return 0
  [[ "$path" == scripts/*.sh ]] && return 0
  [[ "$path" =~ ^goals/[^/]+/(spec\.md|t1\.lock)$ ]] && return 0
  [[ "$path" == ".claude/settings.json" ]] && return 0
  harness_is_contract_test_file "$path"
}

# Prints the default branch ref to compare a branch against: origin/HEAD's target, then
# origin/main, main, origin/master, master. With a SHA argument, refs pointing at that
# commit are skipped. Prints nothing if none exists.
harness_default_base_ref() {
  local skip="${1:-}" ref
  for ref in "$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)" \
             origin/main main origin/master master; do
    [[ -z "$ref" ]] && continue
    git rev-parse --verify --quiet "${ref}^{commit}" >/dev/null || continue
    [[ -n "$skip" && "$(git rev-parse "${ref}^{commit}")" == "$skip" ]] && continue
    echo "$ref"
    return 0
  done
}

# Prints the path with "." and ".." segments resolved, without touching the disk (the
# target of a Write may not exist yet). Leading ".." that climb above the start stay.
harness_normalize_path() {
  local path="$1" lead="" seg out="" parts=()
  [[ "$path" == /* ]] && lead="/"
  IFS='/' read -r -a parts <<< "$path"
  for seg in ${parts[@]+"${parts[@]}"}; do
    case "$seg" in
      ""|.) ;;
      ..)
        if [[ -n "$out" && "${out##*/}" != ".." ]]; then
          [[ "$out" == */* ]] && out="${out%/*}" || out=""
        elif [[ -z "$lead" ]]; then
          out="${out:+$out/}.."
        fi
        ;;
      *) out="${out:+$out/}$seg" ;;
    esac
  done
  printf '%s%s' "$lead" "$out"
}

# 0 if the commit subject is one that lock-t1.sh writes for this goal's lock file.
harness_is_lock_subject() {
  local goal="$1" subject="$2"
  [[ "$subject" =~ ^chore\(${goal}\):\ (lock\ T1\ contract|re-lock\ amended\ T1\ contract)\ at\ [0-9a-f]{7,}$ ]] \
    || [[ "$subject" == "chore(${goal}): release T1 contract lock" ]]
}

# 0 if goals/<GOAL-ID>/t1.lock is committed at HEAD (an uncommitted file never counts).
harness_lock_in_head() {
  git cat-file -e "HEAD:goals/${1}/t1.lock" 2>/dev/null
}

# Prints the locked commit SHA recorded in goals/<GOAL-ID>/t1.lock at HEAD.
harness_lock_sha() {
  git show "HEAD:goals/${1}/t1.lock" 2>/dev/null | head -n 1 | tr -d '[:space:]'
}

# Prints the GOAL-ID whose T1 lock is active (empty if none). Order: explicit GOAL-ID
# arg, then the current goal/<GOAL-ID>[-tN] branch's own lock (other goals' locks never
# bind a goal branch), else the first goals/*/t1.lock committed at HEAD (any other
# branch, e.g. a claude/ thread branch, inherits the lock it carries).
harness_resolve_lock() {
  local goal_arg="${1:-}" branch raw_goal base_goal g d
  if [[ -n "$goal_arg" ]]; then
    harness_lock_in_head "$goal_arg" && echo "$goal_arg"
    return 0
  fi
  branch="$(git symbolic-ref --short HEAD 2>/dev/null || true)"
  if [[ "$branch" =~ ^goal/(GOAL-[0-9A-Za-z_-]+)$ ]]; then
    raw_goal="${BASH_REMATCH[1]}"
    base_goal="$(printf '%s' "$raw_goal" | sed -E 's/-t[0-9]+[a-z]?$//')"
    for g in "$raw_goal" "$base_goal"; do
      if harness_lock_in_head "$g"; then
        echo "$g"
        return 0
      fi
    done
    return 0
  fi
  while IFS= read -r d; do
    g="${d#goals/}"
    if harness_lock_in_head "$g"; then
      echo "$g"
      return 0
    fi
  done < <(git ls-tree -d --name-only HEAD goals/ 2>/dev/null)
  return 0
}
