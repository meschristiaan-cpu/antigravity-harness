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
