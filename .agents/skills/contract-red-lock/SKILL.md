---
name: contract-red-lock
description: T1 [ROLE: ARCHITECT] skill. Defines public interfaces and failing (Red) *contract* tests on branch goal/GOAL-XXX, commits them cleanly, and runs ./scripts/lock-t1.sh GOAL-XXX to pin harness-t1.
---

# `T1` Contract Red Lock (`[ROLE: ARCHITECT]`)

## Objective
Freeze the public boundary and acceptance contract **before** any implementation track (`T2`–`T4`) begins, ensuring workers cannot weaken tests or specs to make code appear green.

## Procedure
1. **Verify Preconditions & Load Context:**
   - Confirm active branch is `goal/GOAL-XXX` (create from `main` if not yet created).
   - Read `goals/GOAL-XXX/spec.md`, `docs/CONTRACTS.md`, and `docs/INVARIANTS.md` (plus relevant `docs/system/*.md` flowcharts/state machines if present, for deep architectural context before freezing contracts).
   - Confirm `harness-t1/GOAL-XXX` is not already pinned (re-locking requires the Audited Contract Amendment Protocol with human sign-off and `--force`).
2. **Define Public Interfaces & Stubs:**
   - Author only the public types, function signatures, API schemas, CLI flags, or module stubs required for contract tests to compile/run and fail meaningfully.
   - Do **not** implement business logic (`T2`–`T3b` own implementation).
3. **Write Failing (`Red`) `*contract*` Tests:**
   - Create/update test file(s) whose filename contains `contract` (e.g., `tests/auth_contract.test.ts`, `tests/test_billing_contract.py`, `tests/contract_api_test.go`).
   - **Behavioral Contract Depth (No Hollow Shells):** Map every `AC-1..N` in `goals/GOAL-XXX/spec.md` to at least one **behavioral** contract assertion—including at least one unhappy-path / invariant-rejection case per behavioral AC (e.g., conflict, invalid transition, permission denial, ownership mismatch). Interface `instanceof`, enum case listings, and DTO constructor checks alone are **not** sufficient `T1` contracts, and contract tests must not rely on unbooted-framework/null-facade short-circuits to fake failure.
   - If `spec.md` has a **Target Diagram**, every state, transition, and rejection it draws must map to a contract assertion (the diagram is part of the contract, not decoration).
   - Run the contract test command and confirm it fails for the **right reason** (missing behavior, not syntax/import/environment errors).
4. **Commit Atomically & Pin `harness-t1/GOAL-XXX`:**
   - Stage and commit **only** the `T1` interfaces, `*contract*` tests, and finalized `goals/GOAL-XXX/spec.md` as a single atomic commit using Conventional Commits (e.g., `test(GOAL-XXX): lock T1 <feature> contract`).
   - Run `./scripts/lock-t1.sh GOAL-XXX --verify-red "<contract_test_cmd>"` (mechanically confirms the contract test fails Red before pinning goal-scoped tag `harness-t1/GOAL-XXX`, safe across concurrent branches).
   - Verify `./scripts/check-protected-paths.sh` and `./scripts/check-atomic-commits.sh` both exit `0`.
5. **Update Progress & Hand Off:**
   - Record the pinned `harness-t1/GOAL-XXX` commit SHA in `goals/GOAL-XXX/progress.md` and `docs/ACTIVE_STATE.md`.
   - Hand control back to `[ROLE: ORCHESTRATOR]` to dispatch `T2`–`T3b`.

## Amending a Locked Contract
Only amend `spec.md` or `*contract*` tests after `lock-t1.sh` when human sign-off is explicitly granted: log the rationale in `goals/GOAL-XXX/decisions.md`, commit cleanly as `refactor(GOAL-XXX): amend T1 <feature> contract`, and re-pin via `./scripts/lock-t1.sh GOAL-XXX --force`.
