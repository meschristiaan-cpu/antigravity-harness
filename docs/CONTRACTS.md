# Public Contracts & Interfaces (`docs/CONTRACTS.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]` after contract-changing goals merge.

## Contract Testing Convention
- **Location & Naming:** Locked `T1` contract tests MUST live in `tests/` with `contract` in the filename (`tests/<context>_contract.rs`), NEVER inline (`#[cfg(test)]`) inside `src/**/*.rs`.
- **Visibility & Harness:** Export public domain/action/model types via `src/lib.rs` (`[lib] name = "app"`). Use `laravel::testing::prelude::*` + `#[laravel::test]` against real SQLite (`refresh_database()`).
- **Freeze Rule:** Commit Red contract tests and lock via `./scripts/lock-t1.sh <GOAL-ID> --verify-red "cargo test --test <name>_contract"` before `T2`–`T4`.

## Registered Contracts
- **Baseline Health & Version** (`tests/welcome.rs`, `tests/api.rs`, `e2e/welcome.spec.ts`):
  - `GET /` → Inertia `Welcome`, `GET /up` → `200`, `GET /api/version` → `{ "laravel": "0.3.0" }`.
- **Bounded Context `identity`** (`tests/identity_contract.rs` — 17 tests; `tests/identity_redteam.rs` — 10 probes; `e2e/identity.spec.ts` — 3 E2E specs):
  - **Domain Exports (`src/domain/identity.rs`):** `Role` (`tenant_admin`, `planner`, `cleaner`, `client_contact` + `can_*` / `is_client_scoped`), `ActorScope { user_id, tenant_id, role }`, `IdentityError` (Dutch messages), `validate_kvk`, `validate_btw_id`, `validate_iban`, `validate_iana_timezone`, `validate_payment_term_days`, `ensure_can_deactivate_user`, `ensure_can_archive_company`.
  - **HTTP Routes:** `GET/POST /register` (atomic `Tenant` + `Company` + `TenantAdmin`), `GET/POST /login` (5/min throttle, `429`), `POST /logout`, `GET /dashboard` (`active_companies_count`), `GET/POST /companies`, `GET /companies/{company}`, `POST /companies/{company}/archives` (sole-company error on `company`), `GET/POST /team`, `GET /team/{user}`, `POST /team/{user}/deactivations` (sole-admin error on `user`).
  - **Isolation & Shared Inertia Props:** Cross-tenant ID probes return `404`; non-admin access to `/companies*` and `/team*` returns `403`; deactivated users / archived tenants are immediately revoked (`302 -> /login` web, `401` JSON); `HandleInertiaRequests` shares redacted `auth: { user, tenant, permissions } | null` (never `password` or `remember_token`) with history encryption enabled.

## Compatibility Policy
- Breaking changes require a new goal (`T0a`–`T0c`), explicit ADR entry in `docs/DECISIONS.md`, and coordinated `T1` contract updates in `tests/*contract*.rs` prior to locking.
