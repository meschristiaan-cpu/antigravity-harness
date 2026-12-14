# Architecture Decision Records (`docs/DECISIONS.md`)

> **Tier-1 Context Document** — `[ROLE: CURATOR]` promotes only durable ADRs (`<= 3` bullets each) from `goals/GOAL-XXX/decisions.md` at `T6`.

## ADR-000: Adopt Antigravity Agentic Engineering Harness
- **Context:** Need deterministic, stack-agnostic agent orchestration with mechanical guardrails and bounded context.
- **Decision:** Enforce `[ROLE: ORCHESTRATOR]` routing (`TEAMWORK` default), `harness-t1` protected-path locking, script-owned `.git/harness-loop-attempts` retries, and Tier-1 doc budgets (`<= 40` lines `ACTIVE_STATE.md`, `<= 6,000` tokens `docs/`).
- **Consequences:** Slight upfront ceremony on multi-layer features in exchange for tamper-resistant TDD and repeatable verification.

## ADR-001: Roster rules live in `RosterService`; Filament is a thin adapter
- **Context:** Business rules must be testable without the panel.
- **Decision:** All rules are in `App\Services\Roster\RosterService` throwing typed exceptions; Filament actions catch them and notify. An architecture test forbids `Filament` use in `App\Services`.
- **Consequences:** Fast Feature-level rule tests; UI tests only check wiring.

## ADR-002: Overtime rule uses ISO week by shift start
- **Context:** Deterministic weekly cap needed.
- **Decision:** Hours sum shifts whose `starts_at` falls in the Mon–Sun week; caps are constants (12h shift, 40h week).
- **Consequences:** Shifts crossing Sunday midnight count fully in the week they start.
