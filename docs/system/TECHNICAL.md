# Technical System Overview (`docs/system/TECHNICAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Read at `T1` (`ARCHITECT`); refreshed in place at `T6` (`CURATOR`) when topology changes.

## 1. High-Level System Topology
```mermaid
flowchart TD
    Browser["Browser / Playwright (e2e/)"] --> ViteAssets["Vite Plus Assets (public/build/)"]
    Browser --> Web["Laravel Rust Axum/Tokio Server (src/routes/)"]
    Web --> MW["HandleInertiaRequests & Web Middleware"]
    MW --> Handlers["Resource Handlers (src/http/handlers/)"]
    Handlers --> Domain["Models & Actions (src/models/, src/actions/)"]
    Domain --> SQLite[("SQLite (storage/app/*.sqlite)")]
    Contracts["Locked Contract Tests (tests/*contract*.rs)"] -.-> Web
```

## 2. Critical End-to-End Request Sequence
```mermaid
sequenceDiagram
    participant B as Browser (Inertia React)
    participant S as Laravel Rust (Axum)
    participant H as Handler & Valid<T>
    participant D as SQLite (laravel::db)
    B->>S: HTTP Request (GET / or X-Inertia)
    S->>H: Route + Middleware + Auth/Validation
    H->>D: Typed Model / Query Builder
    D-->>H: Rows / Committed Transaction
    H-->>B: HTML (resources/views/app.html) or Inertia JSON Props
```

## 3. Data & Persistence Overview
- **Primary Store:** SQLite (`database-sqlite` feature on `laravel-rust =0.3.0`), configured in `src/config/database.rs` (`sqlite://storage/app/database.sqlite?mode=rwc`).
- **Migrations & Test Isolation:** Forward-only Rust migrations compiled from `database/migrations/` via `laravel::db::migrations!` (`build.rs` triggers rebuilds); `src/testing.rs` uses `.refresh_database()` with `testing.sqlite` so each `#[laravel::test]` runs in a rolled-back transaction.

## 4. External Integrations & Failure Boundaries
- **Dependencies:** `None (local-first)` — single Rust binary + SQLite file + Vite Plus static bundle (`public/build/`).
- **Security & Observability:** Encrypted cookies/sessions via `APP_KEY` (`AES-256-CBC`), CSRF protection on `web` routes, `/up` health endpoint, stderr structured logging (`tracing`).
