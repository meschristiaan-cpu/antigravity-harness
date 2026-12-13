---
description: Top-level [ROLE: ORCHESTRATOR] entrypoint for executing a drafted goal (GOAL-XXX) or routing a localized 1-2 file fix.
---

# `/goal` — Top-Level Orchestrator Execution

1. Load and follow `.agents/skills/orchestrator-control/SKILL.md` as **`[ROLE: ORCHESTRATOR]`**. Do **not** write application or test code directly in the orchestrator role.
2. Read `docs/ACTIVE_STATE.md` and `docs/INVARIANTS.md`.
3. Determine target scope:
   - **If invoked with `GOAL-XXX`:** Read `goals/GOAL-XXX/spec.md` and `goals/GOAL-XXX/progress.md`, confirm user sign-off from `T0c`, and inspect the declared execution mode (`TEAMWORK` default, `SINGLE_AGENT`, or `ORCHESTRATED_PARALLEL`).
   - **If invoked for a tiny 1–2 file bugfix with zero schema/invariant/contract changes:** Confirm `[MODE: SINGLE_AGENT]` eligibility, dispatch a focused direct fix, commit atomically per `.agents/skills/atomic-commits/SKILL.md`, and require `./scripts/pre-merge-check.sh` before finishing.
   - **If invoked with a messy/underspecified feature idea:** Redirect immediately to `/draft-goal` (`.agents/workflows/draft-goal.md`) so `T0a`–`T0c` runs first.
4. Execute the active mode's pipeline:
   - **`[MODE: TEAMWORK]` (default):** Ensure branch `goal/GOAL-XXX` $\rightarrow$ `T1` via `.agents/skills/contract-red-lock/SKILL.md` + `./scripts/lock-t1.sh GOAL-XXX` $\rightarrow$ sequential `T2` $\rightarrow$ `T3` $\rightarrow$ `T3b` (each using `./scripts/tdd-loop.sh "<scoped_cmd>"` and landing a clean atomic commit per `.agents/skills/atomic-commits/SKILL.md`; escalate `exit 3` to `.agents/skills/debugger-escalation/SKILL.md`) $\rightarrow$ `T4` full pyramid (`HARNESS_INTEGRATION_CMD` + `HARNESS_E2E_CMD`, plus `.agents/skills/redteam-adversary/SKILL.md` if `[HIGH_RISK_ZERO_TRUST]`) $\rightarrow$ `/verify` (`T5`) $\rightarrow$ `/close-goal` (`T6`).
   - **`[MODE: ORCHESTRATED_PARALLEL]`:** Run `T1` + `./scripts/lock-t1.sh GOAL-XXX` first, then invoke `/swarm` (`.agents/workflows/swarm.md`).
5. Keep `docs/ACTIVE_STATE.md` (`<= 40` lines) and `goals/GOAL-XXX/progress.md` synchronized at every stage boundary.
