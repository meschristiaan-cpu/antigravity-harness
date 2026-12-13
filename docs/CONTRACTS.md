# Public Contracts & Interfaces (`docs/CONTRACTS.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]` after contract-changing goals merge.

## Contract Testing Convention
- Every public service interface, schema, route/API, or cross-layer boundary introduced in `T1` must have a companion Pest test file matching `*contract*` (e.g., `tests/Unit/*ContractTest.php`, `tests/Feature/*ContractTest.php`).
- Contract tests are committed in Red state and frozen by `./scripts/lock-t1.sh <GOAL-ID>` before implementation (`T2`–`T4`) begins.

## Registered Contracts
- _(None yet. Record active `app/Services/` interfaces, schemas, and their `*ContractTest.php` paths here.)_

## Compatibility Policy
- Breaking changes require a new goal (`T0a`–`T0c`), explicit ADR entry in `docs/DECISIONS.md`, and coordinated `T1` contract updates prior to locking.
