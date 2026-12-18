---
description: Execute gated [MODE: ORCHESTRATED_PARALLEL] worktree fan-out and fan-in across 3+ strictly disjoint Write tracks after harness-t1 is locked.
---

# `/swarm` — Gated Parallel Worktree Execution

1. **Pre-Flight Gate (`[ROLE: ORCHESTRATOR]`):**
   - Confirm `goals/GOAL-XXX/spec.md` declares `[MODE: ORCHESTRATED_PARALLEL]` with **≥ 3 strictly disjoint `Write` tracks** (e.g., `t2`, `t3`, `t3b`). If fewer than 3 disjoint tracks exist, downgrade to `[MODE: TEAMWORK]`.
   - Verify `harness-t1/GOAL-XXX` is pinned (`git rev-parse --verify harness-t1/GOAL-XXX`) and `./scripts/check-protected-paths.sh` exits `0`. Never fan out before `T1` is locked.
2. **Worktree Fan-Out:**
   - From branch `goal/GOAL-XXX`, create isolated worktrees:
     - `git worktree add -b goal/GOAL-XXX-t2 ../wt-GOAL-XXX-t2 goal/GOAL-XXX`
     - `git worktree add -b goal/GOAL-XXX-t3 ../wt-GOAL-XXX-t3 goal/GOAL-XXX`
     - `git worktree add -b goal/GOAL-XXX-t3b ../wt-GOAL-XXX-t3b goal/GOAL-XXX`
   - Dispatch each parallel worker using `HARNESS_MODEL_WORKER` from `scripts/harness.env` (default `inherit`), strictly constrained to its `Write` scope and required to iterate via `./scripts/tdd-loop.sh "<scoped_test_cmd>"`.
   - Each worker ends its track with one atomic commit and `./scripts/goal-sync.sh --push <t2|t3|t3b>` from its worktree, so finished tracks survive a stopped run.
   - Escalate any `exit 3` circuit breaker to `.agents/skills/debugger-escalation/SKILL.md`.
3. **Fan-In Merge & Cleanup:**
   - Verify each worktree passes `./scripts/check-protected-paths.sh`, `./scripts/check-atomic-commits.sh goal/GOAL-XXX`, and its scoped tests (one clean atomic commit per track).
   - Merge `goal/GOAL-XXX-t2`, `goal/GOAL-XXX-t3`, and `goal/GOAL-XXX-t3b` back into `goal/GOAL-XXX` in order.
   - Run `./scripts/goal-sync.sh --push T3b` on `goal/GOAL-XXX` after the fan-in merge.
   - Remove temporary worktrees (`git worktree remove ../wt-GOAL-XXX-{t2,t3,t3b}`) and delete merged track branches (locally and on the remote).
4. **Continue Pipeline:**
   - Proceed on `goal/GOAL-XXX` to `T4` full-pyramid testing (+ `[ROLE: REDTEAM]` if `[HIGH_RISK_ZERO_TRUST]`), then `/verify` (`T5`), then `/close-goal` (`T6`).
