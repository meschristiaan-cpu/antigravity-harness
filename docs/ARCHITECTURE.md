# System Architecture (`docs/ARCHITECTURE.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Reflects current system topology only.

## High-Level Topology
- **Runtime / Stack:** PHP 8.3, Laravel 13, Filament 5, SQLite, Vite; tests with Pest 4 (+ browser plugin on Playwright 1.59), style with Pint.
- **Layer Boundaries:**
  - `T2` Domain / Core Logic: `app/Services/Roster/` (`RosterService` + typed `RosterException`s; no Filament/HTTP imports); `tests/Feature/*Contract*`.
  - `T3` API / Persistence / Integration Layer: `app/Models/` (Site, Cleaner, Shift), `database/` (migrations, factories, `DemoRosterSeeder`).
  - `T3b` UI / Client Presentation Layer: `app/Filament/` (Sites, Cleaners, Shifts resources; `Roster` week page), `resources/views/filament/`, theme in `resources/css/filament/`; tests in `tests/Feature/Filament`, `tests/Browser`.
- **Demo assets:** `demo/capture.sh` regenerates `demo/screenshots/` and `demo/demo.webm` from a seeded throwaway DB.

## Harness Control Plane
- **Orchestrator:** `.agents/skills/orchestrator-control/SKILL.md` routes `/draft-goal` (`T0a`–`T0c`) and `/goal` (`T1`–`T6`).
- **Mechanical Gates:** `scripts/lock-t1.sh`, `scripts/check-protected-paths.sh`, `scripts/tdd-loop.sh`, and `scripts/pre-merge-check.sh`.
- **Verification & Hygiene:** `evals/run-evals.sh --track hygiene` validates offline mechanical gates (`E1`) and Tier-1 context budgets (`E4`).

## Dependency & Data-Flow Rules
- **Services-first:** Filament classes only call `app/Services/*`; they never hold business rules or validation of domain invariants.
- Outer layers depend inward on frozen `T1` contracts; core domain never imports UI or transport adapters.
- Cross-track work in `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) requires strictly disjoint `Write` paths behind a pinned `harness-t1` tag.
