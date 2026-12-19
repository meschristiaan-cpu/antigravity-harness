---
description: Execute T6 [ROLE: CURATOR] goal closeout: update Tier-1 docs in place, promote durable ADRs, prune ACTIVE_STATE.md, remove goals/GOAL-XXX/, and pass pre-merge + hygiene gates.
---

# `/close-goal`: `T6` Closeout

1. **Check `T5` and capture evidence:**
   - `./scripts/goal-sync.sh --check` (proves `T5` was pushed).
   - `progress.md` records `VERDICT: PASS` and every `[MANUAL]` item is verified.
   - `./scripts/check-protected-paths.sh` exits `0` **before** the lock is released.
   - Read `progress.md` (debugger log, `T4`/`T5` findings) and `decisions.md` before deleting the goal folder.
2. **Release the lock and run `/learn` (`[ROLE: LEARNER]`):**
   - `./scripts/tdd-loop.sh --reset` and `git tag -d harness-t1/GOAL-XXX` first, so local hooks do not block `T6`.
   - Always run `.agents/skills/retrospective-learn/SKILL.md` without waiting for the user. No friction signal: emit the clean-run no-op. Otherwise it updates Tier-1 docs and/or `.agents/skills/project-lessons/SKILL.md` (80 lines max) atomically, and lists proposed `docs/INVARIANTS.md`/rule/test changes in the summary.
3. **Curate (`[ROLE: CURATOR]`), one atomic commit:**
   - Update `docs/PRODUCT.md`, `ARCHITECTURE.md` and `CONTRACTS.md` in place to the shipped state (no changelog narrative). Update `docs/design/UI_UX.md` (100 lines max) only for new reusable UI tokens or patterns. Bring `docs/system/<file>.md` (150 lines max each) to the shipped flows, state machines and topology, including any `T5` flagged. If the goal changed code but both files are still accurate, add a `System-Docs: unchanged (<reason>)` trailer to this commit (`check-system-docs.sh` exits `8` otherwise).
   - **Target Diagram:** if `spec.md` has one, move it (as shipped) into `docs/system/FUNCTIONAL.md` (flows, state machines) or `TECHNICAL.md` (topology, request sequences), replacing the diagram it supersedes. Diagrams are Mermaid only and never go into Tier-1 `docs/*.md` (`E4-11`).
   - Promote only durable decisions (3 bullets max per ADR) from `decisions.md` to `docs/DECISIONS.md`.
   - Prune `docs/ACTIVE_STATE.md` (40 lines max). In `docs/BACKLOG.md` (60 lines max) remove the closed goal's row (goals that `Depends On` it become `READY` once this merges) and add non-blocking `T5` follow-ups.
   - Keep the 6 Tier-1 docs at 6,000 tokens or less.
   - `git rm -r goals/GOAL-XXX/` and commit, e.g. `docs(GOAL-XXX): curate Tier-1 docs and close goal`.
4. **Final gates:** `./scripts/check-atomic-commits.sh`, `./scripts/check-system-docs.sh`, `./scripts/check-t5-media.sh`, `./evals/run-evals.sh --track hygiene`, and `./scripts/pre-merge-check.sh` only if `git diff --name-only <Audited HEAD> HEAD -- . ':!docs' ':!goals'` is non-empty. Then `./scripts/goal-sync.sh --push T6` (also deletes the remote lock tag).
5. Present the closeout summary with an explicit `Retrospective Learn:` line, ready for the PR to `main`.
