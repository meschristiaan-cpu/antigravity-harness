#!/usr/bin/env bash
set -euo pipefail

# Goal dependency gate. A goal declares the goals that must be merged first in its
# spec ("- **Depends on:** `GOAL-002`") or in the Depends On column of docs/BACKLOG.md.
# A dependency counts as merged once the default branch no longer has goals/<ID>/
# (T6 removed it) and its history shows the goal: the goals/<ID>/ path, or a
# "<type>(<ID>):" commit scope, or a squash-merge subject "<ID>: <title> (#N)".
#
# Usage:
#   ./scripts/check-goal-deps.sh <GOAL-ID>   # exit 0 ready, 6 waiting on an unmerged dependency
#   ./scripts/check-goal-deps.sh             # list every drafted/queued goal as READY or WAITING (exit 0)

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: check-goal-deps.sh must be run inside a git repository." >&2
  exit 1
fi
cd "$REPO_ROOT"

GOAL_ID_RE='GOAL-[0-9][0-9A-Za-z_]*'

# Default branch the dependencies must be merged into (falls back to HEAD).
# shellcheck source=harness-lib.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/harness-lib.sh"
BASE_REF="$(harness_default_base_ref)"
BASE_REF="${BASE_REF:-HEAD}"

# Prints the GOAL IDs listed on a goal's spec "Depends on" line (nothing if absent or None).
spec_deps() {
  local spec="goals/$1/spec.md"
  [[ -f "$spec" ]] || return 0
  grep -iE '^[[:space:]]*[-*]?[[:space:]]*(\*\*)?Depends on:?' "$spec" | head -n 1 \
    | grep -oE "$GOAL_ID_RE" | grep -vx "$1" || true
}

# Prints "<ID>|<deps>" for each queued row of docs/BACKLOG.md that has a Depends On column.
backlog_rows() {
  local file="docs/BACKLOG.md" header col
  [[ -f "$file" ]] || return 0
  header="$(grep -m1 -E '^\|[[:space:]]*Goal ID' "$file" || true)"
  [[ -n "$header" ]] || return 0
  col="$(awk -F'|' '{ for (i = 2; i <= NF; i++) if (tolower($i) ~ /depends on/) { print i; exit } }' <<< "$header")"
  [[ -n "$col" ]] || return 0
  awk -F'|' -v col="$col" '
    /^\|[[:space:]]*Goal ID/ { inq = 1; next }
    inq && !/^\|/ { inq = 0 }
    inq && $2 ~ /GOAL-[0-9]/ {
      id = $2; gsub(/[^A-Za-z0-9_-]/, "", id)
      print id "|" $col
    }' "$file"
}

# 0 if the dependency is merged into BASE_REF.
dep_merged() {
  local dep="$1"
  if git cat-file -e "${BASE_REF}:goals/${dep}" 2>/dev/null; then
    return 1
  fi
  [[ -n "$(git log -n 1 --format=%h "$BASE_REF" -- "goals/${dep}" 2>/dev/null)" ]] && return 0
  # "<type>(<ID>): ..." anywhere in a message, or a squash-merged PR titled "<ID>: <title> (#12)".
  [[ -n "$(git log -n 1 --format=%h -F --grep="(${dep})" "$BASE_REF" 2>/dev/null)" ]] && return 0
  grep -qE "^${dep}:" <<< "$(git log --format=%s "$BASE_REF" 2>/dev/null)"
}

# Prints the unmerged dependencies, one per line, each with a short reason.
unmerged_deps() {
  local dep
  for dep in "$@"; do
    [[ -z "$dep" ]] && continue
    dep_merged "$dep" && continue
    if git cat-file -e "${BASE_REF}:goals/${dep}" 2>/dev/null; then
      echo "${dep} (in progress on ${BASE_REF}, not closed)"
    elif [[ -d "goals/${dep}" ]]; then
      echo "${dep} (drafted, not merged into ${BASE_REF})"
    else
      echo "${dep} (not merged into ${BASE_REF})"
    fi
  done
}

join_lines() { paste -sd ',' - | sed 's/,/, /g'; }

if [[ $# -gt 1 ]] || [[ "${1:-}" == -* ]]; then
  echo "Usage: $0 [GOAL-ID]" >&2
  exit 1
fi

if [[ $# -eq 1 ]]; then
  GOAL_ID="$1"
  if [[ -f "goals/${GOAL_ID}/spec.md" ]]; then
    DEPS="$(spec_deps "$GOAL_ID")"
  else
    DEPS="$(backlog_rows | awk -F'|' -v id="$GOAL_ID" '$1 == id { print $2 }' | grep -oE "$GOAL_ID_RE" | grep -vx "$GOAL_ID" || true)"
  fi
  # shellcheck disable=SC2086 # one ID per word
  WAITING="$(unmerged_deps $DEPS)"
  if [[ -n "$WAITING" ]]; then
    echo "BLOCKED (exit 6): ${GOAL_ID} depends on goals that are not merged yet:" >&2
    while IFS= read -r line; do echo "  - ${line}" >&2; done <<< "$WAITING"
    echo "Merge them first (run 'git fetch' if they just merged), or pick a READY goal: ./scripts/check-goal-deps.sh" >&2
    exit 6
  fi
  if [[ -n "$DEPS" ]]; then
    echo "OK: ${GOAL_ID} dependencies merged into ${BASE_REF} ($(join_lines <<< "$DEPS"))."
  else
    echo "OK: ${GOAL_ID} has no dependencies."
  fi
  exit 0
fi

# List mode: drafted goals (spec wins) then queued backlog rows.
SEEN=" "
print_row() {
  local id="$1" deps="$2" waiting
  # shellcheck disable=SC2086
  waiting="$(unmerged_deps $deps | cut -d' ' -f1 | join_lines)"
  if [[ -n "$waiting" ]]; then
    printf '%-12s WAITING  on %s\n' "$id" "$waiting"
  elif [[ -n "$deps" ]]; then
    printf '%-12s READY    (after %s)\n' "$id" "$(join_lines <<< "$deps")"
  else
    printf '%-12s READY    (independent)\n' "$id"
  fi
}

echo "=== Goal Dependencies (merged = closed on ${BASE_REF}) ==="
FOUND=0
for d in goals/GOAL-*; do
  [[ -d "$d" ]] || continue
  id="$(basename "$d")"
  [[ "$id" == "GOAL-TEMPLATE" ]] && continue
  FOUND=1
  SEEN="${SEEN}${id} "
  print_row "$id" "$(spec_deps "$id")"
done
while IFS='|' read -r id deps; do
  [[ -z "$id" || "$SEEN" == *" ${id} "* ]] && continue
  FOUND=1
  SEEN="${SEEN}${id} "
  print_row "$id" "$(grep -oE "$GOAL_ID_RE" <<< "$deps" | grep -vx "$id" || true)"
done < <(backlog_rows)
if (( FOUND == 0 )); then
  echo "(no drafted or queued goals)"
fi
