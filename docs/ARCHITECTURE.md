# System Architecture (`docs/ARCHITECTURE.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Reflects current system topology only.

## High-Level Topology
- **Runtime / Stack:** Rust `1.100+` (`edition = "2024"`, MSRV `1.99`), `laravel-rust` `0.3` (Axum + Tokio + SQLx `database-sqlite`), SQLite (`storage/app/database.sqlite`), Node.js `22+`, Inertia v3 + React 19 + TypeScript 5.9 + Tailwind CSS v4 + Vite Plus (`vp`).
- **Layer Boundaries:**
  - `T2` Domain / Core Logic: `src/models/{user,board,column,card}.rs` (`#[model]`, `BoardPolicy`, factories) and transactional actions/DTOs in `src/actions/kanban.rs` (`pub mod actions` in `src/lib.rs`).
  - `T3` API / Persistence / Integration Layer: `database/migrations/` (7 forward-only SQLite migrations), `src/routes/{web,api}.rs`, `src/http/handlers/{welcome,sessions,registrations,boards,columns,cards,card_moves}.rs`, and `src/http/middleware/handle_inertia_requests.rs` (safe `AuthUser` shared props + history encryption).
  - `T3b` UI / Client Presentation Layer: `resources/js/pages/{Welcome,Error,Auth/Login,Auth/Register,Boards/Index,Boards/Show}.tsx`, `resources/js/components/{Modal,ConfirmModal,CardEditModal,NewBoardModal,BoardColumn}.tsx`, `resources/js/types/kanban.ts`, `resources/css/app.css`, `resources/views/app.html`.
- **Framework Conventions & Skills:** Keep `[lib] name = "app"` in `Cargo.toml`; declare modules in `src/lib.rs`; run `find_owned_*` (`BoardPolicy::manage` stealth `404`) before `request.validate()`; follow `.agents/skills/{writing-laravel-rust-apps,database-and-models,validation-and-input,auth-and-authorization,inertia-frontend,testing-laravel-rust-apps,queues-and-workflows,upgrading-laravel-rust}/`.

## Harness Control Plane
- **Orchestrator:** `.agents/skills/orchestrator-control/SKILL.md` routes `/draft-goal` (`T0a`–`T0c`) and `/goal` (`T1`–`T6`).
- **Mechanical Gates:** `scripts/lock-t1.sh`, `scripts/check-protected-paths.sh`, `scripts/tdd-loop.sh`, and `scripts/pre-merge-check.sh`.
- **Verification & Hygiene:** `evals/run-evals.sh --track hygiene` validates offline mechanical gates (`E1`) and Tier-1 context budgets (`E4`).

## Dependency & Data-Flow Rules
- Outer layers depend inward on frozen `T1` contracts; core domain never imports UI or transport adapters.
- Cross-track work in `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) requires strictly disjoint `Write` paths behind a pinned `harness-t1` tag.
