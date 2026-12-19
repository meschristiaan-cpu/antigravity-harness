# Antigravity Agentic Engineering Harness (`AGENTS.md`)

Stack-agnostic harness: `/draft-goal "<idea>"` refines requirements (`T0a`–`T0c`); `/goal GOAL-XXX` (or `/goal-lite`) executes them (`T1`–`T6`). Every run enters as `[ROLE: ORCHESTRATOR]`, which never writes application or test code. Modes (`SINGLE_AGENT`, `TEAMWORK` default, `LITE`), stage cards and halt conditions: `.agents/skills/orchestrator-control/SKILL.md` (single source of truth). Workspace rules: `.antigravity/rules.md`.

## Mechanical Gates (exit codes)
`check-protected-paths.sh` `2` · `tdd-loop.sh` circuit breaker `3` · `check-atomic-commits.sh` `4` · `check-t5-media.sh` `5` · `check-goal-deps.sh` `6` (`Depends on` goals must be merged first) · `goal-sync.sh` `7` (goal branch must be clean and pushed) · `check-system-docs.sh` `8` (code changes need a `docs/system/` update or a `System-Docs: unchanged` trailer) · `pre-merge-check.sh` fails closed until `scripts/harness.env` is configured. Every gate prints its own fix; follow it.

## Principles
Why these exist (North Star, objectives): `VISION.md`, read on demand only.
1. **Contract first:** behavior is frozen as Red `*contract*` tests before any implementation, so workers cannot weaken the target to go green.
2. **Mechanical over prose:** every rule that matters is a script with an exit code; prose explains, gates enforce.
3. **Lean memory:** `docs/` is updated in place within fixed budgets (`ACTIVE_STATE.md` ≤ 40 lines, Tier-1 ≤ 6,000 tokens); finished goals are deleted, not archived.
