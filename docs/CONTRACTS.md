# Public Contracts & Interfaces (`docs/CONTRACTS.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]` after contract-changing goals merge.

## Contract Testing Convention
- Place Rust contract tests at `tests/*_contract.rs` (or `tests/*contract*.rs`) using `laravel::testing::prelude::*` and `#[laravel::test]` against `src/testing.rs` (`refresh_database()` on SQLite).
- Commit behavioral contract tests in Red state and freeze them via `./scripts/lock-t1.sh <GOAL-ID> --verify-red "cargo test --test <name>_contract"` before `T2`–`T4` begins.

## Registered Contracts
- **Starter Baseline (`tests/welcome.rs`, `tests/api.rs`, `src/app.rs`):**
  - `GET /` → `200` Inertia `Welcome`; `GET /api/version` → `200` JSON; `GET /up` → `200` health probe.
- **Authenticated Kanban MVP (`tests/kanban_contract.rs`, `tests/kanban_domain.rs`, `tests/kanban_redteam.rs`):**
  - Guest auth (`RedirectIfAuthenticated`): `GET/POST /register`, `GET/POST /login` (throttled `Limit::per_minute(5)` per lowercase `email|ip`).
  - Protected (`Authenticate`, stealth `404` on cross-user access): `POST /logout`; `GET/POST /boards`, `GET/PATCH/DELETE /boards/{board}`; `POST /boards/{board}/columns`, `PATCH/DELETE /columns/{column}`; `POST /columns/{column}/cards`, `PATCH/DELETE /cards/{card}`, `PATCH /cards/{card}/move` (`column_id` same-board, `0`-based `position`).

## Compatibility Policy
- Breaking changes require a new goal (`T0a`–`T0c`), explicit ADR entry in `docs/DECISIONS.md`, and coordinated `T1` contract updates prior to locking.
