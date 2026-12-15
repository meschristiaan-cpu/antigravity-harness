# Claude Code Harness Adapter (`CLAUDE.md`)

This repository uses the **Antigravity Agentic Engineering Harness**. The canonical operating manual, workspace rules, skills, and workflows live in **`AGENTS.md`**, **`.antigravity/rules.md`**, and **`.agents/`** (single source of truth).

Always read and obey [`AGENTS.md`](AGENTS.md) and [`.antigravity/rules.md`](.antigravity/rules.md).

## Tool & Runtime Mapping (Antigravity -> Claude Code)

When any file in `AGENTS.md`, `.antigravity/rules.md`, or `.agents/` references an Antigravity-specific primitive, map it directly to its Claude Code equivalent:

| Canonical Harness Reference | Claude Code Equivalent |
| :--- | :--- |
| `ask_question` | `AskUserQuestion` (one question at a time, `(Recommended)` option first) |
| `view_file` (including PNG screenshots) | `Read` (supports visual inspection of PNG/image files directly) |
| `invoke_subagent` (`T5` Verifier) | `Agent` tool with `.claude/agents/verifier.md` (`disallowedTools: [Edit, Write, NotebookEdit]`) |
| `Browser Subagent` (`T5` `[MANUAL]` UI QA) | Playwright CLI/MCP or Chrome MCP to execute live checks, capture numbered screenshots + demo video, and inspect every PNG with `Read` |
| `HARNESS_MODEL_*` (`inherit` / `flash_lite` / `flash` / `pro`) | Claude Code model tiers (`inherit` / `haiku` / `sonnet` / `opus`) |

## Native Claude Code Guards

- **Pre-write protected-path block:** `.claude/settings.json` registers a `PreToolUse` hook (`scripts/claude-protected-hook.sh`) on `Edit|Write` that blocks modifications to frozen `*contract*` tests, `goals/*/spec.md`, `docs/INVARIANTS.md`, `scripts/harness.env`, and `scripts/*.sh` (`exit 2`) *before* touching disk whenever a `harness-t1` lock tag is active.
- **Read-only `T5` subagent:** `.claude/agents/verifier.md` mechanically enforces read-only diff auditing at `T5`.
- **Slash commands:** `.claude/skills/*/SKILL.md` expose the exact same slash commands (`/project-configuration`, `/goal-authoring`, `/draft-goal`, `/goal`, `/swarm`, `/verify`, `/close-goal`, etc.) as thin pointers to `.agents/`.
- **Local overrides:** Keep personal Claude Code overrides in `.claude/settings.local.json` (gitignored / preserved by `./scripts/sync-harness.sh`).
