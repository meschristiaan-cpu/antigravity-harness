# `[MODE: LITE]`: All Stages

Set in `spec.md` at `T0b`/sign-off, or by `/goal-lite GOAL-XXX`. Keeps the locked Red contract, the tdd-loop circuit breaker, protected paths, the fresh read-only `T5` Verifier and atomic commits; drops the ceremony.

1. **`T1`:** follow `stages/T1.md` unchanged, then set `Next: lite T2`.
2. **One track (`T2`–`T4`):** implement in this session (no worker subagents, no per-track `Write` split) through `./scripts/tdd-loop.sh`, escalating `exit 3` to `.agents/skills/debugger-escalation/SKILL.md`. Add integration/E2E tests only where an `AC` needs them and run the configured `HARNESS_INTEGRATION_CMD`/`HARNESS_E2E_CMD`. Land 1–2 atomic commits (`feat` + `test` if they separate cleanly), each followed by `./scripts/goal-sync.sh --push T2`.
3. **`T5`:** follow `stages/T5.md` with three changes: one screenshot per `[MANUAL]` item, no demo video and no media commit, and at most 1 remediation cycle.
4. **`T6`:** release the lock (`./scripts/lock-t1.sh GOAL-XXX --release`), apply the `retrospective-learn` friction gate (load the skill only on a signal), update `docs/ACTIVE_STATE.md` and only the Tier-1 docs whose content changed, `git rm -r goals/GOAL-XXX/`, and commit once. Run `check-atomic-commits.sh`, `check-system-docs.sh` (skipped while locked, so `T6` is where it bites) and `./evals/run-evals.sh --track hygiene`; run `pre-merge-check.sh` only if code outside `docs/`/`goals/` changed since `Audited HEAD`. Finish with `./scripts/goal-sync.sh --push T6`, then open the PR (`close-goal.md` step 5).
5. **Progress files:** touch `progress.md` and `docs/ACTIVE_STATE.md` only at `T1`, `T5` and `T6` (the `Next:` line still moves at every push).
6. **Escalate to `TEAMWORK`** (say so, then continue with `stages/T2-T4.md`) if the work needs a schema or invariant change, a second disjoint track, or `[HIGH_RISK_ZERO_TRUST]` handling.
