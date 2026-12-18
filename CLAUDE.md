# Claude Code Harness Adapter (`CLAUDE.md`)

Canonical harness: `AGENTS.md`, `.antigravity/rules.md`, and `.agents/` (single source of truth).

@AGENTS.md
@.antigravity/rules.md

## Tool & Runtime Mapping (Antigravity -> Claude Code)

Map Antigravity primitives to Claude Code:

| Canonical Harness Reference | Claude Code Equivalent |
| :--- | :--- |
| `ask_question` | `AskUserQuestion` (one question at a time, `(Recommended)` option first) |
| `/goal`, `/verify` (workflow commands) | `/run-goal`, `/verify-goal` (bare `/goal` is Claude Code's own loop) |
| `view_file` (including PNG screenshots) | `Read` (supports visual inspection of PNG/image files directly) |
| `view_file` on a demo video | `Read` cannot open video: extract 3–5 frames (`ffmpeg -i demo.mp4 -vf fps=1/3 frame_%02d.png`) and `Read` those |
| `invoke_subagent` (`T5` Verifier) | `Agent` tool with `.claude/agents/verifier.md` (`disallowedTools: [Edit, Write, NotebookEdit]`) |
| `Browser Subagent` (`T5` `[MANUAL]` UI QA) | Playwright CLI/MCP or Chrome MCP to execute live checks, capture numbered screenshots + demo video, and inspect every PNG with `Read` |
| `HARNESS_MODEL_*` (`inherit` / `flash_lite` / `flash` / `pro`) | Claude Code model tiers (`inherit` / `haiku` / `sonnet` / `opus`) |

## Claude Code Specifics
- `.claude/settings.json` runs `scripts/claude-protected-hook.sh` before `Edit|Write`, blocking protected paths (`exit 2`) while a `harness-t1` lock is active.
- Commands: `/draft-goal`, `/run-goal`, `/goal-lite`, `/swarm`, `/verify-goal`, `/close-goal`, `/project-configuration` (thin wrappers over `.agents/`). Bare `/goal` and `/verify` stay Claude Code's own; for hands-off runs: `/goal Execute GOAL-XXX end-to-end following .agents/workflows/goal.md until T6 closes and ./scripts/pre-merge-check.sh passes`.
- Personal overrides go in `.claude/settings.local.json` (preserved by `./scripts/sync-harness.sh`).
