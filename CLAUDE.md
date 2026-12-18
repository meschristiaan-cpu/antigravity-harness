# Claude Code Harness Adapter (`CLAUDE.md`)

This repository uses the **Antigravity Agentic Engineering Harness**. The canonical operating manual, workspace rules, skills, and workflows live in **`AGENTS.md`**, **`.antigravity/rules.md`**, and **`.agents/`** (single source of truth).

@AGENTS.md
@.antigravity/rules.md

## Tool & Runtime Mapping (Antigravity -> Claude Code)

When any file in `AGENTS.md`, `.antigravity/rules.md`, or `.agents/` references an Antigravity-specific primitive, map it directly to its Claude Code equivalent:

| Canonical Harness Reference | Claude Code Equivalent |
| :--- | :--- |
| `ask_question` | `AskUserQuestion` (one question at a time, `(Recommended)` option first) |
| `/goal`, `/verify` (workflow commands) | `/run-goal`, `/verify-goal` (bare `/goal` is Claude Code's own loop) |
| `view_file` (including PNG screenshots) | `Read` (supports visual inspection of PNG/image files directly) |
| `view_file` on a demo video | `Read` cannot open video: extract 3–5 frames (`ffmpeg -i demo.mp4 -vf fps=1/3 frame_%02d.png`) and `Read` those |
| `invoke_subagent` (`T5` Verifier) | `Agent` tool with `.claude/agents/verifier.md` (`disallowedTools: [Edit, Write, NotebookEdit]`) |
| `Browser Subagent` (`T5` `[MANUAL]` UI QA) | Playwright CLI/MCP or Chrome MCP to execute live checks, capture numbered screenshots + demo video, and inspect every PNG with `Read` |
| `HARNESS_MODEL_*` (`inherit` / `flash_lite` / `flash` / `pro`) | Claude Code model tiers (`inherit` / `haiku` / `sonnet` / `opus`) |

## Native Claude Code Guards & Collision-Free Commands

- **Pre-write protected-path block:** `.claude/settings.json` registers a `PreToolUse` hook (`scripts/claude-protected-hook.sh`) on `Edit|Write` that blocks modifications to frozen `*contract*` tests, `goals/*/spec.md`, `docs/INVARIANTS.md`, `scripts/harness.env`, and `scripts/*.sh` (`exit 2`) *before* touching disk whenever a `harness-t1` lock tag is active.
- **Read-only `T5` subagent:** `.claude/agents/verifier.md` mechanically enforces read-only diff auditing at `T5`.
- **Collision-free slash commands:** `.claude/skills/*/SKILL.md` expose `/project-configuration`, `/goal-authoring`, `/draft-goal`, `/run-goal`, `/goal-lite`, `/swarm`, `/verify-goal`, `/close-goal`, and all specialist skills as thin pointers to `.agents/`. The harness uses **`/run-goal`** and **`/verify-goal`** (instead of `/goal` and `/verify`) so Claude Code's built-in `/goal` autonomous loop and bundled `/verify` skill remain completely intact.
- **Pairing with Claude Code's native `/goal`:** For hands-off multi-turn execution with Claude Code's built-in evaluator loop, run:
  `/goal Execute GOAL-XXX end-to-end (T1-T6) following .agents/workflows/goal.md until T6 closes and ./scripts/pre-merge-check.sh passes`
- **Local overrides:** Keep personal Claude Code overrides in `.claude/settings.local.json` (preserved by `./scripts/sync-harness.sh`).
