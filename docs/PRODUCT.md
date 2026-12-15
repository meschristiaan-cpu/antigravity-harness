# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** Simple, fast Kanban board web application built with **Laravel Rust** (`laravel-rust`), **Inertia + React + TypeScript + Tailwind**, and **SQLite** for individuals and small teams tracking tasks visually.
- **Primary Value Proposition:** Organize work across boards, ordered columns, and task cards with single-binary Rust performance, typed request/model safety, and instant Inertia UI updates.

## In-Scope Capabilities
- **Shipped (`GOAL-001`):** Session auth (`/register`, throttled `/login`, `/logout`), public `/` landing page + `/api/version` + `/up` health check, per-user Kanban boards (`/boards`, `/boards/{board}`) with auto-seeded `To Do` / `In Progress` / `Done` columns, custom column create/rename/cascade-delete, and task card create/edit/move/reorder/delete with SQLite persistence.
- **Queued (`GOAL-002`):** Column left/right reordering, card priority/due-date metadata & filtering, and pointer drag-and-drop (tracked in `docs/BACKLOG.md`).

## Explicit Non-Goals
- Multi-tenant enterprise org hierarchies, fine-grained RBAC, or billing/subscriptions.
- Sprint velocity charts, Gantt timelines, time tracking, or external Jira/GitHub/Linear sync.
- Native mobile apps or mandatory external Redis/SQS/PostgreSQL daemon dependencies.

## User Journeys & Quality Bar
- **Critical Flows:** Render Kanban board with ordered columns and cards; create/edit task cards via inline or modal forms with validation feedback; move/reorder cards within and across columns with persisted ranks; confirm destructive card/column deletes.
- **Release Gate:** All acceptance criteria (`AC-1..N`) verified across Rust unit tests, `*contract*` tests, `#[laravel::test]` integration tests, and `[MANUAL]` Browser Subagent QA.
