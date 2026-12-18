---
description: Run a drafted goal (GOAL-XXX) through the shorter [MODE: LITE] pipeline - T1 contract lock, one implementation track, T5 Verifier with screenshots only, short T6.
---

# `/goal-lite` — Lite Execution (`T1`–`T6`)

1. Load `.agents/skills/orchestrator-control/SKILL.md` as **`[ROLE: ORCHESTRATOR]`** and run `./scripts/goal-sync.sh --check` (`exit 7`: fast-forward if behind, push a stranded step, halt if diverged) and `./scripts/goal-status.sh`. Read `docs/ACTIVE_STATE.md`, `goals/GOAL-XXX/spec.md`, and `goals/GOAL-XXX/progress.md` (no goal yet → redirect to `/draft-goal`).
2. **Dependencies:** run `git fetch` + `./scripts/check-goal-deps.sh GOAL-XXX`. On `exit 6` refuse to start, name the unmerged `Depends on` goals, and list the `READY` goals from `./scripts/check-goal-deps.sh`.
3. **Eligibility:** `[STANDARD]` risk, one implementation track, no schema or `docs/INVARIANTS.md` change. If the spec is `[HIGH_RISK_ZERO_TRUST]` or needs more, say so and run `/goal GOAL-XXX` instead. If eligible and the spec says another mode, record `[MODE: LITE]` in `progress.md` (never edit `spec.md` after `T1`).
4. Execute the **Lite Mode** section of `orchestrator-control/SKILL.md` hands-off, halting only on its legal halt conditions:
   - **`T1`:** `.agents/skills/contract-red-lock/SKILL.md` + `./scripts/lock-t1.sh GOAL-XXX --verify-red "<contract_test_cmd>"`.
   - **`T2`–`T4`:** one in-session track via `./scripts/tdd-loop.sh "<scoped_cmd>"` (escalate `exit 3` to `.agents/skills/debugger-escalation/SKILL.md`), 1–2 atomic commits, configured integration/E2E commands.
   - **`T5`:** fresh read-only `verifier-audit` subagent; one screenshot per `[MANUAL]` item, no video or media commit, max 1 remediation cycle.
   - **`T6`:** release the lock, friction-gated `retrospective-learn`, update only changed docs, `git rm -r goals/GOAL-XXX/`, one commit, `./scripts/check-atomic-commits.sh` + `./evals/run-evals.sh --track hygiene` (plus `./scripts/pre-merge-check.sh` if code changed after `T5`).
5. **Push every step:** end `T1`, each implementation commit, the `T5` verdict, and `T6` with `./scripts/goal-sync.sh --push <STEP>`; start each next step with `./scripts/goal-sync.sh --check`.
6. Escalate to `/goal GOAL-XXX` (`TEAMWORK`) mid-run if a schema/invariant change, second disjoint track, or high-risk handling appears.
7. Finish with a short summary: commits, `T5` verdict, and the `Retrospective Learn:` line.
