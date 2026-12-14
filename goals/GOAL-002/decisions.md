# Goal Decisions: `GOAL-002`

> Working ADR scratchpad during `T0`–`T5`. At `T6`, `[ROLE: CURATOR]` promotes durable decisions (`<= 3` bullets each) to `docs/DECISIONS.md` and deletes this folder via `git rm -r goals/GOAL-002/`.

## Candidate ADRs
### ADR-Draft-1: Immutable Completed Shifts & Paid Travel Time Calculation
- **Context:** Same-day multi-site rosters require travel buffers and paid travel accounting without retroactively altering completed shifts.
- **Decision:** Compute required travel (`30` min between distinct sites, `0` min same-site) in `TravelTimeCalculator` (`TravelTimeContract`), persist `paid_travel_minutes` on the new/rescheduled shift only, and reject edits to `Completed`/`Cancelled` shifts.
- **Consequences:** Historical payroll/completed work stays immutable while impossible same-day rosters are blocked at scheduling time.
