---
name: retrospective-learn
description: Mandatory, friction-gated learning distillation skill executed automatically during T6 closeout (and after SINGLE_AGENT fixes) without requiring the user to ask, or manually via /learn. Requires a concrete friction signal to write (else instant no-op), updates only project-owned docs/ and sync-safe project-lessons/SKILL.md (<= 80 lines), and proposes protected invariant/rule/test changes in the closeout summary.
---

# Retrospective Learning (`retrospective-learn`)

## Scope Boundary (Automatic at `T6` & `SINGLE_AGENT`, or Manual via `/learn`)
- **`T6` `/close-goal` (`CURATOR`)** owns routine state sync (*what the system now ships*).
- **`retrospective-learn` (`[ROLE: LEARNER]`, model: `HARNESS_MODEL_LEARNER`, default `inherit`)** runs **automatically on every `T6` closeout** (and after `[MODE: SINGLE_AGENT]` fixes) without waiting for the user to ask. It harvests durable lessons from real friction and updates the **relevant project documentation** and operational memory so the same mistake never repeats.

## Hard Friction-Signal Gate (Eliminates Busywork & Compliance Bias)
Writing is **forbidden** unless at least one concrete friction signal occurred in the goal/session:
1. Non-empty `Escalation & Debugger Log` (`tdd-loop.sh` `exit 3`),
2. Defect or edge case caught by `T4` `[ROLE: REDTEAM]` or `T5` `[ROLE: VERIFIER]`, or
3. Explicit user correction or non-obvious environment/toolchain failure resolved during the session.

If **none** of those 3 signals occurred, stop immediately with **zero file edits** and report:
`Retrospective Learn: Clean run — no friction signals; no updates needed.`

## Hard Guardrails & Ownership Boundary
1. **Never Mutate Upstream Core Files:** Never edit upstream core skills (`.agents/skills/orchestrator-control`, etc.) or `evals/` in adopting repos—`./scripts/sync-harness.sh` owns those paths and will overwrite local edits.
2. **Lock-Safe:** Never modify protected files while any `harness-t1` lock tag (`harness-t1/*` or `harness-t1`) is active (check via `./scripts/goal-status.sh`). During `T6`, run right **after** `check-protected-paths.sh` passes and `git tag -d harness-t1/GOAL-XXX` releases the lock.
3. **Durability Filter & Enforcement Ladder (Max 3 Lessons Per Run):** Even when a friction signal occurred, discard one-off typos, transient flakes, or facts obvious from code. Keep only lessons that are **non-obvious, recurring, and actionable**, and route each fix to the **highest structural layer** that prevents recurrence (docs/prose strictly **last**):
   1. **Architecture / Types** — make the illegal state unrepresentable in code or schema.
   2. **Lint / Script / CI Gate** — catch it mechanically before merge.
   3. **Regression / Contract Test** — lock the broken behavior with a failing-first test.
   4. **Prose Docs / `project-lessons/SKILL.md` (Last Resort)** — only when structural enforcement is impractical; state what enforces or checks it.
4. **Safe Write Authority (Auto-Apply vs. Propose — Prevents Post-`T5` Drift):**
   - **Auto-Apply In Place (Project-Owned Targets Only):**
     - **Relevant Project Documentation** (depending on the lesson's nature): update `docs/ARCHITECTURE.md` (module/runtime constraint), `docs/CONTRACTS.md` (API/schema quirk), `docs/PRODUCT.md` (product edge case/non-goal), `docs/DECISIONS.md` (`<= 3` bullets per durable ADR), or `docs/design/UI_UX.md` (UI/UX pattern/accessibility lesson, UI repos only, `<= 100` lines) **in place**—strictly keeping Tier-1 `docs/*.md <= 6,000` tokens.
     - **Project-Specific Operational Lessons:** create or update `.agents/skills/project-lessons/SKILL.md` (explicitly preserved by `sync-harness.sh`), strictly **`<= 80` lines** (enforced by `E4-05`; prune or merge stale entries before adding).
   - **Propose Only in Summary (Never Silently Mutate Post-`T5`):**
     - Structural upgrades (architecture/type refactors, new linters/CI gates, regression tests) and changes to `docs/INVARIANTS.md`, `.antigravity/rules.md`, or `AGENTS.md`. Present the exact concise diff/snippet in the closeout summary for human approval (or apply interactively when invoked manually via `/learn`).

## Procedure
1. **Check Friction Gate:** Inspect `goals/GOAL-XXX/progress.md` (`Escalation & Debugger Log`), `T4`/`T5` findings, and session user corrections. If none exist, emit the clean-run no-op line and exit immediately.
2. **Filter & Escalate Up the Enforcement Ladder (Max 3 Lessons):** Discard non-durable noise. For each surviving lesson, prefer proposing a structural fix (types/lint/CI/test) over adding prose; only write prose docs when structural encoding doesn't fit:
   - Architectural / contract / product / ADR / UI-UX insight → update the relevant `docs/*.md` or `docs/design/UI_UX.md` file **in place** (+ prune stale lines).
   - Repo-specific operational/tooling gotcha → update `.agents/skills/project-lessons/SKILL.md` (`<= 80` lines, + prune stale lines).
   - Higher-rung structural fix (types/lint/CI/test) or protected invariant/rule → draft a concise proposal for the closeout summary.
3. **Verify & Commit Atomically:**
   - If any files were updated, run `./evals/run-evals.sh --track hygiene` (must exit `0`, verifying `ACTIVE_STATE.md <= 40` lines, `docs/*.md <= 6,000` tokens, `project-lessons/SKILL.md <= 80` lines, and `docs/design/UI_UX.md <= 100` lines), commit cleanly per `.agents/skills/atomic-commits/SKILL.md` (e.g., `docs(learn): document sqlite lock quirk and architecture note`), and verify `./scripts/check-atomic-commits.sh` exits `0`.
4. **Always Report Outcome:** Include an explicit `Retrospective Learn:` line in the final output stating the exact updates applied (and any proposed invariant/rule/test diffs) or the clean-run no-op message.
