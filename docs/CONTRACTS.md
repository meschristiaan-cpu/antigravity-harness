# Public Contracts & Interfaces (`docs/CONTRACTS.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]` after contract-changing goals merge.

## Contract Testing Convention
- Every public API, schema, CLI interface, or cross-layer boundary introduced in `T1` must have a companion test file matching `*contract*`.
- Contract tests are committed in Red state and frozen by `./scripts/lock-t1.sh <GOAL-ID>` before implementation (`T2`–`T4`) begins.

## Registered Contracts
- `App\Services\Roster\RosterService` (`createShift`, `assign`, `unassign`, `weeklyHours`, `weekRoster`; limits 12h/shift, 40h/ISO week by `starts_at`) throwing `InvalidShift|ShiftConflict|WeeklyHoursExceeded|InactiveCleaner` exceptions (base `RosterException`). Contract: `tests/Feature/RosterServiceContractTest.php`.
- Convention: service contracts live in `tests/Unit/*ContractTest.php` (Pest, filename contains `contract`); Filament-facing flows in `tests/Browser/*ContractTest.php`.

## Compatibility Policy
- Breaking changes require a new goal (`T0a`–`T0c`), explicit ADR entry in `docs/DECISIONS.md`, and coordinated `T1` contract updates prior to locking.
