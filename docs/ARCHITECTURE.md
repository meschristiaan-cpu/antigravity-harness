# System Architecture (`docs/ARCHITECTURE.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Reflects current system topology only.

## High-Level Topology
- **Runtime / Stack (Pinned Exact Versions):**
  - **Backend:** Rust `1.100.0` (`rust-toolchain.toml`, edition `2024`), `laravel-rust =0.3.0` (`database-sqlite`), `tokio =1.54.2`, `serde =1.0.230`, `serde_json =1.0.157`, `thiserror =2.0.21`, `tracing =0.1.44`, `mimalloc =0.1.52`.
  - **Frontend:** Node `22.23.5` (`.nvmrc`), `@inertiajs/react 3.8.0`, `@inertiajs/vite 3.8.0`, `react 19.3.0`, `typescript 5.9.3`, `tailwindcss 4.3.3`, `vite-plus 1.8.0`, `laravel-vite-plugin 3.2.0`.
  - **Database & E2E:** SQLite (`storage/app/database.sqlite`; isolated `testing.sqlite` via `refresh_database()` in `src/testing.rs`; `playwright.sqlite` in `playwright.config.ts`), `@playwright/test 1.66.0` (Chromium).
- **Bounded Contexts & Layer Boundaries:**
  - `T2` Domain / Models / Actions: `src/domain/identity.rs` (`Role`, `ActorScope`, NL KvK/BTW/IBAN/IANA TZ validators, last-admin & last-company guards), `src/models/{tenant,company,user}.rs` (`#[model]`, `CompanyPolicy`, `UserPolicy`, factories), `src/actions/identity.rs` (transactional tenant-scoped actions).
  - `T3` HTTP / Middleware / Persistence: `src/app.rs`, `src/routes/{web,api}.rs`, `src/http/middleware/{active_user,handle_inertia_requests}.rs`, `src/http/handlers/{auth,registrations,dashboard,companies,company_archives,team_users,user_deactivations,welcome}.rs`, `src/config/`, `database/migrations/`.
  - `T3b` Dutch Inertia UI (`nl-NL`): `resources/js/types/auth.ts`, `resources/js/layouts/AppLayout.tsx`, `resources/js/components/{AlertBanner,ConfirmActionButton,RoleBadge,StatusBadge}.tsx`, `resources/js/pages/{Auth/{Login,Register},Dashboard,Companies/{Index,Show},Team/{Index,Show},Error,Welcome}.tsx`, `resources/css/app.css`, `resources/views/app.html`, `e2e/`.

## Framework Docs & Skills
- **Version-Matched Crate Docs:** `node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs`.
- **Framework Agent Skills (`.agents/skills/`):** `writing-laravel-rust-apps`, `database-and-models`, `validation-and-input`, `auth-and-authorization`, `queues-and-workflows`, `testing-laravel-rust-apps`, `inertia-frontend`, `upgrading-laravel-rust`.

## Harness Control Plane & Rules
- **Orchestrator & Gates:** `.agents/skills/orchestrator-control/SKILL.md`, `scripts/{lock-t1,check-protected-paths,check-atomic-commits,check-t5-media,tdd-loop,pre-merge-check}.sh`, `evals/run-evals.sh --track hygiene`.
- **Dependency Rules:** Keep `[lib] name = "app"` in `Cargo.toml`; business rules live in `src/domain/` & `src/actions/` (never only in React or handlers); outer layers depend inward on frozen `tests/*contract*.rs` contracts.
