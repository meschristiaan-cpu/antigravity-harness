---
name: retrospective-learn
description: Strict, anti-bloat learning distillation skill triggered via /learn or prior to T6 closeout. Harvests durable lessons from Debugger escalations, Verifier/Redteam findings, and user corrections—preferring mechanical enforcement (tests, lint, evals) over prose, requiring human approval before editing always-on rules, and verifying Tier-1 hygiene budgets.
---

# Retrospective Learning (`retrospective-learn`)

## Scope Boundary (Complements `/learn` and `T6` `CURATOR`)
- **`T6` `/close-goal` (`CURATOR`)** owns *what the system is* (`docs/PRODUCT.md`, `ARCHITECTURE.md`, `CONTRACTS.md`, `DECISIONS.md`, `ACTIVE_STATE.md`).
- **`retrospective-learn`** owns *how to avoid repeating mistakes*—harvesting durable operational/engineering lessons from:
  - `goals/GOAL-XXX/progress.md` (`Escalation & Debugger Log`) **before** `T6` runs `git rm -r goals/GOAL-XXX/`,
  - defects caught by `T4` `[ROLE: REDTEAM]` or `T5` `[ROLE: VERIFIER]`, and
  - explicit user corrections during `SINGLE_AGENT` fixes or ad-hoc troubleshooting.
- **No-op is the default:** If no candidate lesson clears the durability filter below, make **zero edits** and report `"No durable harness updates needed."`

## Hard Guardrails
1. **Lock-Safe:** Never modify protected files (`docs/INVARIANTS.md`, `scripts/*`, `goals/*/spec.md`) while `harness-t1` is pinned (`git rev-parse --verify --quiet refs/tags/harness-t1`). Defer or run at `T6` after lock release.
2. **Durability Filter (Max 3 Lessons Per Invocation):** Reject one-off typos, transient network/environment glitches, speculative advice, or facts easily read from code. A lesson qualifies **only** if it is:
   - **Non-obvious** (not evident from reading the file),
   - **Recurring** (likely to bite future goals or sessions), and
   - **Actionable** (expressible as a check, invariant, or concrete procedure).
3. **Persistence Hierarchy (Prefer Zero-Token Mechanical Checks Over Prose):**
   1. **Tier A — Mechanical (Preferred, 0 prompt tokens):** Add a unit/contract/regression test, linter/CI rule, or `evals/scenarios/harness_eval_cases.md` scenario.
   2. **Tier B — On-Demand Context:** Update an existing specialist skill in `.agents/skills/*/SKILL.md` or update `docs/INVARIANTS.md` / `docs/DECISIONS.md` (`<= 3` bullets) **in place**.
   3. **Tier C — Always-On Rules (Last Resort — Human Approval Required):** Propose edits to `.antigravity/rules.md` or `AGENTS.md` **only** with explicit user approval. Keep `.antigravity/rules.md <= 10` rules (merge or prune an obsolete rule before adding a new one).
4. **Anti-Bloat Pruning:** Before adding text anywhere in `docs/`, `.antigravity/rules.md`, or `.agents/skills/`, check for stale or overlapping entries to consolidate or delete.

## Procedure
1. **Gather Evidence:** Inspect recent `git diff`, `goals/GOAL-XXX/progress.md` (`Escalation & Debugger Log`), `T4`/`T5` findings, and explicit user corrections from the session.
2. **Filter & Classify:** List candidate lessons, discard anything failing the Durability Filter, and assign each surviving item (max 3) to Tier A, B, or C.
3. **Pause for Approval on Tier C:** If any change touches `.antigravity/rules.md`, `AGENTS.md`, or `docs/INVARIANTS.md`, present the exact proposed 1-line diff and wait for user approval before editing.
4. **Apply In Place & Prune:** Apply approved edits concisely without appending chronological diaries.
5. **Verify & Commit Atomically:**
   - Run `./evals/run-evals.sh --track hygiene` (must exit `0`, confirming `ACTIVE_STATE.md <= 40` lines and `docs/ <= 6,000` tokens).
   - Commit cleanly per `.agents/skills/atomic-commits/SKILL.md` (e.g., `chore(learn): encode sqlite test lock rule` or `test(evals): add verifier recall case`) and confirm `./scripts/check-atomic-commits.sh` exits `0`.
