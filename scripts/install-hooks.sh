#!/usr/bin/env bash
set -euo pipefail

# Opt-in local git hook installer for the Antigravity Agentic Engineering Harness.
# Installs:
#   - pre-commit: enforces ./scripts/check-protected-paths.sh (exit 2 on tamper)
#   - commit-msg: enforces Conventional Commits & rejects WIP/fixup!/squash! subjects
#
# Refuses to overwrite existing non-harness hooks or custom core.hooksPath (e.g. Husky/Lefthook)
# unless --force is explicitly provided.
#
# Usage:
#   ./scripts/install-hooks.sh [--install | --uninstall | --status] [--force]

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: install-hooks.sh must be run inside a git repository." >&2
  exit 1
fi

ACTION="install"
FORCE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --install)
      ACTION="install"
      shift
      ;;
    --uninstall)
      ACTION="uninstall"
      shift
      ;;
    --status)
      ACTION="status"
      shift
      ;;
    --force)
      FORCE=1
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--install | --uninstall | --status] [--force]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument '$1'" >&2
      echo "Usage: $0 [--install | --uninstall | --status] [--force]" >&2
      exit 1
      ;;
  esac
done

MARKER="# ANTIGRAVITY-HARNESS-HOOK"
CUSTOM_HOOKS_PATH="$(git -C "$REPO_ROOT" config --get core.hooksPath 2>/dev/null || true)"
GIT_COMMON_DIR="$(git -C "$REPO_ROOT" rev-parse --git-common-dir)"
if [[ "$GIT_COMMON_DIR" != /* ]]; then
  GIT_COMMON_DIR="${REPO_ROOT}/${GIT_COMMON_DIR}"
fi
HOOKS_DIR="${GIT_COMMON_DIR}/hooks"

is_harness_hook() {
  local path="$1"
  [[ -f "$path" ]] && grep -qF "$MARKER" "$path"
}

if [[ "$ACTION" == "status" ]]; then
  echo "Hooks directory: ${HOOKS_DIR}"
  if [[ -n "$CUSTOM_HOOKS_PATH" ]]; then
    echo "core.hooksPath: ${CUSTOM_HOOKS_PATH} (custom hook manager detected)"
  fi
  for h in pre-commit commit-msg; do
    if is_harness_hook "${HOOKS_DIR}/${h}"; then
      echo "  ${h}: installed (harness-managed)"
    elif [[ -f "${HOOKS_DIR}/${h}" ]]; then
      echo "  ${h}: present (external/unmanaged)"
    else
      echo "  ${h}: not installed"
    fi
  done
  exit 0
fi

if [[ "$ACTION" == "uninstall" ]]; then
  for h in pre-commit commit-msg; do
    target="${HOOKS_DIR}/${h}"
    if is_harness_hook "$target"; then
      rm -f "$target"
      echo "Removed harness hook: ${target}"
    elif [[ -f "$target" ]]; then
      echo "Skipped non-harness hook: ${target}"
    fi
  done
  exit 0
fi

# --install
if [[ -n "$CUSTOM_HOOKS_PATH" && "$FORCE" -ne 1 ]]; then
  echo "BLOCKED: Custom core.hooksPath is configured ('${CUSTOM_HOOKS_PATH}')." >&2
  echo "Integrate ./scripts/check-protected-paths.sh and ./scripts/check-atomic-commits.sh into your existing hook manager, or re-run with --force." >&2
  exit 1
fi

mkdir -p "$HOOKS_DIR"

for h in pre-commit commit-msg; do
  target="${HOOKS_DIR}/${h}"
  if [[ -f "$target" ]] && ! is_harness_hook "$target" && [[ "$FORCE" -ne 1 ]]; then
    echo "BLOCKED: Existing non-harness hook found at '${target}'. Pass --force to overwrite." >&2
    exit 1
  fi
done

cat > "${HOOKS_DIR}/pre-commit" <<'EOF'
#!/usr/bin/env bash
# ANTIGRAVITY-HARNESS-HOOK
set -euo pipefail

REPO_ROOT="$(git rev-parse --show-toplevel)"
if [[ -x "${REPO_ROOT}/scripts/check-protected-paths.sh" ]]; then
  "${REPO_ROOT}/scripts/check-protected-paths.sh"
fi
EOF

cat > "${HOOKS_DIR}/commit-msg" <<'EOF'
#!/usr/bin/env bash
# ANTIGRAVITY-HARNESS-HOOK
set -euo pipefail

MSG_FILE="${1:-}"
if [[ -z "$MSG_FILE" || ! -f "$MSG_FILE" ]]; then
  exit 0
fi

REPO_ROOT="$(git rev-parse --show-toplevel)"
if [[ -f "${REPO_ROOT}/scripts/harness.env" ]]; then
  # shellcheck disable=SC1091
  source "${REPO_ROOT}/scripts/harness.env"
fi

MAX_SUBJECT_LEN="${HARNESS_ATOMIC_MAX_SUBJECT_LEN:-100}"
SUBJECT="$(grep -vE '^[[:space:]]*(#|$)' "$MSG_FILE" | head -n 1 || true)"

# Allow standard git-generated merge/revert commit messages
if [[ "$SUBJECT" =~ ^(Merge|Revert)[[:space:]] ]]; then
  exit 0
fi

CONVENTIONAL_RE='^(feat|fix|refactor|test|docs|chore|ci|build|perf|style|revert)(\([a-zA-Z0-9._/-]+\))?!?: [^[:space:]].*$'
SCRATCH_RE='^(wip|fixup!|squash!|amend!|tmp|temp|checkpoint|asdf|test commit)([[:space:]:(-]|$)'
LOWER_SUBJECT="$(printf '%s' "$SUBJECT" | tr '[:upper:]' '[:lower:]')"

if [[ "$LOWER_SUBJECT" =~ $SCRATCH_RE ]]; then
  echo "BLOCKED (commit-msg): Scratch/WIP commit disallowed ('${SUBJECT}')." >&2
  exit 4
fi

if [[ ! "$SUBJECT" =~ $CONVENTIONAL_RE ]]; then
  echo "BLOCKED (commit-msg): Subject must follow Conventional Commits ('<type>(<scope>): <imperative summary>')." >&2
  echo "  Got: '${SUBJECT}'" >&2
  exit 4
fi

if (( ${#SUBJECT} > MAX_SUBJECT_LEN )); then
  echo "BLOCKED (commit-msg): Subject exceeds ${MAX_SUBJECT_LEN} chars (${#SUBJECT} chars)." >&2
  exit 4
fi
EOF

chmod +x "${HOOKS_DIR}/pre-commit" "${HOOKS_DIR}/commit-msg"
echo "OK: Installed harness pre-commit and commit-msg hooks in ${HOOKS_DIR}."
