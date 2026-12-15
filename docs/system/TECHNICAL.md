# Technical System Overview (`docs/system/TECHNICAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Delete `docs/system/` for simple repos. Read at `T1` (`ARCHITECT`) for deep context before locking contracts; never loaded into `T2`–`T4` workers; drift flagged read-only at `T5` (`VERIFIER`); refreshed in place at `T6` (`CURATOR`) only when system topology or critical request flows change.

## 1. High-Level System Topology
```mermaid
flowchart TD
    Client["Inertia React 19 UI (T3b)"] --> API["Axum Routes & Handlers (T3)"]
    API --> Domain["Models, Policies & Domain (T2)"]
    API --> DB[("SQLite via SQLx (storage/app/database.sqlite)")]
    Domain --> Contracts["Frozen Public Contracts (T1)"]
```

## 2. Critical End-to-End Request Sequence
```mermaid
sequenceDiagram
    participant C as Inertia React UI
    participant A as Authenticate + Handler
    participant D as actions::kanban + Policy
    participant S as SQLite (SQLx Tx)
    C->>A: Authenticated Mutation
    A->>D: find_owned_* (BoardPolicy::manage)
    D-->>C: Stealth 404 (if missing / non-owner)
    A->>A: request.validate() (422 if invalid)
    A->>D: Domain Action
    D->>S: Atomic db::transaction (write + 0..N-1 compact)
    S-->>D: Committed State
    D-->>A: Redirect
    A-->>C: Updated Inertia Props (encrypt_history)
```

## 3. Data & Persistence Overview
- **Primary Store:** SQLite (`database-sqlite` feature on `laravel-rust = "0.3"`), configured in `src/config/database.rs` (`storage/app/database.sqlite?mode=rwc`); forward-only Rust migrations in `database/migrations/*.rs` compiled via `build.rs` and `src/app.rs`.
- **Testing Isolation:** `src/testing.rs` sets `DB_CONNECTION=sqlite` (`storage/app/testing.sqlite?mode=rwc`) with `refresh_database()`, verified by `tests/kanban_{contract,domain,redteam}.rs`, `tests/api.rs`, and `tests/welcome.rs`.
- **Shipped Entities:** `User` (`users`), `Board` (`boards`, `user_id` FK), `Column` (`columns`, `board_id` FK, `position`), `Card` (`cards`, `column_id` FK, `position`), plus framework `sessions`, `cache`, and `jobs` tables.

## 4. External Integrations & Failure Boundaries
- **Dependencies:** None (`local-first` SQLite single binary + Vite-bundled static assets in `public/build/`). Redis and SQS features are disabled.
- **Security & Observability:** Cookie-based sessions & CSRF protection via Laravel middleware (`src/http/middleware/`), `encrypt_history(true)` + `clear_history()` on logout, `AuthUser` secret redaction, `Limit::per_minute(5)` login throttling, `tracing` logs to `stderr`, and `GET /up`.
