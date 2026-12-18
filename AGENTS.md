# Antigravity Agentic Engineering Harness (`AGENTS.md`)

Stack-agnostic harness: `/draft-goal "<idea>"` refines requirements (`T0a`–`T0c`), `/goal GOAL-XXX` executes them (`T1`–`T6`). Workspace rules: `.antigravity/rules.md`. Control plane, stage sequence, and halt conditions: `.agents/skills/orchestrator-control/SKILL.md` (single source of truth).

## Execution Modes
Every `/draft-goal` or `/goal` run enters as `[ROLE: ORCHESTRATOR]`, which never writes application or test code.
- **`[MODE: SINGLE_AGENT]`:** 1–2 file fix, no schema/invariant/contract change → direct edit + `./scripts/pre-merge-check.sh`.
- **`[MODE: TEAMWORK]` (default):** `/goal GOAL-XXX` → `T1` contract lock → `T2` → `T3` → `T3b` → `T4` → fresh `T5` Verifier → `T6` curation.
- **`[MODE: LITE]`:** `[STANDARD]` risk, one track → `/goal-lite GOAL-XXX` → `T1` lock → one implementation track → `T5` Verifier (screenshots only) → short `T6`.
- **`[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`):** ≥ 3 strictly disjoint `Write` tracks behind a locked `T1` contract.

## Mechanical Gates (exit codes)
`check-protected-paths.sh` `2` · `tdd-loop.sh` circuit breaker `3` → `debugger-escalation` · `check-atomic-commits.sh` `4` · `check-t5-media.sh` `5` · `check-goal-deps.sh` `6` (a goal's `Depends on` goals must be merged first) · `goal-sync.sh` `7` (every step ends with `--push`; the next refuses to start unless the goal branch is clean and in sync with the remote) · `pre-merge-check.sh` fails closed until `scripts/harness.env` is configured.

## Principles
1. **Contract first:** behavior is frozen as Red `*contract*` tests before any implementation, so workers cannot weaken the target to go green.
2. **Mechanical over prose:** every rule that matters is a script with an exit code; prose explains, gates enforce.
3. **Lean memory:** `docs/` is updated in place within fixed budgets (`ACTIVE_STATE.md` ≤ 40 lines, Tier-1 ≤ 6,000 tokens); finished goals are deleted, not archived.
