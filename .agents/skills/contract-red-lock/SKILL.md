---
name: contract-red-lock
description: T1 [ROLE: ARCHITECT] skill. Defines public interfaces and failing (Red) *contract* tests on branch goal/GOAL-XXX, commits them cleanly, and runs ./scripts/lock-t1.sh GOAL-XXX to pin harness-t1.
---

# `T1` Contract Red Lock (`[ROLE: ARCHITECT]`)

## Objective
Freeze the public boundary and acceptance contract **before** any implementation track (`T2`–`T4`) begins, ensuring workers cannot weaken tests or specs to make code appear green.

## Procedure
1. **Verify Preconditions:**
   - Confirm active branch is `goal/GOAL-XXX` (create from `main` if not yet created).
   - Read `goals/GOAL-XXX/spec.md`, `docs/CONTRACTS.md`, and `docs/INVARIANTS.md`.
   - Confirm `harness-t1` is not already pinned for a different goal.
2. **Define Public Interfaces & Stubs:**
   - Author only the public types, function signatures, API schemas, CLI flags, or module stubs required for contract tests to compile/run and fail meaningfully.
   - Do **not** implement business logic (`T2`–`T3b` own implementation).
3. **Write Failing (`Red`) `*contract*` Tests:**
   - Create/update test file(s) whose filename contains `contract` (e.g., `tests/auth_contract.test.ts`, `tests/test_billing_contract.py`, `tests/contract_api_test.go`).
   - Map every `AC-1..N` in `goals/GOAL-XXX/spec.md` to at least one contract assertion.
   - Run the contract test command and confirm it fails for the **right reason** (missing behavior, not syntax/import/environment errors).
4. **Commit Atomically & Pin `harness-t1`:**
   - Stage and commit **only** the `T1` interfaces, `*contract*` tests, and finalized `goals/GOAL-XXX/spec.md` as a single atomic commit using Conventional Commits (e.g., `test(GOAL-XXX): lock T1 <feature> contract`).
   - Run `./scripts/lock-t1.sh GOAL-XXX`.
   - Verify `./scripts/check-protected-paths.sh` and `./scripts/check-atomic-commits.sh` both exit `0`.
5. **Update Progress & Hand Off:**
   - Record the pinned `harness-t1` commit SHA in `goals/GOAL-XXX/progress.md` and `docs/ACTIVE_STATE.md`.
   - Hand control back to `[ROLE: ORCHESTRATOR]` to dispatch `T2`–`T3b`.
