# Goal Decisions: `GOAL-001`

> Working ADR scratchpad during `T0`–`T5`. At `T6`, `[ROLE: CURATOR]` promotes durable decisions (`<= 3` bullets each) to `docs/DECISIONS.md` and deletes this folder via `git rm -r goals/GOAL-001/`.

## Candidate ADRs
### ADR-Draft-1: Plain PHP Roster Service Layer Outside Filament
- **Context:** Commercial cleaning scheduling requires overlap checks, active-cleaner enforcement, and shift state transitions across both Filament UI and unit tests.
- **Decision:** Isolate all scheduling and transition rules in `App\Services\Roster\RosterSchedulingService` implementing `App\Contracts\RosterSchedulingContract`, with Filament Resources/Actions delegating to the service.
- **Consequences:** Domain rules are unit-tested fast in isolation without booting Filament, and UI forms surface typed domain exceptions cleanly.
