---
name: retrospective-learn
description: Mandatory, anti-bloat learning distillation skill executed automatically during T6 closeout (and after SINGLE_AGENT fixes when corrections/failures occur) without requiring the user to ask, or manually via /learn. Harvests durable lessons from Debugger escalations, Verifier/Redteam findings, and user corrections—preferring mechanical enforcement (tests, lint, evals) over prose and always reporting its outcome.
---

# Retrospective Learning (`retrospective-learn`)

## Scope Boundary (Runs Automatically at `T6` & Manually via `/learn`)
- **`T6` `/close-goal` (`CURATOR`)** owns *what the system is* (`docs/PRODUCT.md`, `ARCHITECTURE.md`, `CONTRACTS.md`, `DECISIONS.md`, `ACTIVE_STATE.md`).
- **`retrospective-learn` (`[ROLE: LEARNER]`, model: `HARNESS_MODEL_LEARNER`, default `inherit`)** runs **automatically on every `T6` closeout** (and after `[MODE: SINGLE_AGENT]` fixes whenever a user correction or non-obvious failure occurred) without waiting for the user to ask. It owns *how to avoid repeating mistakes*—harvesting durable operational/engineering lessons from:
  - `goals/GOAL-XXX/progress.md` (`Escalation & Debugger Log`) captured **before** `T6` runs `git rm -r goals/GOAL-XXX/`,
  - defects caught by `T4` `[ROLE: REDTEAM]` or `T5` `[ROLE: VERIFIER]`, and
  - explicit user corrections during `SINGLE_AGENT` fixes or ad-hoc troubleshooting.
- **No-op is still the default output:** Execution is mandatory, but writing is strictly gated. If no candidate lesson clears the durability filter below, make **zero edits** and explicitly report `Retrospective Learn: No durable harness updates needed.` in the closeout summary.

## Hard Guardrails
1. **Lock-Safe:** Never modify protected files (`docs/INVARIANTS.md`, `scripts/*`, `goals/*/spec.md`) while any `harness-t1` lock tag (`harness-t1/*` or `harness-t1`) is active (check via `./scripts/goal-status.sh`). During `T6`, run right **after** `check-protected-paths.sh` passes and `git tag -d harness-t1/GOAL-XXX` releases the lock.
2. **Durability Filter (Max 3 Lessons Per Invocation):** Reject one-off typos, transient network/environment glitches, speculative advice, or facts easily read from code. A lesson qualifies **only** if it is:
   - **Non-obvious** (not evident from reading the file),
   - **Recurring** (likely to bite future goals or sessions), and
   - **Actionable** (expressible as a check, invariant, or concrete procedure).
3. **Persistence Hierarchy (Prefer Zero-Token Mechanical Checks Over Prose):**
   1. **Tier A — Mechanical (Auto-applied, Preferred, 0 prompt tokens):** Add a unit/contract/regression test, linter/CI rule, or `evals/scenarios/harness_eval_cases.md` scenario.
   2. **Tier B — On-Demand Context (Auto-applied In Place):** Update an existing specialist skill in `.agents/skills/*/SKILL.md` or update `docs/INVARIANTS.md` / `docs/DECISIONS.md` (`<= 3` bullets) **in place**.
   3. **Tier C — Always-On Rules (Last Resort — Human Approval Required):** Never auto-edit `.antigravity/rules.md` or `AGENTS.md`. During hands-off `T6` closeout, do **not** stall completion—include the exact proposed 1-line rule diff in the final closeout summary for optional user approval. Keep `.antigravity/rules.md <= 10` rules (merge or prune an obsolete rule before adding a new one).
4. **Anti-Bloat Pruning:** Before adding text anywhere in `docs/`, `.antigravity/rules.md`, or `.agents/skills/`, check for stale or overlapping entries to consolidate or delete.

## Procedure
1. **Gather Evidence:** Inspect recent `git diff`, `goals/GOAL-XXX/progress.md` (`Escalation & Debugger Log`), `T4`/`T5` findings, and explicit user corrections from the session.
2. **Filter & Classify:** List candidate lessons, discard anything failing the Durability Filter, and assign each surviving item (max 3) to Tier A, B, or C.
3. **Apply Tier A & Tier B In Place (+ Prune):** Apply qualifying Tier A and Tier B updates concisely without appending chronological diaries. Surface any Tier C proposals in the closeout summary rather than blocking closeout (or pause for approval if invoked interactively via `/learn`).
4. **Verify & Commit Atomically:**
   - If any files were modified, run `./evals/run-evals.sh --track hygiene` (must exit `0`, confirming `ACTIVE_STATE.md <= 40` lines and `docs/ <= 6,000` tokens), commit cleanly per `.agents/skills/atomic-commits/SKILL.md` (e.g., `chore(learn): encode sqlite test lock rule` or `test(evals): add verifier recall case`), and confirm `./scripts/check-atomic-commits.sh` exits `0`.
5. **Always Report Outcome:** Include an explicit `Retrospective Learn:` line in the final output stating either the exact 1–3 updates applied (plus any Tier C proposal) or `No durable harness updates needed.`
