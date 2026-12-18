# Claude Code Harness Adapter (`CLAUDE.md`)

Canonical harness: `AGENTS.md`, `.antigravity/rules.md`, and `.agents/` (single source of truth).

@AGENTS.md
@.antigravity/rules.md

## Tool & Runtime Mapping (Antigravity -> Claude Code)

Map Antigravity primitives to Claude Code:

| Canonical Harness Reference | Claude Code Equivalent |
| :--- | :--- |
| `ask_question` | `AskUserQuestion` (main session only; `(Recommended)` option first) |
| native `/grill-me` | `.claude/skills/grill-me/SKILL.md` (up to 4 independent questions per call; dependent ones in the next) |
| `/goal`, `/verify` (workflow commands) | `/run-goal`, `/verify-goal` (bare `/goal` is Claude Code's own loop) |
| `view_file` (including PNG screenshots) | `Read` (supports visual inspection of PNG/image files directly) |
| `view_file` on a demo video | `Read` cannot open video: extract 3–5 frames (`ffmpeg -i demo.mp4 -vf fps=1/3 frame_%02d.png`) and `Read` those |
| `invoke_subagent` (`T5` Verifier) | `Agent` tool with `.claude/agents/verifier.md` (`disallowedTools: [Edit, Write, NotebookEdit]`) |
| `Browser Subagent` (`T5` `[MANUAL]` UI QA) | Playwright CLI/MCP or Chrome MCP to execute live checks, capture numbered screenshots + demo video, and inspect every PNG with `Read` |
| Walkthrough artifact / artifact directory (`T5`–`T6`) | Stage `T5` media in `${TMPDIR:-/tmp}/harness-t5/GOAL-XXX/` (the Verifier writes nothing in the repo); the walkthrough is the closeout summary and PR description, with links to committed `docs/media/goal-xxx/` files |
| `/learn` | `/learn` (wrapper for `retrospective-learn`) |
| `HARNESS_MODEL_*` (`inherit` / `flash_lite` / `flash` / `pro`) | Claude Code model tiers (`inherit` / `haiku` / `sonnet` / `opus`) |

## Claude Code Specifics
- `.claude/settings.json` runs `scripts/claude-protected-hook.sh` before `Edit|Write`, blocking protected paths (`exit 2`) while a `harness-t1` lock is active.
- Commands: `/draft-goal`, `/grill-me`, `/run-goal`, `/goal-lite`, `/swarm`, `/verify-goal`, `/close-goal`, `/learn`, `/project-configuration` (thin wrappers over `.agents/`). Bare `/goal` and `/verify` stay Claude Code's own; for hands-off runs: `/goal Execute GOAL-XXX end-to-end following .agents/workflows/goal.md until T6 closes and ./scripts/pre-merge-check.sh passes`.
- Personal overrides go in `.claude/settings.local.json` (preserved by `./scripts/sync-harness.sh`).

## Claude Projects (cloud threads)
Each thread runs Claude Code in a fresh clone, so this file, skills and gates load, but nobody types slash commands.
- **Commands:** a request in words ("run /goal-lite on GOAL-002") means follow that command's skill.
- **Questions:** with no `AskUserQuestion` picker, `/grill-me` and `T0c` sign-off use the headless fallback: ask in plain text (numbered options, recommended first) and wait for the reply. Never assume defaults unless told to.
- **One goal, one thread:** the `harness-t1/GOAL-XXX` lock tag is local to the clone and is lost when the container ends, so run `T1`–`T6` in one thread.
- **Tags and releases:** threads cannot push tags or publish releases. Bump `VERSION` (plus optional `.github/release-notes/vX.Y.Z.md`) in a PR; `.github/workflows/release.yml` publishes on merge. Clones without that workflow leave releases to a human.
