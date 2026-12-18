#!/usr/bin/env bash
set -euo pipefail

# Safely sync harness-owned core files from upstream antigravity-harness
# without overwriting project-owned files (scripts/harness.env, docs/,
# goals/GOAL-XXX/, .github/workflows/, README.md, or app code).
#
# Usage:
#   ./scripts/sync-harness.sh [--ref <branch|tag|sha>] [--repo <url_or_path>] [--dry-run]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: sync-harness.sh must be run inside a git repository." >&2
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

TAG_PREFIX="${HARNESS_T1_TAG:-harness-t1}"
UPSTREAM_REPO="${HARNESS_UPSTREAM_REPO:-https://github.com/meschristiaan-cpu/antigravity-harness.git}"
UPSTREAM_REF="main"
DRY_RUN=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --ref)
      UPSTREAM_REF="${2:-}"
      shift 2
      ;;
    --ref=*)
      UPSTREAM_REF="${1#*=}"
      shift
      ;;
    --repo)
      UPSTREAM_REPO="${2:-}"
      shift 2
      ;;
    --repo=*)
      UPSTREAM_REPO="${1#*=}"
      shift
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--ref <branch|tag|sha>] [--repo <url_or_path>] [--dry-run]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument '$1'" >&2
      exit 1
      ;;
  esac
done

# Refuse to mutate harness scripts while a T1 lock is active on this branch
MERGED_LOCK="$(git tag --merged HEAD --list "${TAG_PREFIX}/*" 2>/dev/null | head -n 1 || true)"
if [[ -n "$MERGED_LOCK" ]] || git rev-parse --verify --quiet "refs/tags/${TAG_PREFIX}" >/dev/null; then
  echo "BLOCKED (exit 2): Cannot sync harness core while a T1 lock tag is active (${MERGED_LOCK:-$TAG_PREFIX})." >&2
  echo "Finish or close the active goal first." >&2
  exit 2
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

UPSTREAM_DIR="${TMP_DIR}/upstream"
echo "==> Fetching upstream harness (${UPSTREAM_REPO} @ ${UPSTREAM_REF})..."
if ! git clone -q --depth 1 --branch "$UPSTREAM_REF" "$UPSTREAM_REPO" "$UPSTREAM_DIR" 2>/dev/null; then
  rm -rf "$UPSTREAM_DIR"
  git clone -q --no-checkout "$UPSTREAM_REPO" "$UPSTREAM_DIR"
  git -C "$UPSTREAM_DIR" checkout -q "$UPSTREAM_REF"
fi

UPSTREAM_SHA="$(git -C "$UPSTREAM_DIR" rev-parse --short HEAD)"
echo "==> Upstream revision: ${UPSTREAM_SHA}"

sync_file() {
  local rel="$1"
  local src="${UPSTREAM_DIR}/${rel}"
  local dst="${REPO_ROOT}/${rel}"
  [[ -f "$src" ]] || return 0

  if [[ -f "$dst" ]] && cmp -s "$src" "$dst"; then
    return 0
  fi

  if (( DRY_RUN == 1 )); then
    if [[ -f "$dst" ]]; then
      echo "  [dry-run update] ${rel}"
    else
      echo "  [dry-run add]    ${rel}"
    fi
  else
    mkdir -p "$(dirname "$dst")"
    cp -p "$src" "$dst"
    echo "  [synced] ${rel}"
  fi
}

# Strictly allow-listed harness-owned core paths ONLY.
# NEVER touches scripts/harness.env, docs/, goals/GOAL-XXX/, .agents/skills/project-lessons/,
# .claude/settings.local.json, .github/workflows/, README.md, or app source.
sync_file "AGENTS.md"
sync_file "CLAUDE.md"
sync_file ".antigravity/rules.md"

while IFS= read -r rel; do
  [[ -z "$rel" ]] && continue
  case "$rel" in
    .agents/skills/project-lessons/*|.claude/settings.local.json) continue ;;
  esac
  sync_file "$rel"
done < <(
  cd "$UPSTREAM_DIR"
  find .agents .claude goals/GOAL-TEMPLATE evals -type f 2>/dev/null | sed 's|^\./||' | sort
  find scripts -maxdepth 1 -type f -name '*.sh' 2>/dev/null | sort
)

# Remove deprecated harness wrappers: v1.4.0 /goal & /verify (shadowed Claude Code built-ins) and
# the /swarm command removed after v1.5.0 (only removes files pointing to .agents/workflows/,
# never user/Claude-generated recipes)
for deprecated_wrapper in ".claude/skills/goal/SKILL.md" ".claude/skills/verify/SKILL.md" ".claude/skills/swarm/SKILL.md"; do
  if [[ -f "${REPO_ROOT}/${deprecated_wrapper}" ]] && grep -q '\.agents/workflows/' "${REPO_ROOT}/${deprecated_wrapper}" 2>/dev/null; then
    if (( DRY_RUN == 1 )); then
      echo "  [dry-run remove] ${deprecated_wrapper}"
    else
      rm -f "${REPO_ROOT}/${deprecated_wrapper}"
      rmdir "$(dirname "${REPO_ROOT}/${deprecated_wrapper}")" 2>/dev/null || true
      echo "  [removed] ${deprecated_wrapper}"
    fi
  fi
done

# Remove canonical harness files that upstream deleted (sync never deletes otherwise).
# Each entry is "path|marker": the file is removed only if upstream no longer ships it
# and it still contains the harness marker, so a project's own file of that name stays.
for deprecated_entry in ".agents/workflows/swarm.md|ORCHESTRATED_PARALLEL"; do
  deprecated_file="${deprecated_entry%%|*}"
  deprecated_marker="${deprecated_entry#*|}"
  [[ -f "${UPSTREAM_DIR}/${deprecated_file}" ]] && continue
  if [[ -f "${REPO_ROOT}/${deprecated_file}" ]] && grep -q "$deprecated_marker" "${REPO_ROOT}/${deprecated_file}" 2>/dev/null; then
    if (( DRY_RUN == 1 )); then
      echo "  [dry-run remove] ${deprecated_file}"
    else
      rm -f "${REPO_ROOT}/${deprecated_file}"
      echo "  [removed] ${deprecated_file}"
    fi
  fi
done

if (( DRY_RUN == 1 )); then
  echo "OK: Dry run complete (no files modified; scripts/harness.env and docs/ untouched)."
  exit 0
fi

chmod +x "$REPO_ROOT"/scripts/*.sh "$REPO_ROOT"/evals/*.sh
echo "==> Verifying synced harness hygiene..."
"$REPO_ROOT/evals/run-evals.sh" --track hygiene
echo "OK: Harness core synced to ${UPSTREAM_SHA} (scripts/harness.env, docs/, and project files preserved)."
