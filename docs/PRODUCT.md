# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** Simple, fast Kanban board web application built with **Laravel Rust** (`laravel-rust`), **Inertia + React + TypeScript + Tailwind**, and **SQLite** for individuals and small teams tracking tasks visually.
- **Primary Value Proposition:** Organize work across boards, ordered columns, and task cards with single-binary Rust performance, typed request/model safety, and instant Inertia UI updates.

## In-Scope Capabilities
- **Current Baseline (Configured Skeleton):** Stock starter routes (`/` Inertia `Welcome`, `/api/version`, `/up` health check) and SQLite migrations (`users`, `sessions`, `cache`, `jobs`).
- **Planned Kanban Goals:** Board management, ordered columns (`Todo`, `In Progress`, `Done`, or custom), task card CRUD (title, description, priority/due metadata), and deterministic card/column moving & reordering.

## Explicit Non-Goals
- Multi-tenant enterprise org hierarchies, fine-grained RBAC, or billing/subscriptions.
- Sprint velocity charts, Gantt timelines, time tracking, or external Jira/GitHub/Linear sync.
- Native mobile apps or mandatory external Redis/SQS/PostgreSQL daemon dependencies.

## User Journeys & Quality Bar
- **Critical Flows:** Render Kanban board with ordered columns and cards; create/edit task cards via inline or modal forms with validation feedback; move/reorder cards within and across columns with persisted ranks; confirm destructive card/column deletes.
- **Release Gate:** All acceptance criteria (`AC-1..N`) verified across Rust unit tests, `*contract*` tests, `#[laravel::test]` integration tests, and `[MANUAL]` Browser Subagent QA.
