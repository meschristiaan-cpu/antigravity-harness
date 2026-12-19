# Claude Code Harness Adapter (`CLAUDE.md`)

Canonical harness: `AGENTS.md`, `.antigravity/rules.md`, and `.agents/` (single source of truth).

@AGENTS.md
@.antigravity/rules.md

## Tool Mapping (Antigravity → Claude Code)
| Harness reference | Claude Code |
| :--- | :--- |
| `ask_question` | `AskUserQuestion` (main session only; `(Recommended)` option first) |
| `/grill-me` | `.claude/skills/grill-me/SKILL.md` (up to 4 independent questions per call) |
| `/goal`, `/verify` | `/run-goal`, `/verify-goal` (bare `/goal` is Claude Code's own loop) |
| `view_file` | `Read` (opens PNGs; for video see `verifier-audit/ui-media.md`) |
| `invoke_subagent` (`T5` Verifier) | `Agent` with `.claude/agents/verifier.md` (read-only) |
| `HARNESS_MODEL_*` tiers | `inherit` / `haiku` / `sonnet` / `opus` |

## Claude Code Specifics
- `.claude/settings.json` runs `scripts/claude-protected-hook.sh` before `Edit|Write`, blocking protected paths (`exit 2`) while a `goals/*/t1.lock` lock is committed.
- Commands are thin wrappers over `.agents/`: `/draft-goal`, `/grill-me`, `/run-goal`, `/goal-lite`, `/verify-goal`, `/close-goal`, `/learn`, `/project-configuration`, and `/demo-media` (on demand only, never automatic). Hands-off run: `/goal Execute GOAL-XXX end-to-end following .agents/workflows/goal.md until T6 closes and ./scripts/pre-merge-check.sh passes`.
- Personal overrides go in `.claude/settings.local.json` (preserved by `./scripts/sync-harness.sh`).

## Claude Projects (cloud threads)
Each thread is a fresh clone: this file, skills and gates load, but nobody types slash commands.
- A request in words ("run /goal-lite on GOAL-002") means follow that command's skill.
- With no `AskUserQuestion` picker, `/grill-me` and `T0c` sign-off ask in plain text (numbered options, recommended first) and wait. Never assume defaults unless told to.
- The T1 lock (`goals/GOAL-XXX/t1.lock`) and `Next:` line travel with the pushed branch, so a goal can resume in a later thread.
- Threads cannot push tags or publish releases: bump `VERSION` (plus optional `.github/release-notes/vX.Y.Z.md`) in a PR and `.github/workflows/release.yml` publishes on merge.

## Compact Instructions
When compacting, keep: the active `GOAL-XXX`, mode and current stage, the `Next:` line, failing test names with their last error, files changed in this stage, and open `T5` findings. Drop full test logs, diffs and file dumps; they can be re-read. The `SessionStart` `compact` hook re-prints `./scripts/goal-status.sh`.
