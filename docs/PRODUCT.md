# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** Greenfield Laravel 13 + Filament 5 web application backed by SQLite, with domain business rules isolated in plain PHP services.
- **Primary Value Proposition:** Clean separation between domain logic (`app/Services/`) and Filament admin/UI (`app/Filament/`), verified end-to-end with Pest and browser tests.

## In-Scope Capabilities
- Filament 5 `/admin` panel (`AdminPanelProvider`) and SQLite persistence baseline.
- Plain PHP service layer (`RosterSchedulingService`, `TravelTimeCalculator`, `SiteInventoryService`) enforcing shift overlap, same-day cross-site paid travel time (`30m` default), immutable completed/cancelled shifts, asset condition lifecycle, and site-scoped cleaning objects outside Filament classes.
- Commercial Cleaning Roster (`CleanerResource`, `SiteResource` with `CleaningObjects` & `Assets` relation managers, `CleaningObjectResource`, `AssetResource`, `ShiftResource`, `RosterStatsOverview`, `WeeklyRosterWidget`).

## Explicit Non-Goals
- Embedding domain/business rules inside Filament Resources, Pages, Actions, or Widgets.
- Skipping browser tests for critical user flows.

## User Journeys & Quality Bar
- **Critical Flows:** Admin authentication (`/admin/login`) and core Filament workflows verified via Pest Browser (`--group=browser`) and `[MANUAL]` Browser Subagent QA.
- **Release Gate:** All acceptance criteria (`AC-1..N`) verified across unit, contract, feature, browser (`--group=browser`), Pint, and `[MANUAL]` checks.
