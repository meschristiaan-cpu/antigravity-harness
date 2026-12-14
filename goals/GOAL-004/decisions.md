# Goal Decisions: `GOAL-004`

> Working ADR scratchpad during `T0`–`T5`. At `T6`, `[ROLE: CURATOR]` promotes durable decisions (`<= 3` bullets each) to `docs/DECISIONS.md` and deletes this folder via `git rm -r goals/GOAL-004/`.

## Candidate ADRs
### ADR-Draft-1: Separate CleaningObject & Asset Entities Under Site
- **Context:** Integrating objects, assets, contracts, and invoices requires clean site-level inventory before contracts (`GOAL-005`) and invoicing (`GOAL-006`) can reference them.
- **Decision:** Model `CleaningObject` (zones/floors inside a `Site`) and `Asset` (serial-tracked equipment per `Site`) with condition lifecycle and site-ownership checks in `SiteInventoryService`.
- **Consequences:** `Shift` can optionally target a `CleaningObject` with guaranteed site consistency, while keeping `GOAL-004` decoupled from billing.
