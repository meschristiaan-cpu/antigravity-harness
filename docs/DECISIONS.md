# Architecture Decision Records (`docs/DECISIONS.md`)

> **Tier-1 Context Document** — `[ROLE: CURATOR]` promotes only durable ADRs (`<= 3` bullets each) from `goals/GOAL-XXX/decisions.md` at `T6`.

## ADR-000: Adopt Antigravity Agentic Engineering Harness
- **Context:** Need deterministic, stack-agnostic agent orchestration with mechanical guardrails and bounded context.
- **Decision:** Enforce `[ROLE: ORCHESTRATOR]` routing (`TEAMWORK` default), `harness-t1` protected-path locking, script-owned `.git/harness-loop-attempts` retries, and Tier-1 doc budgets (`<= 40` lines `ACTIVE_STATE.md`, `<= 6,000` tokens `docs/`).
- **Consequences:** Slight upfront ceremony on multi-layer features in exchange for tamper-resistant TDD and repeatable verification.

## ADR-001: Pin Laravel Rust + Inertia React/TS + SQLite & External Contract Tests
- **Context:** Greenfield full-stack test app requires strict Rust/frontend/Playwright gates, reproducible builds on a beta framework, and tamper-proof contract locks.
- **Decision:** Adopt `laravel-rust =0.3.0` (`database-sqlite`), Inertia v3 + React `19.3.0` + TypeScript `5.9.3` + Vite Plus `1.8.0`, Playwright `1.66.0`, exact pinned versions (`rust-toolchain.toml`, `Cargo.toml`, `package.json`, `.nvmrc`), bundled skeleton skills in `.agents/skills/`, and external `tests/*contract*.rs` contract tests.
- **Consequences:** All gates run hermetically with zero external DB server; agents must consult version-matched crate docs before coding and never inline locked contract tests in `src/`.

## ADR-002: Multi-Entity Hierarchy (`Tenant -> Company -> Client -> Site`) & `404` Isolation
- **Context:** Dutch cleaning groups operate multiple legal entities (`BV`s), each with its own KvK, BTW-id, IBAN, clients, and statutory invoice sequence, under one SaaS tenant.
- **Decision:** Model `Tenant` (SaaS account + IANA timezone) separately from `Company` (legal entity with KvK/BTW-id/IBAN/payment terms). Internal roles (`TenantAdmin`, `Planner`, `Cleaner`) belong to `Tenant` and work across its companies; cross-tenant `Company` or `User` ID lookups always return `404 Not Found`.
- **Consequences:** Downstream `Client` records bind strictly to `company_id` (`GOAL-002`) and invoice/credit-note numbering (`GOAL-007`) stays gap-free per `Company` and fiscal year.

## ADR-003: Soft-Archive / Soft-Deactivation with Immediate Session Revocation & Lockout Guards
- **Context:** Completed visits, proof, and issued invoices must survive offboarding/archival (`7-year fiscale bewaarplicht`), yet revoked staff must lose access immediately without tenant lockout.
- **Decision:** Represent offboarding via `archived_at` (`Tenant`/`Company`) and `deactivated_at` (`User`) with zero hard deletes, enforce active user + tenant in `ensure_active_user` middleware on every request (invalidating sessions immediately), and block archiving the last active `Company` or deactivating the last active `TenantAdmin` in `src/domain/identity.rs`.
- **Consequences:** Preserves full audit and referential history while guaranteeing instant session revocation and lockout protection.
