---
description: Execute T6 [ROLE: CURATOR] goal closeout: update Tier-1 docs in place, promote durable ADRs, prune ACTIVE_STATE.md, remove goals/GOAL-XXX/, and pass pre-merge + hygiene gates.
---

# `/close-goal` — `T6` Curated Anti-Bloat Closeout

1. **Verify `T5` Sign-Off & Lock Integrity:**
   - Confirm `goals/GOAL-XXX/progress.md` records `VERDICT: PASS` from `[ROLE: VERIFIER]` and all `[MANUAL]` items are verified.
   - Run `./scripts/check-protected-paths.sh` (must exit `0`) **before** releasing the lock, proving `T1`–`T5` completed with zero protected-path tampering.
2. **Optional Learning Harvest & In-Place Tier-1 Doc Sync (`[ROLE: CURATOR]`):**
   - Before deleting `goals/GOAL-XXX/`, if `progress.md` (`Escalation & Debugger Log`) or `T4`/`T5` findings contain durable, recurring lessons, run `.agents/skills/retrospective-learn/SKILL.md` (default no-op if none qualify).
   - Update `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, and `docs/CONTRACTS.md` **in place** to reflect the shipped state (never append changelog narratives).
   - Promote only durable architectural decisions (`<= 3` bullets per ADR) from `goals/GOAL-XXX/decisions.md` into `docs/DECISIONS.md`.
   - Prune and update `docs/ACTIVE_STATE.md` to clear the active goal and keep it strictly `<= 40` lines.
   - Keep total Tier-1 `docs/` strictly `<= 6,000` tokens.
3. **Release Lock, Remove Ephemeral Goal Folder & Commit Atomically:**
   - Reset loop counter (`./scripts/tdd-loop.sh --reset`) and release the goal-scoped lock tag (`git tag -d harness-t1/GOAL-XXX`) **before** removing `goals/GOAL-XXX/` so local `pre-commit` hooks do not block the `T6` closeout commit.
   - Remove the finished goal directory: `git rm -r goals/GOAL-XXX/`.
   - Commit the `T6` curation changes as a single atomic commit (e.g., `docs(GOAL-XXX): curate Tier-1 docs and close goal`).
4. **Final Gates:**
   - Run `./scripts/check-atomic-commits.sh` (must exit `0`).
   - Run `./scripts/pre-merge-check.sh` (must exit `0`).
   - Run `./evals/run-evals.sh --track hygiene` (must exit `0`).
5. Present the concise closeout summary and Walkthrough artifact ready for PR / merge to `main`.
