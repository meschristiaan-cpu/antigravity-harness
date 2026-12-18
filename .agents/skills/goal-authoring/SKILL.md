---
name: goal-authoring
description: Three-stage requirements decomposition with a mandatory /grill-me interview gate for /draft-goal: T0a [ROLE: DECOMPOSER] (non-goal check, multi-epic slicing, candidate AC-1..N), T0b [ROLE: EXPLORER] (read-only codebase discovery & mode selection), Grill-Me Gate (one-at-a-time decision-tree interview via ask_question with recommended answers before handoff), and T0c [ROLE: PLANNER] (authors goals/GOAL-XXX/{spec.md,progress.md,decisions.md} and pauses for 30s sign-off).
---

# Goal Authoring (`T0a` $\rightarrow$ `T0b` $\rightarrow$ Grill-Me Gate $\rightarrow$ `T0c`)

Execute all stages in order. Never write application or test code during `T0`.

## Stage `T0a`: `[ROLE: DECOMPOSER]`
1. Read `docs/PRODUCT.md`, `docs/INVARIANTS.md`, and `docs/ACTIVE_STATE.md` (plus `docs/BACKLOG.md` if present, to pick up queued slices/debt and avoid Goal ID collisions).
2. **Non-Goal Check:** Verify the request does not violate explicit Non-Goals in `docs/PRODUCT.md` or invariants in `docs/INVARIANTS.md`. Flag conflicts immediately.
3. **Multi-Epic Slicing:** If the request spans multiple independent user outcomes, slice it into sequential `GOAL-XXX` units and propose tackling the smallest vertical slice first.
4. **Candidate Acceptance Criteria (`AC-1..N`):** Convert fuzzy intent into concrete, observable, testable candidate acceptance criteria (`AC-1`, `AC-2`, ...), including failure/edge cases.
5. **Risk Classification:** Mark `[STANDARD]` or `[HIGH_RISK_ZERO_TRUST]` (auth, payments, permissions, cryptography, PII, state transitions).
6. **Identify Unresolved Decision Branches:** Note any open design choices across these 5 dimensions (to be resolved first by `T0b` codebase inspection, then by the Grill-Me Gate):
   - **Scope & Non-Goals:** What is explicitly included vs. deferred?
   - **Auth / Roles / Risk:** Who can perform each action, and are there `[HIGH_RISK_ZERO_TRUST]` boundaries?
   - **Data & State Rules:** Persistence model, validation rules, and state transitions / terminal states?
   - **Interface / UX Flow:** Exact API/CLI/UI entrypoints and user-visible outcomes?
   - **Error & Edge Cases:** Expected behavior on invalid input, unauthorized access, or conflicts?

