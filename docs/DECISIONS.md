# Architecture Decision Records (`docs/DECISIONS.md`)

> **Tier-1 Context Document** — `[ROLE: CURATOR]` promotes only durable ADRs (`<= 3` bullets each) from `goals/GOAL-XXX/decisions.md` at `T6`.

## ADR-000: Adopt Antigravity Agentic Engineering Harness
- **Context:** Need deterministic, stack-agnostic agent orchestration with mechanical guardrails and bounded context.
- **Decision:** Enforce `[ROLE: ORCHESTRATOR]` routing (`TEAMWORK` default), `harness-t1` protected-path locking, script-owned `.git/harness-loop-attempts` retries, and Tier-1 doc budgets (`<= 40` lines `ACTIVE_STATE.md`, `<= 6,000` tokens `docs/`).
- **Consequences:** Slight upfront ceremony on multi-layer features in exchange for tamper-resistant TDD and repeatable verification.

## ADR-001: Plain PHP Roster Service Layer Outside Filament
- **Context:** Commercial cleaning scheduling requires overlap checks, active-cleaner enforcement, and shift state transitions across both Filament UI and unit tests.
- **Decision:** Isolate all scheduling and transition rules in `App\Services\Roster\RosterSchedulingService` implementing `App\Contracts\RosterSchedulingContract`, with Filament Resources/Actions delegating to the service.
- **Consequences:** Domain rules are unit-tested in isolation without booting Filament, and UI forms surface typed domain exceptions via notifications.
