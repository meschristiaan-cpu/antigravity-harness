---
name: goal-authoring
description: Three-stage requirements decomposition with a mandatory /grill-me interview gate for /draft-goal: T0a [ROLE: DECOMPOSER] (non-goal check, multi-epic slicing, candidate AC-1..N), T0b [ROLE: EXPLORER] (read-only codebase discovery & mode selection), Grill-Me Gate (one-at-a-time decision-tree interview via ask_question with recommended answers before handoff), and T0c [ROLE: PLANNER] (authors goals/GOAL-XXX/{spec.md,progress.md,decisions.md} and pauses for 30s sign-off).
---

# Goal Authoring (`T0a` → `T0b` → Grill-Me Gate → `T0c`)

Execute all stages in order. Never write application or test code during `T0`.

## Stage `T0a`: `[ROLE: DECOMPOSER]`
1. Read `docs/PRODUCT.md`, `docs/INVARIANTS.md`, and `docs/ACTIVE_STATE.md` (plus `docs/BACKLOG.md` if present, to pick up queued slices/debt and avoid Goal ID collisions).
2. **Non-Goal Check:** Verify the request does not violate explicit Non-Goals in `docs/PRODUCT.md` or invariants in `docs/INVARIANTS.md`. Flag conflicts immediately.
3. **Multi-Epic Slicing (Independent First):** If the request spans multiple user outcomes, slice it into `GOAL-XXX` units that can each merge on their own, in any order or side by side, and propose the smallest vertical slice first. Add a `Depends on` link only when a slice truly cannot start before another merges (it builds on that slice's schema, contract, or code); first try to remove the link by re-slicing or moving shared groundwork into the earlier goal. Never chain goals just to suggest an order.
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
   - `[MODE: LITE]` for `[STANDARD]`-risk goals that fit one implementation track with no schema or invariant change (suggest it; the user can override at sign-off).
   - `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) **only** if ≥ 3 strictly disjoint `Write` tracks exist behind a lockable `T1` contract.

## Grill-Me Gate: Iterative Design Interview (Mandatory Before `T0c` Handoff)
Before authoring `goals/GOAL-XXX/` and handing off the goal, run the `/grill-me` decision-tree interview on every unresolved branch still open after `T0b` (Antigravity: the native `/grill-me` skill; Claude Code: `.claude/skills/grill-me/SKILL.md`, which batches independent questions):
1. **Walk the Design Tree One Question at a Time:** Resolve dependencies between design decisions sequentially—**ask one question at a time** using `ask_question` (when available; otherwise concise numbered options) until you and the user reach shared understanding.
2. **Always Provide a Recommended Answer:** List your recommended option first and prefix it with `(Recommended)`, grounded in `T0b` codebase facts and `docs/INVARIANTS.md`.
3. **Do Not Silently Invent Requirements:** Never skip unresolved branches by guessing. You may skip grilling (`0` questions) **only** when all 5 dimensions from `T0a` are explicitly settled by the user's prompt or existing code.
4. **Carry Answers Forward:** Every resolved decision must be reflected in `goals/GOAL-XXX/spec.md` (`AC-1..N`) and recorded in `goals/GOAL-XXX/decisions.md` at `T0c` so `T1`–`T6` never re-litigate or drift from user intent.

## Stage `T0c`: `[ROLE: PLANNER]` (Goal Handoff)
1. Allocate the next sequential ID `GOAL-XXX` (e.g., `GOAL-001`) and copy from `goals/GOAL-TEMPLATE/` to create:
   - `goals/GOAL-XXX/spec.md`
   - `goals/GOAL-XXX/progress.md`
   - `goals/GOAL-XXX/decisions.md`
2. Populate the `Depends on` field (`None` unless `T0a` found an unavoidable dependency), finalized `AC-1..N`, resolved Grill-Me decisions (`decisions.md`), explicit `T1` contract test path(s) matching `*contract*`, an optional Mermaid **Target Diagram** in `spec.md` §4 when the goal adds or changes a state machine, request flow, or topology, disjoint track `Write` scopes, scoped test commands, full test pyramid plan (`HARNESS_INTEGRATION_CMD`, `HARNESS_E2E_CMD`), and concrete `[MANUAL]` Browser Subagent QA items in `progress.md`.
3. Update `docs/ACTIVE_STATE.md` (keeping it `<= 40` lines); if `docs/BACKLOG.md` exists and `T0a` sliced deferred follow-up goals, append them to `docs/BACKLOG.md` with their `Depends On` IDs (`None` when independent; keeping it `<= 60` lines).
4. **Commit & Push `T0`:** Create or check out branch `goal/GOAL-XXX`, commit the goal folder and doc updates atomically (`docs(GOAL-XXX): draft goal spec`), and run `./scripts/goal-sync.sh --push T0` (`exit 7` → fix and retry; never force-push), so the drafted goal survives if the session ends before sign-off.
5. **30-Second Sign-Off Pause:** Present a concise summary (Goal ID, mode, risk tier, `Depends on` (or "independent"), `AC-1..N`, locked contract targets, `[MANUAL]` checks, resolved Grill-Me decisions, and an explicit **`Assumptions Made`** list covering any minor defaults inferred without asking) and **stop** until the user approves or runs `/goal GOAL-XXX`.
