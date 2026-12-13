# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** Greenfield Laravel web app with a Filament admin panel (`/admin`); product purpose to be defined by the first `/draft-goal`.
- **Primary Value Proposition:** Business rules live in tested plain PHP services; Filament is a thin UI over them.

## In-Scope Capabilities
- Filament panel at `/admin` (login only; no resources yet).

## Explicit Non-Goals
- Business logic inside Filament resources/pages/actions/forms.
- Databases other than SQLite; separate SPA frontends.

## User Journeys & Quality Bar
- **Critical Flows:** Admin login and every critical flow get a Pest browser test in `tests/Browser`.
- **Release Gate:** All acceptance criteria (`AC-1..N`) verified across unit, contract, integration, E2E, and `[MANUAL]` checks.
