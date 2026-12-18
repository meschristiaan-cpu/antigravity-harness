---
description: Execute T6 [ROLE: CURATOR] goal closeout: update Tier-1 docs in place, promote durable ADRs, prune ACTIVE_STATE.md, remove goals/GOAL-XXX/, and pass pre-merge + hygiene gates.
---

# `/close-goal` — `T6` Curated Anti-Bloat Closeout

1. **Verify `T5` Sign-Off, Lock Integrity & Capture Evidence:**
   - Run `./scripts/goal-sync.sh --check` (must exit `0`: `T5` was committed and pushed).
   - Confirm `goals/GOAL-XXX/progress.md` records `VERDICT: PASS` from `[ROLE: VERIFIER]` and all `[MANUAL]` items are verified.
   - Run `./scripts/check-protected-paths.sh` (must exit `0`) **before** releasing the lock, proving `T1`–`T5` completed with zero protected-path tampering.
   - Read `goals/GOAL-XXX/progress.md` (`Escalation & Debugger Log` + `T4`/`T5` findings) and `goals/GOAL-XXX/decisions.md` before deleting `goals/GOAL-XXX/`.
2. **Release Lock & Run Mandatory Friction-Gated `/learn` Pass (`[ROLE: LEARNER]`):**
   - Reset loop counter (`./scripts/tdd-loop.sh --reset`) and release the goal-scoped lock tag (`git tag -d harness-t1/GOAL-XXX`) **before** applying learning updates or removing `goals/GOAL-XXX/` so local `pre-commit` hooks do not block `T6`.
   - **Always execute** `.agents/skills/retrospective-learn/SKILL.md` automatically (never wait for the user to ask for `/learn`): if no concrete friction signal occurred (Debugger `exit 3`, `T4`/`T5` defect catch, or user correction), emit the clean-run no-op; otherwise auto-update the relevant Tier-1 `docs/` (`ARCHITECTURE.md`, `CONTRACTS.md`, `PRODUCT.md`, `DECISIONS.md`) and/or sync-safe `.agents/skills/project-lessons/SKILL.md` (`<= 80` lines) in an atomic commit, and include any proposed `docs/INVARIANTS.md`/rule/test changes in the closeout summary without stalling.
3. **In-Place Tier-1 & Tier-2 Doc Sync, Goal Removal & Atomic Closeout Commit (`[ROLE: CURATOR]`):**
   - Update `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, and `docs/CONTRACTS.md` **in place** to reflect the shipped state (never append changelog narratives); if `docs/design/UI_UX.md` exists and the goal introduced reusable UI tokens/patterns, update it in place (`<= 100` lines); if `docs/system/*.md` exists and the goal changed core flows, state machines, or technical topology (or `T5` flagged drift), refresh only the affected `docs/system/<file>.md` in place (`<= 150` lines each).
   - **Target Diagram:** if `spec.md` has one, move it (as shipped) into `docs/system/FUNCTIONAL.md` (flows, state machines) or `TECHNICAL.md` (topology, request sequences), replacing the diagram it supersedes. If that file or `docs/system/` does not exist, create it with a one-line purpose header and the diagram. Diagrams are Mermaid only and never go into Tier-1 `docs/*.md` (`E4-11`).
   - Promote only durable architectural decisions (`<= 3` bullets per ADR) from `goals/GOAL-XXX/decisions.md` into `docs/DECISIONS.md`.
   - Prune and update `docs/ACTIVE_STATE.md` to clear the active goal and keep it strictly `<= 40` lines; if `docs/BACKLOG.md` exists, remove the closed `GOAL-XXX` row (goals that `Depends On` it become `READY` once this merges) and append any non-blocking `T5` follow-ups while keeping `docs/BACKLOG.md <= 60` lines.
   - Keep total Tier-1 `docs/` (the 6 core files) strictly `<= 6,000` tokens.
   - Remove the finished goal directory: `git rm -r goals/GOAL-XXX/`.
   - Commit the `T6` curation changes as a single atomic commit (e.g., `docs(GOAL-XXX): curate Tier-1 docs and close goal`).
4. **Final Gates:**
   - Run `./scripts/check-atomic-commits.sh` (must exit `0`).
   - Run `./scripts/check-t5-media.sh` (must exit `0`; skips cleanly on headless repos).
   - Run `./scripts/pre-merge-check.sh` (must exit `0`) **only if** `git diff --name-only <Audited HEAD from T5> HEAD -- . ':!docs' ':!goals'` is non-empty; otherwise the `T5` run already covers this code.
   - Run `./evals/run-evals.sh --track hygiene` (must exit `0`).
   - Run `./scripts/goal-sync.sh --push T6` (must exit `0`; pushes the closeout commit and deletes the released `harness-t1/GOAL-XXX` tag on the remote).
5. Present the concise closeout summary (including an explicit `Retrospective Learn:` line) and Walkthrough artifact ready for PR / merge to `main`.
