# Goal Decisions: `GOAL-001`

## Candidate ADRs
### ADR-Draft-1: Rules in `RosterService`, Filament as thin adapter
- **Context:** Business rules must be testable without the panel.
- **Decision:** All roster rules live in `App\Services\Roster\RosterService`, throwing typed `RosterException`s; Filament actions catch and notify.
- **Consequences:** Rules covered by fast Feature contract tests; UI tests only check wiring.

### ADR-Draft-2: ISO week by shift start, hours cap 40, shift cap 12
- **Context:** Need a deterministic overtime rule.
- **Decision:** Weekly hours sum shifts whose `starts_at` is in the cleaner's ISO week; constants on the service.
- **Consequences:** Shifts crossing midnight Sunday count fully toward the week they start.
