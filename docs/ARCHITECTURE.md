# System Architecture (`docs/ARCHITECTURE.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Reflects current system topology only.

## High-Level Topology
- **Runtime / Stack:** PHP 8.3+, Laravel 13 (`laravel/framework:^13.17`), Filament 5 (`filament/filament:^5.0`), SQLite (`database/database.sqlite`, `:memory:` in tests), Vite 8 + Tailwind CSS v4, Pest 4 (`pest-plugin-laravel`, `pest-plugin-livewire`, `pest-plugin-browser` + Playwright 1.59.1), Laravel Pint.
- **Layer Boundaries:**
  - `T2` Domain / Core Logic: `app/Services/` (plain PHP classes/actions/DTOs owning all business rules, framework-UI-agnostic) and `tests/Unit/`.
  - `T3` Persistence / Integration Layer: `app/Models/`, `database/migrations/`, `routes/`, `app/Providers/` (`AdminPanelProvider`), and `tests/Feature/`.
  - `T3b` UI / Presentation Layer: `app/Filament/` (Resources, Pages, Widgets, Actions), `resources/views/`, and `tests/Browser/` (`--group=browser`).

## Harness Control Plane
- **Orchestrator:** `.agents/skills/orchestrator-control/SKILL.md` routes `/draft-goal` (`T0a`–`T0c`) and `/goal` (`T1`–`T6`).
- **Mechanical Gates:** `scripts/lock-t1.sh`, `scripts/check-protected-paths.sh`, `scripts/tdd-loop.sh`, and `scripts/pre-merge-check.sh`.
- **Verification & Hygiene:** `evals/run-evals.sh --track hygiene` validates offline mechanical gates (`E1`) and Tier-1 context budgets (`E4`).

## Dependency & Data-Flow Rules
- Outer layers depend inward on frozen `T1` contracts; core domain never imports UI or transport adapters.
- Cross-track work in `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) requires strictly disjoint `Write` paths behind a pinned `harness-t1` tag.
