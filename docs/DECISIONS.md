# Architecture Decision Records (`docs/DECISIONS.md`)

> **Tier-1 Context Document** — `[ROLE: CURATOR]` promotes only durable ADRs (`<= 3` bullets each) from `goals/GOAL-XXX/decisions.md` at `T6`.

## ADR-000: Adopt Antigravity Agentic Engineering Harness
- **Context:** Need deterministic, stack-agnostic agent orchestration with mechanical guardrails and bounded context.
- **Decision:** Enforce `[ROLE: ORCHESTRATOR]` routing (`TEAMWORK` default), `harness-t1` protected-path locking, script-owned `.git/harness-loop-attempts` retries, and Tier-1 doc budgets (`<= 40` lines `ACTIVE_STATE.md`, `<= 6,000` tokens `docs/`).
- **Consequences:** Slight upfront ceremony on multi-layer features in exchange for tamper-resistant TDD and repeatable verification.

## ADR-001: Adopt Laravel Rust with SQLite and Inertia React
- **Context:** Need a cohesive, single-binary Rust web stack with built-in typed ORM, migrations, React/Inertia UI, and fast zero-daemon local/CI tests for the Kanban app.
- **Decision:** Scaffold `laravel/rust` (`0.3`) with `database-sqlite` (`storage/app/database.sqlite`), Inertia v3 + React 19 + TypeScript + Tailwind v4, and bundled framework skills in `.agents/skills/`.
- **Consequences:** `cargo test` and CI execute full HTTP + SQLite integration tests in parallel without Postgres/Redis daemons; schema migrations remain strictly forward-only.

## ADR-002: Session Auth, Per-User Ownership & Stealth `404` Isolation
- **Context:** Kanban boards and cards must stay private per user while keeping `/` public (`tests/welcome.rs`) and preventing ID enumeration.
- **Decision:** Wire Laravel Rust session auth (`/register`, `/login` throttled at `Limit::per_minute(5)`, `/logout`), mount `/boards*`, `/columns*`, `/cards*` behind `Authenticate`, and run `find_owned_*` (`BoardPolicy::manage` → `404`) before `request.validate()`.
- **Consequences:** Unauthorized cross-user requests never leak schema validation or resource existence, and `AuthUser` excludes `password` and `remember_token` from Inertia props.

## ADR-003: Auto-Seeded Columns, Cascade Deletion & Contiguous `0..N-1` Ranks
- **Context:** Users expect ready-to-use columns on new boards and clean, gap-free ordering across card/column mutations and deletions.
- **Decision:** Atomically seed `To Do` (`0`), `In Progress` (`1`), `Done` (`2`) inside `create_board_with_defaults`, gate non-empty column/board deletes behind `ConfirmModal`, and execute cascade deletes + moves inside `db::transaction` with `0..N-1` compaction.
- **Consequences:** Eliminates orphaned cards and rank collisions without soft-archive complexity.
