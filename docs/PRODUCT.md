# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** Greenfield Laravel web app with a Filament admin panel (`/admin`); commercial cleaning roster: admins schedule cleaners onto shifts at client sites.
- **Primary Value Proposition:** Business rules live in tested plain PHP services; Filament is a thin UI over them.

## In-Scope Capabilities
- Manage Sites, Cleaners (active/inactive) and Shifts; create shifts (end after start, <= 12h).
- Assign/unassign cleaners: no overlaps, <= 40h per ISO week, active cleaners only.
- Weekly Roster page with prev/next week; seeded demo (`admin@example.com` / `password`).

## Explicit Non-Goals
- Business logic inside Filament resources/pages/actions/forms.
- Databases other than SQLite; separate SPA frontends.
- Cleaner self-service/mobile, payroll/invoicing, notifications, recurring shifts, multi-tenancy, skills matching.

## User Journeys & Quality Bar
- **Critical Flows:** Admin login -> weekly roster -> assign cleaner on Shifts (rule violation shows a notification); covered by `tests/Browser/RosterFlowTest.php`.
- **Release Gate:** All acceptance criteria (`AC-1..N`) verified across unit, contract, integration, E2E, and `[MANUAL]` checks.