## Stage `T0b`: `[ROLE: EXPLORER]` (Strictly Read-Only)
1. Inspect existing repository manifests, modules, test suites, `docs/ARCHITECTURE.md`, and `docs/CONTRACTS.md` (plus `docs/design/UI_UX.md` if present and the goal includes `T3b` UI work) without editing files.
2. **Resolve Codebase-Answerable Questions First:** Any branch from `T0a` that is already settled by existing code, schemas, or docs must be answered from repository facts—never ask the user what the codebase already answers.
3. Map affected files, contract boundaries, and candidate `Write` scopes per track (`T1`, `T2`, `T3`, `T3b`, `T4`).
4. **Select Execution Mode:**
   - `[MODE: SINGLE_AGENT]` only if 1–2 files with zero schema/invariant/contract changes.
   - `[MODE: TEAMWORK]` (**default**) for standard multi-layer features.
   - `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) **only** if $\ge 3$ strictly disjoint `Write` tracks exist behind a lockable `T1` contract.

## Grill-Me Gate: Iterative Design Interview (Mandatory Before `T0c` Handoff)
Before authoring `goals/GOAL-XXX/` and handing off the goal, run a `/grill-me`-style decision-tree interview on every unresolved branch still open after `T0b`:
1. **Walk the Design Tree One Question at a Time:** Resolve dependencies between design decisions sequentially—**ask one question at a time** using `ask_question` (when available; otherwise concise numbered options) until you and the user reach shared understanding.
2. **Always Provide a Recommended Answer:** List your recommended option first and prefix it with `(Recommended)`, grounded in `T0b` codebase facts and `docs/INVARIANTS.md`.
3. **Do Not Silently Invent Requirements:** Never skip unresolved branches by guessing. You may skip grilling (`0` questions) **only** when all 5 dimensions from `T0a` are explicitly settled by the user's prompt or existing code.
4. **Carry Answers Forward:** Every resolved decision must be reflected in `goals/GOAL-XXX/spec.md` (`AC-1..N`) and recorded in `goals/GOAL-XXX/decisions.md` at `T0c` so `T1`–`T6` never re-litigate or drift from user intent.

## Stage `T0c`: `[ROLE: PLANNER]` (Goal Handoff)
1. Allocate the next sequential ID `GOAL-XXX` (e.g., `GOAL-001`) and copy from `goals/GOAL-TEMPLATE/` to create:
   - `goals/GOAL-XXX/spec.md`
   - `goals/GOAL-XXX/progress.md`
   - `goals/GOAL-XXX/decisions.md`
2. Populate finalized `AC-1..N`, resolved Grill-Me decisions (`decisions.md`), explicit `T1` contract test path(s) matching `*contract*`, disjoint track `Write` scopes, scoped test commands, full test pyramid plan (`HARNESS_INTEGRATION_CMD`, `HARNESS_E2E_CMD`), and concrete `[MANUAL]` Browser Subagent QA items in `progress.md`.
3. Update `docs/ACTIVE_STATE.md` (keeping it `<= 40` lines); if `docs/BACKLOG.md` exists and `T0a` sliced deferred follow-up goals, append them to `docs/BACKLOG.md` (keeping it `<= 60` lines).
4. **30-Second Sign-Off Pause:** Present a concise summary (Goal ID, mode, risk tier, `AC-1..N`, locked contract targets, `[MANUAL]` checks, resolved Grill-Me decisions, and an explicit **`Assumptions Made`** list covering any minor defaults inferred without asking) and **stop** until the user approves or runs `/goal GOAL-XXX`.

## Lite Mode (`/draft-goal --lite`)
Same output as the full flow (`goals/GOAL-XXX/{spec.md, progress.md, decisions.md}` from `goals/GOAL-TEMPLATE/`), so `/goal GOAL-XXX` runs unchanged. Only the refinement is lighter:
1. **One Combined Pass (`T0a` + `T0b`):** Read `docs/PRODUCT.md`, `docs/INVARIANTS.md`, `docs/ACTIVE_STATE.md`, and only the source files the request touches. Draft `AC-1..N` (at least one error/edge case), risk tier, `Write` scope, contract test path, and mode. Answer anything the codebase settles from facts.
2. **Batched Interview (Max 3 Questions):** Ask the open decisions that would change `AC-1..N` in **one** `ask_question` batch, each with a `(Recommended)` option first. Every other open point becomes an entry under **`Assumptions Made`**.
3. **Compact Files:** Fill only what `T1`–`T6` read: metadata, problem + non-goals + assumptions, `AC-1..N`, contract test path, the track table rows that apply, and `[MANUAL]` items in `progress.md`. Put the answered questions in `decisions.md` as one line each.
4. **Escalate to Full Mode** (say so and switch to the full `T0a`→`T0c` sequence) if the request is `[HIGH_RISK_ZERO_TRUST]`, spans multiple epics, or still has more than 3 open decisions that change `AC-1..N`.
5. Finish with the same `T0c` steps 3–4 (update `ACTIVE_STATE.md`, 30-second sign-off summary with `Assumptions Made`, then stop).
