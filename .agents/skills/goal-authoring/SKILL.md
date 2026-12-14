---
name: goal-authoring
description: Three-stage requirements decomposition for /draft-goal: T0a [ROLE: DECOMPOSER] (non-goal check, multi-epic slicing, AC-1..N, max 3 clarifying questions), T0b [ROLE: EXPLORER] (read-only codebase discovery & mode selection), and T0c [ROLE: PLANNER] (authors goals/GOAL-XXX/{spec.md,progress.md,decisions.md} and pauses for 30s sign-off).
---

# Goal Authoring (`T0a` $\rightarrow$ `T0b` $\rightarrow$ `T0c`)

Execute all three stages in order. Never write application or test code during `T0`.

## Stage `T0a`: `[ROLE: DECOMPOSER]`
1. Read `docs/PRODUCT.md`, `docs/INVARIANTS.md`, and `docs/ACTIVE_STATE.md` (plus `docs/BACKLOG.md` if present, to pick up queued slices/debt and avoid Goal ID collisions).
2. **Non-Goal Check:** Verify the request does not violate explicit Non-Goals in `docs/PRODUCT.md` or invariants in `docs/INVARIANTS.md`. Flag conflicts immediately.
3. **Multi-Epic Slicing:** If the request spans multiple independent user outcomes, slice it into sequential `GOAL-XXX` units and propose tackling the smallest vertical slice first.
4. **Acceptance Criteria (`AC-1..N`):** Convert fuzzy intent into concrete, observable, testable acceptance criteria (`AC-1`, `AC-2`, ...), including failure/edge cases.
5. **Risk Classification:** Mark `[STANDARD]` or `[HIGH_RISK_ZERO_TRUST]` (auth, payments, permissions, cryptography, PII, state transitions).
6. **Mandatory Ambiguity Gate (Do Not Silently Guess):** Before moving to `T0c`, check these 5 dimensions against the user's prompt and existing codebase/docs:
   - **Scope & Non-Goals:** What is explicitly included vs. deferred?
   - **Auth / Roles / Risk:** Who can perform each action, and are there `[HIGH_RISK_ZERO_TRUST]` boundaries?
   - **Data & State Rules:** Persistence model, validation rules, and state transitions / terminal states?
   - **Interface / UX Flow:** Exact API/CLI/UI entrypoints and user-visible outcomes?
   - **Error & Edge Cases:** Expected behavior on invalid input, unauthorized access, or conflicts?
   - **Gate Rule:** If **any** dimension above is unstated in the prompt *and* not already settled by the codebase, **pause before `T0c`** and ask **1–3 concise, high-leverage clarifying questions** (each with a recommended default option; use `ask_question` when available). Do **not** skip questions by silently inventing requirements. You may proceed with 0 questions **only** when all 5 dimensions are explicitly covered by the prompt or existing code.

## Stage `T0b`: `[ROLE: EXPLORER]` (Strictly Read-Only)
1. Inspect existing repository manifests, modules, test suites, `docs/ARCHITECTURE.md`, and `docs/CONTRACTS.md` (plus `docs/design/UI_UX.md` if present and the goal includes `T3b` UI work) without editing files.
2. Map affected files, contract boundaries, and candidate `Write` scopes per track (`T1`, `T2`, `T3`, `T3b`, `T4`).
3. **Select Execution Mode:**
   - `[MODE: SINGLE_AGENT]` only if 1–2 files with zero schema/invariant/contract changes.
   - `[MODE: TEAMWORK]` (**default**) for standard multi-layer features.
   - `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) **only** if $\ge 3$ strictly disjoint `Write` tracks exist behind a lockable `T1` contract.

## Stage `T0c`: `[ROLE: PLANNER]`
1. Allocate the next sequential ID `GOAL-XXX` (e.g., `GOAL-001`) and copy from `goals/GOAL-TEMPLATE/` to create:
   - `goals/GOAL-XXX/spec.md`
   - `goals/GOAL-XXX/progress.md`
   - `goals/GOAL-XXX/decisions.md`
2. Populate `AC-1..N`, explicit `T1` contract test path(s) matching `*contract*`, disjoint track `Write` scopes, scoped test commands, full test pyramid plan (`HARNESS_INTEGRATION_CMD`, `HARNESS_E2E_CMD`), and concrete `[MANUAL]` Browser Subagent QA items in `progress.md`.
3. Update `docs/ACTIVE_STATE.md` (keeping it `<= 40` lines); if `docs/BACKLOG.md` exists and `T0a` sliced deferred follow-up goals, append them to `docs/BACKLOG.md` (keeping it `<= 60` lines).
4. **30-Second Sign-Off Pause:** Present a concise summary (Goal ID, mode, risk tier, `AC-1..N`, locked contract targets, `[MANUAL]` checks, and an explicit **`Assumptions Made`** list covering any defaults inferred without asking) and **stop** until the user approves or runs `/goal GOAL-XXX`.
