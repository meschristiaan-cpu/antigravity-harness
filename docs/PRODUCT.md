# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** **KantoorSchoon** — multi-tenant, multi-entity (`Tenant -> Company -> Client -> Site`) B2B SaaS for Dutch commercial cleaning and facility management (`nl-NL`, Dutch UI, English code/DB, `Europe/Amsterdam` default timezone), built on **Laravel Rust `0.3.0`** (Axum/Tokio), **Inertia v3 + React 19 + TypeScript + Tailwind v4**, and **SQLite**.
- **Primary Value Proposition:** Type-safe, single-binary Rust backend enforcing domain invariants and zero-trust tenant isolation with modern SPA ergonomics via Inertia and phone-first cleaner workflows.

## In-Scope Capabilities (Shipped)
- **Multi-Tenant Identity & Companies (`GOAL-001`):** Atomic tenant + initial legal-entity `Company` (KvK, BTW-id, IBAN, payment terms) + `TenantAdmin` signup (`/register`), rate-limited session login/logout (`/login`, `/logout`), `TenantAdmin`-only multi-entity `Company` management & soft-archive with last-active-company guard (`/companies`), team provisioning (`Beheerder`, `Planner`, `Schoonmaker`, `Klantcontact`) & soft-deactivation with immediate session revocation and last-admin guard (`/team`), `404` cross-tenant isolation, and Dutch Inertia UI shell including phone-first `390×844` `Schoonmaker` dashboard (`/dashboard`).
- **Queued Verticals (`docs/BACKLOG.md`):** `GOAL-002` Clients/Sites/Objects/Assets → `GOAL-003` Service Contracts → `GOAL-004` Recurring Visits/Travel/Arbeidstijdenwet → `GOAL-005` Phone-First Execution & EXIF-Stripped Proof → `GOAL-006` Inspections & Disputes → `GOAL-007` Per-Company Invoicing & Credit Notes.

## Explicit Non-Goals
- **No Laravel PHP API Inference:** Always verify APIs against bundled `laravel-rust` Markdown docs (`docs-path.mjs`) and `.agents/skills/`.
- **No Floating Dependency Versions:** Exact toolchain and package versions stay pinned across Cargo, npm, Rust, and Node.
- **No Inline Contract Tests & No Hard Deletes of History:** Locked `T1` contract tests live exclusively in `tests/*contract*.rs`; historical entities use soft-archive/soft-deactivation only.
- **No Full Tactical DDD:** Explicit bounded-context contracts without speculative repositories or domain events unless a criterion needs them.

## User Journeys & Quality Bar
- **Critical Flows:** Tenant + Company signup, login/logout, multi-entity company management & archival guards, team provisioning & instant deactivation revocation, phone-first Cleaner dashboard, `/up` health, `/api/version`.
- **Release Gate:** `AC-1..N` verified across `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (unit/contract/red-team), `npm run types:check`, `npm run check`, `npm run build`, `npx playwright test`, and `T5` Browser QA media.
