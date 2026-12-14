# System Architecture (`docs/ARCHITECTURE.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Reflects current system topology only.

## High-Level Topology
- **Runtime / Stack (Pinned Exact Versions):**
  - **Backend:** Rust `1.100.0` (`rust-toolchain.toml`, edition `2024`), `laravel-rust =0.3.0` (`database-sqlite`), `tokio =1.54.2`, `serde =1.0.230`, `serde_json =1.0.157`, `thiserror =2.0.21`, `tracing =0.1.44`, `mimalloc =0.1.52`.
  - **Frontend:** Node `22.23.5` (`.nvmrc`), `@inertiajs/react 3.8.0`, `@inertiajs/vite 3.8.0`, `react 19.3.0`, `typescript 5.9.3`, `tailwindcss 4.3.3`, `vite-plus 1.8.0`, `laravel-vite-plugin 3.2.0`.
  - **Database & E2E:** SQLite (`sqlite://storage/app/database.sqlite?mode=rwc` runtime; `testing.sqlite` in `src/testing.rs`; `playwright.sqlite` in `playwright.config.ts`), `@playwright/test 1.66.0` (Chromium).
- **Layer Boundaries:**
  - `T2` Domain / Core Logic: `src/models/`, `src/actions/`, `src/policies/`, `src/events/`, `src/listeners/`, `src/jobs/`.
  - `T3` API / Persistence / Integration Layer: `src/app.rs`, `src/routes/`, `src/http/handlers/`, `src/http/middleware/`, `src/config/`, `database/migrations/`, `database/seeders/`.
  - `T3b` UI / Client Presentation Layer: `resources/js/` (`app.tsx`, `pages/`, `components/`, `layouts/`, `types/`), `resources/css/app.css`, `resources/views/app.html`, `e2e/`.

## Framework Docs & Skills
- **Version-Matched Crate Docs:** Run `node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs` to locate bundled `laravel-rust` Markdown guides before coding.
- **Framework Agent Skills (`.agents/skills/`):** `writing-laravel-rust-apps`, `database-and-models`, `validation-and-input`, `auth-and-authorization`, `queues-and-workflows`, `testing-laravel-rust-apps`, `inertia-frontend`, `upgrading-laravel-rust`.

## Harness Control Plane
- **Orchestrator:** `.agents/skills/orchestrator-control/SKILL.md` routes `/draft-goal` (`T0a`–`T0c`) and `/goal` (`T1`–`T6`).
- **Mechanical Gates:** `scripts/lock-t1.sh`, `scripts/check-protected-paths.sh`, `scripts/check-atomic-commits.sh`, `scripts/tdd-loop.sh`, and `scripts/pre-merge-check.sh`.
- **Verification & Hygiene:** `evals/run-evals.sh --track hygiene` validates offline mechanical gates (`E1`) and Tier-1 context budgets (`E4`).

## Dependency & Data-Flow Rules
- Keep `[lib] name = "app"` in `Cargo.toml` so external tests in `tests/` import `app::*`.
- Outer layers depend inward on frozen `T1` contracts (`tests/*contract*.rs`); domain actions never depend on UI views.
- Cross-track work in `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) requires strictly disjoint `Write` paths behind a pinned `harness-t1` tag.
