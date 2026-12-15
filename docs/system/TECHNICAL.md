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
    participant A as Axum Route / Handler
    participant D as Domain Model / Policy
    participant S as SQLite (SQLx Tx)
    C->>A: Inertia Form / JSON Mutation
    A->>D: Validate Valid<T> + Authorize Policy
    D->>S: Atomic DB Transaction
    S-->>D: Committed State
    D-->>A: Redirect or JSON DTO
    A-->>C: Updated Inertia Props / 422 Errors
```

## 3. Data & Persistence Overview
- **Primary Store:** SQLite (`database-sqlite` feature on `laravel-rust = "0.3"`), configured in `src/config/database.rs` (`storage/app/database.sqlite?mode=rwc`); forward-only Rust migrations in `database/migrations/*.rs` compiled via `build.rs` and `src/app.rs`.
- **Testing Isolation:** `src/testing.rs` sets `DB_CONNECTION=sqlite` (`storage/app/testing.sqlite?mode=rwc`) with `refresh_database()`, giving each `#[laravel::test]` an isolated rolled-back slot.
- **Starter Entities:** `User` (`src/models/user.rs`, `0001_01_01_000000_create_users_table.rs`) plus framework `sessions`, `cache`, and `jobs` tables; Kanban tables (`boards`, `columns`, `cards`) will be added in upcoming goals.

## 4. External Integrations & Failure Boundaries
- **Dependencies:** None (`local-first` SQLite single binary + Vite-bundled static assets in `public/build/`). Redis and SQS features are disabled.
- **Security & Observability:** Cookie-based sessions & CSRF protection via Laravel middleware (`src/http/middleware/`), structured `tracing` logs to `stderr`, health probe at `GET /up`.
