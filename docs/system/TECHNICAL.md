# Technical System Overview (`docs/system/TECHNICAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Read at `T1` (`ARCHITECT`); refreshed in place at `T6` (`CURATOR`) when topology changes.

## 1. High-Level System Topology
```mermaid
flowchart TD
    Browser["Browser / Playwright (e2e/)"] --> ViteAssets["Vite Plus Assets (public/build/)"]
    Browser --> Web["Laravel Rust Axum/Tokio (src/routes/web.rs, api.rs)"]
    Web --> MW["HandleInertiaRequests + Authenticate + ensure_active_user"]
    MW --> Handlers["Resource Handlers (src/http/handlers/*.rs)"]
    Handlers --> Actions["Transactional Actions (src/actions/identity.rs)"]
    Actions --> Domain["Pure Rust Domain Rules (src/domain/identity.rs)"]
    Actions --> Models["Models & Policies (src/models/{tenant,company,user}.rs)"]
    Models --> SQLite[("SQLite (tenants, companies, users, sessions)")]
    Contracts["Locked Contract & Red-Team Suites (tests/*)"] -.-> Web
```

## 2. Critical End-to-End Request Sequence (Auth + Tenant Isolation)
```mermaid
sequenceDiagram
    participant B as Browser (Inertia React nl-NL)
    participant M as Middleware (Authenticate + ensure_active_user)
    participant H as Handler (companies / team_users)
    participant A as Action & Domain (src/actions + src/domain)
    participant D as SQLite (laravel::db)
    B->>M: HTTP Request + Encrypted Session Cookie
    M->>D: Load User & Tenant (verify is_active())
    alt Deactivated User or Archived Tenant
        M-->>B: Logout + Invalidate Session (302 /login or 401 JSON)
    else Active Actor
        M->>H: Authenticated(User) + ActorScope
        H->>A: Policy Check (403) + Tenant-Scoped Query (tenant_id.eq)
        A->>D: Atomic Transaction / Query
        D-->>A: Row or NotFound (404 cross-tenant)
        A-->>H: Redacted Model / ActionError
        H-->>B: Inertia Page / Redirect + Flash (History Encrypted)
    end
```

## 3. Data & Persistence Overview
- **Primary Store:** SQLite (`database-sqlite` on `laravel-rust =0.3.0`), configured in `src/config/database.rs` (`sqlite://storage/app/database.sqlite?mode=rwc`).
- **Schema (`database/migrations/`):**
  - `tenants`: `id`, `name`, `timezone` (default `Europe/Amsterdam`), `archived_at`, timestamps.
  - `companies`: `id`, `tenant_id` (FK restrict), `name`, `kvk_number`, `btw_id`, `iban`, `default_payment_term_days` (default `14`), `archived_at`, timestamps, index `[tenant_id, archived_at]`.
  - `users`: `id`, `tenant_id` (FK restrict), `name`, `email` (unique, case-insensitive check in actions), `role` (`tenant_admin`|`planner`|`cleaner`|`client_contact`), `password` (`#[serde(skip)]`), `remember_token` (`#[serde(skip)]`), `deactivated_at`, timestamps, index `[tenant_id, role]`.
- **Verification Pyramid:** `tests/identity_contract.rs` (17 locked tests), `tests/identity_redteam.rs` (10 zero-trust probes), `tests/{welcome,api}.rs` (2 baseline), `e2e/{welcome,identity}.spec.ts` (5 Playwright specs).

## 4. External Integrations & Failure Boundaries
- **Dependencies:** `None (local-first)` — single Rust binary + SQLite + Vite Plus bundle (`public/build/`).
- **Security & Observability:** Encrypted cookies/sessions (`APP_KEY`), Inertia history encryption (`config.encrypt_history(true)`), CSRF protection on `web`, login throttling (`5/min` per `email|ip`), `/up` health check, stderr `tracing`.
