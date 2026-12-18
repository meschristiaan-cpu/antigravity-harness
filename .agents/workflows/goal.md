---
description: Top-level [ROLE: ORCHESTRATOR] entrypoint for executing a drafted goal (GOAL-XXX) or routing a localized 1-2 file fix.
---

# `/goal` — Top-Level Orchestrator Execution

1. Load and follow `.agents/skills/orchestrator-control/SKILL.md` as **`[ROLE: ORCHESTRATOR]`**. Do **not** write application or test code directly in the orchestrator role.
2. Run `./scripts/goal-status.sh` to inspect live Git ground truth (branch, lock SHA, commits since lock, loop attempts, protected-path status), then read `docs/ACTIVE_STATE.md` and `docs/INVARIANTS.md`.
3. Determine target scope:
   - **If invoked with `GOAL-XXX`:** Read `goals/GOAL-XXX/spec.md` and `goals/GOAL-XXX/progress.md`, confirm user sign-off from `T0c`, and run `git fetch` + `./scripts/check-goal-deps.sh GOAL-XXX`: on `exit 6` **refuse to start**, name the unmerged `Depends on` goals, and list the `READY` goals from `./scripts/check-goal-deps.sh` instead. Then inspect the declared execution mode (`TEAMWORK` default, `SINGLE_AGENT`, or `ORCHESTRATED_PARALLEL`).
   - **If invoked for a tiny 1–2 file bugfix with zero schema/invariant/contract changes:** Confirm `[MODE: SINGLE_AGENT]` eligibility, dispatch a focused direct fix, commit atomically per `.agents/skills/atomic-commits/SKILL.md`, run `./scripts/pre-merge-check.sh`, and apply the `retrospective-learn` friction gate: load `.agents/skills/retrospective-learn/SKILL.md` only if a friction signal occurred (debugger `exit 3`, caught defect, user correction); otherwise report `Retrospective Learn: Clean run — no friction signals; no updates needed.`
   - **If invoked with a messy/underspecified feature idea:** Redirect immediately to `/draft-goal` (`.agents/workflows/draft-goal.md`) so `T0a`–`T0c` runs first.
4. Execute the active mode's pipeline **hands-off end-to-end** (once `T0c` is signed off, do not pause between stages to ask the user to type `/verify`, `/close-goal`, or `/learn`; halt only on the 3 legal halt conditions in `orchestrator-control/SKILL.md`):
   - **`[MODE: TEAMWORK]` (default):** Ensure branch `goal/GOAL-XXX` → `T1` via `.agents/skills/contract-red-lock/SKILL.md` + `./scripts/lock-t1.sh GOAL-XXX --verify-red "<contract_test_cmd>"` → sequential `T2` → `T3` → `T3b` (each using `./scripts/tdd-loop.sh "<scoped_cmd>"` and landing a clean atomic commit per `.agents/skills/atomic-commits/SKILL.md`; escalate `exit 3` to `.agents/skills/debugger-escalation/SKILL.md`) → `T4` full pyramid (`HARNESS_INTEGRATION_CMD` + `HARNESS_E2E_CMD`, plus `.agents/skills/redteam-adversary/SKILL.md` if `[HIGH_RISK_ZERO_TRUST]`) → fresh `T5` subagent (`verifier-audit` + Browser Subagent QA; max 2 remediation cycles) → `T6` (`retrospective-learn` + `close-goal`).
   - **`[MODE: LITE]`** (spec declares it; `/goal-lite GOAL-XXX` runs it directly): follow **Lite Mode** in `orchestrator-control/SKILL.md` (`T1` lock → one implementation track → `T5` Verifier with screenshots only → short `T6`).
   - **`[MODE: ORCHESTRATED_PARALLEL]`:** Run `T1` + `./scripts/lock-t1.sh GOAL-XXX --verify-red "<contract_test_cmd>"` first, then execute `/swarm` (`.agents/workflows/swarm.md`) and continue hands-off through `T4` → `T5` → `T6` (`retrospective-learn` + `close-goal`).
5. Keep `docs/ACTIVE_STATE.md` (`<= 40` lines) and `goals/GOAL-XXX/progress.md` synchronized at every stage boundary.
