# Public Contracts & Interfaces (`docs/CONTRACTS.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]` after contract-changing goals merge.

## Contract Testing Convention
- **Location & Naming:** Locked `T1` contract tests MUST be placed in `tests/` as separate Cargo integration test files with `contract` in the filename (e.g., `tests/<feature>_contract.rs`). **Never** place contract tests inline inside `src/**/*.rs` (`#[cfg(test)]`).
- **Visibility Rule:** Because Cargo compiles each file in `tests/` as a separate crate against `[lib] name = "app"`, export any domain types/handlers required by contract tests via `pub mod` in `src/lib.rs`.
- **Test Harness:** Use `use laravel::testing::prelude::*;` and `#[laravel::test]` (backed by `src/testing.rs` with SQLite `refresh_database()`).
- **Freeze Rule:** Contract tests are committed in Red state and frozen by `./scripts/lock-t1.sh <GOAL-ID>` (`--verify-red "cargo test --test <name>_contract"`) before `T2`–`T4` implementation begins.

## Registered Contracts
- **Baseline Skeleton Routes** (covered by `tests/welcome.rs`, `tests/api.rs`, `e2e/welcome.spec.ts`):
  - `GET /` → Inertia page `Welcome` (`props: { laravelVersion: string }`), HTTP `200`.
  - `GET /up` → Framework health check, HTTP `200`.
  - `GET /api/version` → JSON `{ "laravel": "<version>" }`, HTTP `200`.

## Compatibility Policy
- Breaking changes require a new goal (`T0a`–`T0c`), explicit ADR entry in `docs/DECISIONS.md`, and coordinated `T1` contract updates in `tests/*contract*.rs` prior to locking.
