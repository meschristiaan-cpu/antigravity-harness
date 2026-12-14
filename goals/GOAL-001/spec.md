# Goal Specification: `GOAL-001` — Multi-Tenant Identity, Companies, RBAC & Tenant Isolation

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-001 --verify-red "cargo test --test identity_contract"` pins `harness-t1/GOAL-001` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-001`
- **Bounded Context:** `identity` (exports `Role`, `ActorScope`, and `Company` legal-entity contract to downstream contexts)
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Risk Tier:** `[HIGH_RISK_ZERO_TRUST]` *(triggers `T4` `[ROLE: REDTEAM]` adversarial audit)*
- **Branch:** `goal/GOAL-001` *(branched from `examples/rust/kantoorschoon`)*

## 2. Problem Statement & Non-Goals
- **Problem:** KantoorSchoon is a multi-entity, multi-tenant B2B SaaS (`Tenant -> Company -> Client -> Site`) for Dutch commercial cleaning groups (`nl-NL`, `Europe/Amsterdam` default timezone). `GOAL-001` establishes the zero-trust `Tenant`, `Company` (legal entity with KvK, BTW-id, IBAN, payment terms), and `User` RBAC foundation so cross-tenant probes always return `404`, deactivated users lose access immediately without destroying history, and downstream contexts (`directory`, `contracts`, `scheduling`, `execution`, `quality`, `billing`) build on explicit `identity` contracts.
- **Non-Goals:**
  - `Client` (binding to `company_id`), `Site`, `CleaningObject`, `EquipmentAsset`, and `ClientContact` client/site bindings (deferred to `GOAL-002`).
  - Email verification delivery, password reset emails, and OAuth/social login (session email+password auth only).
  - Multi-tenant membership per user email (single-tenant per user account; `TenantAdmin`, `Planner`, `Cleaner` work across their tenant's companies).
  - Contracts, scheduling, visits, inspections, disputes, and invoicing (`GOAL-003`..`GOAL-007`).
- **Assumptions Made:**
  - None — all market, language (`nl-NL` Dutch UI / English code & DB), timezone (`Europe/Amsterdam` default + per-tenant IANA TZ), money/tax, multi-entity `Tenant -> Company -> Client -> Site` hierarchy, user scoping, `404` isolation, role permissions, onboarding, soft-deactivation/archival, and 7-goal queue decisions were explicitly confirmed across clarification rounds.

## 3. Acceptance Criteria (`AC-1..AC-11`)
- **AC-1 (Atomic Tenant + Initial Company + Admin Signup):** `POST /register` validates tenant fields (`tenant_name`, optional valid IANA `timezone` defaulting to `Europe/Amsterdam`), initial legal-entity `Company` fields (`company_name`, 8-digit `kvk_number`, `btw_id` matching `NL[0-9]{9}B[0-9]{2}`, valid `iban`, `default_payment_term_days` 1–90 defaulting to 14), and admin credentials; atomically creates `Tenant`, initial active `Company`, and initial active `TenantAdmin` `User`, signs the admin in, and redirects to `/dashboard`. Invalid input or duplicate email rolls back atomically with validation errors.
- **AC-2 (Session Auth, Rate Limiting & Logout):** Active users log in via `POST /login` (rate-limited at 5 attempts/minute per email+IP) and log out via `POST /logout`; unauthenticated requests to `/dashboard`, `/companies`, and `/team` redirect to `/login` (or `401` for `Accept: application/json`).
- **AC-3 (Tenant-Scoped Company Management & Soft-Archive):** `TenantAdmin` can list (`GET /companies`), view (`GET /companies/{company}`), create (`POST /companies`), and soft-archive (`POST /companies/{company}/archives`) legal-entity `Company` records strictly inside `actor.tenant_id` (ignoring any forged `tenant_id`). Archiving sets UTC `archived_at` without deleting the DB row; hard deletion is not exposed.
- **AC-4 (Last-Active-Company Guard):** Archiving the sole remaining active `Company` of a tenant is rejected by the Rust domain rule in `src/domain/identity.rs` with a Dutch validation/domain error, leaving `archived_at = NULL`.
- **AC-5 (Tenant-Scoped User Provisioning & Secret Redaction):** `TenantAdmin` creates users (`TenantAdmin`, `Planner`, `Cleaner`, `ClientContact`) via `POST /team` strictly within `actor.tenant_id`; any forged `tenant_id` input is ignored, and `password` / `remember_token` never appear in Inertia props or JSON responses.
- **AC-6 (Role-Based Access Control Matrix in Rust Domain):** Capability predicates (`Role::can_*`) live in `src/domain/identity.rs`. Only `TenantAdmin` can access or mutate `/companies` and `/team`; `Planner`, `Cleaner`, and `ClientContact` receive `403 Forbidden` on both.
- **AC-7 (Cross-Tenant Zero-Trust Isolation — `404 Not Found`):** Any read or mutation targeting another tenant's `Company` or `User` ID (`GET/POST /companies/{id}...`, `GET/POST /team/{id}...`) returns `404 Not Found` (preventing ID enumeration) and leaves the other tenant's database rows completely unchanged.
- **AC-8 (User Soft Deactivation & History Preservation):** `POST /team/{user}/deactivations` sets UTC `deactivated_at` while keeping the `users` row intact in SQLite; hard deletion of users is not exposed.
- **AC-9 (Immediate Session Revocation on Deactivation):** Once a user has `deactivated_at IS NOT NULL`, both new `POST /login` attempts and any already-active session cookie are immediately rejected (session invalidated, redirected to `/login` on web or `401` on JSON).
- **AC-10 (Last-TenantAdmin Lockout Guard):** Deactivating the sole remaining active `TenantAdmin` of a tenant (including self-deactivation) is rejected by the Rust domain rule in `src/domain/identity.rs` with a Dutch error and leaves `deactivated_at = NULL`.
- **AC-11 (Dutch Role-Gated Inertia UI Shell):** `/login`, `/register`, `/dashboard`, `/companies`, and `/team` render in Dutch (`nl-NL`) using Inertia v3 `<Form>` / `<Link>` and Tailwind v4; `/dashboard` reflects tenant name, active companies count, timezone, user role, and role-appropriate navigation (`Bedrijven` & `Teambeheer` for `Beheerder`; phone-first `390×844` layout for `Schoonmaker`) with zero console/page errors.

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas:**
  - `src/domain/identity.rs`: `Role` (`TenantAdmin`, `Planner`, `Cleaner`, `ClientContact`), `ActorScope`, `Role::can_*`, `validate_kvk`, `validate_btw_id`, `validate_iban`, `validate_iana_timezone`, `validate_payment_term_days`, `ensure_can_deactivate_user`, `ensure_can_archive_company`.
  - Schema migrations: `tenants` (`id`, `name`, `timezone`, `archived_at`, timestamps), `companies` (`id`, `tenant_id` FK, `name`, `kvk_number`, `btw_id`, `iban`, `default_payment_term_days`, `archived_at`, timestamps, tenant index), and `users` additions (`tenant_id` FK, `role`, `deactivated_at`, tenant+role index).
  - HTTP routes: `GET/POST /register`, `GET/POST /login`, `POST /logout`, `GET /dashboard`, `GET/POST /companies`, `GET /companies/{company}`, `POST /companies/{company}/archives`, `GET/POST /team`, `GET /team/{user}`, `POST /team/{user}/deactivations`.
- **Contract Test File(s):** `tests/identity_contract.rs` *(external integration test against real SQLite via `refresh_database()`; never inline in `src/`)*.
- **Invariants Preserved:** All 11 invariants in `docs/INVARIANTS.md`, specifically #1 (Contract Immutability), #7 (Docs-First Laravel Rust APIs), #8 (External `tests/*contract*.rs` Only), #9 (Exact Version Pinning), #10 (SQLite & `[lib] name = "app"`), and #11 (Zero-Warning Full-Stack Gates).

## 5. Track Ownership & Write Scope
| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | `database/migrations/*`, `src/lib.rs`, `src/domain/{mod,identity}.rs`, `src/models/{mod,tenant,company,user}.rs`, `tests/identity_contract.rs`, `goals/GOAL-001/spec.md` | `cargo test --test identity_contract` |
| `T2` | `DOMAIN_IMPL` | `src/domain/identity.rs`, `src/models/{mod,tenant,company,user}.rs`, `src/actions/{mod,identity}.rs` | `cargo test --test identity_contract` |
| `T3` | `INTEGRATION_IMPL` | `src/app.rs`, `src/routes/web.rs`, `src/http/middleware/*`, `src/http/handlers/*` | `cargo test --test identity_contract` |
| `T3b` | `UI_IMPL` | `resources/js/**`, `resources/css/app.css`, `resources/views/app.html` | `npm run types:check && npm run check && npm run build` |
| `T4` | `TEST_PYRAMID` + `REDTEAM` | `tests/identity_redteam.rs`, `e2e/identity.spec.ts` | `cargo test && npx playwright test` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** Scoped runs via `./scripts/tdd-loop.sh "cargo test --test identity_contract"` and `./scripts/tdd-loop.sh "npm run types:check && npm run check && npm run build"`.
- **Integration & Red-Team (`T4`):** `cargo test` (real SQLite via `refresh_database()`) + `tests/identity_redteam.rs` adversarial probes (cross-tenant IDOR on companies & users, forged `tenant_id`, role escalation, revoked session replay, secret redaction).
- **End-to-End (`T4`):** `npx playwright test` (`e2e/welcome.spec.ts`, `e2e/identity.spec.ts`).
- **Manual / Browser Subagent QA (`T5`):** See `[MANUAL]` items in `goals/GOAL-001/progress.md`.
