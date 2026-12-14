# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** Greenfield full-stack web application built on **Laravel Rust** (`0.3.0` beta, Axum/Tokio), **Inertia v3** with **React 19 + TypeScript + Tailwind CSS v4**, and **SQLite**.
- **Primary Value Proposition:** Type-safe, single-binary Rust backend with modern SPA ergonomics via Inertia—zero separate REST/GraphQL glue for web pages—backed by strict automated quality gates.

## In-Scope Capabilities
- Initial Laravel Rust application skeleton serving the Inertia React Welcome page (`/`), health check (`/up`), and version endpoint (`/api/version`).
- SQLite-backed database migrations and isolated per-test database refresh (`src/testing.rs`).
- Ready for domain feature delivery via `/draft-goal` and `/goal`.

## Explicit Non-Goals
- **No Laravel PHP API Inference:** Never port or guess PHP Laravel idioms; always verify APIs against bundled `laravel-rust` Markdown docs and skeleton skills in `.agents/skills/`.
- **No Floating Dependency Versions:** Exact toolchain and package versions are pinned across Cargo, npm, Rust, and Node.
- **No Inline Contract Tests:** Locked `T1` contract tests live exclusively under `tests/*contract*.rs`.

## User Journeys & Quality Bar
- **Critical Flows:** Initial SSR-disabled Inertia page load (`/`), health check (`/up`), API version check (`/api/version`), and future feature workflows added per goal.
- **Release Gate:** All acceptance criteria (`AC-1..N`) verified via `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `npm run types:check`, `npm run check`, `npm run build`, `npx playwright test`, and `T5` Browser Subagent QA.
