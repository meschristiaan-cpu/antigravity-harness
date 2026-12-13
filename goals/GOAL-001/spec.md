# Goal Specification: `GOAL-001` — Commercial Cleaning Roster

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-001` pins `harness-t1/GOAL-001` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-001`
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Risk Tier:** `[STANDARD]`
- **Branch:** `goal/GOAL-001`

## 2. Problem Statement & Non-Goals
- **Problem:** A commercial cleaning company schedules cleaners onto shifts at client sites by hand. They need an admin app to manage sites, cleaners and shifts, assign cleaners safely (no double-booking, no excessive hours), and see the week's roster at a glance.
- **Non-Goals:** cleaner self-service/mobile login, payroll or invoicing, notifications, recurring-shift templates, multi-tenant/multi-company, skills/certification matching, drag-and-drop UI.

## 3. Acceptance Criteria (`AC-1..N`)
- **AC-1:** An admin can create a shift for a site with `starts_at < ends_at` and duration `<= 12h`; new shifts are open (no cleaner).
- **AC-2:** Creating a shift with `ends_at <= starts_at` or duration `> 12h` is rejected with `InvalidShiftException`; nothing is persisted.
- **AC-3:** An active cleaner with no conflicts can be assigned to an open shift (and re-assigned to another cleaner).
- **AC-4:** Assigning a cleaner to a shift that overlaps another of their shifts is rejected with `ShiftConflictException`; back-to-back shifts (`end == start`) are allowed.
- **AC-5:** Assignment that would take a cleaner above 40 hours in the ISO week (Mon–Sun, by shift `starts_at`) is rejected with `WeeklyHoursExceededException`; exactly 40h is allowed.
- **AC-6:** Assigning an inactive cleaner is rejected with `InactiveCleanerException`.
- **AC-7:** `unassign` returns a shift to open; `weeklyHours` and `weekRoster` report the ISO week's hours / shifts (with site and cleaner) ordered by `starts_at`.
- **AC-8:** (UI) An admin logs in at `/admin`, manages Sites, Cleaners and Shifts, sees a weekly Roster page, and assigns/unassigns a cleaner from the Shifts table; rule violations surface as a notification and change nothing. All rules are enforced by the service, not Filament classes.

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas:**
  - Tables: `sites(name,address,notes)`, `cleaners(name,email unique,phone,active bool)`, `shifts(site_id,cleaner_id nullable,starts_at,ends_at)`.
  - Models `Site`, `Cleaner`, `Shift` (+ factories); `Shift::isOpen(): bool`.
  - `App\Services\Roster\RosterService`: `createShift(Site, CarbonInterface $start, CarbonInterface $end): Shift`, `assign(Shift, Cleaner): Shift`, `unassign(Shift): Shift`, `weeklyHours(Cleaner, CarbonInterface $date): float`, `weekRoster(CarbonInterface $date): Collection`; constants `MAX_SHIFT_HOURS=12`, `MAX_WEEKLY_HOURS=40`.
  - Exceptions `App\Services\Roster\Exceptions\{RosterException (base), InvalidShiftException, ShiftConflictException, WeeklyHoursExceededException, InactiveCleanerException}`.
- **Contract Test File(s):** `tests/Feature/RosterServiceContractTest.php`
- **Invariants Preserved:** services-first (no domain logic in Filament, no `Filament\*` imports in `app/Services`); SQLite only.

## 5. Track Ownership & Write Scope
| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | migrations, `app/Models`, `database/factories`, service + exception stubs, `*contract*` test | `./vendor/bin/pest tests/Feature/RosterServiceContractTest.php` |
| `T2` | `DOMAIN_IMPL` | `app/Services/Roster/RosterService.php` | `./vendor/bin/pest tests/Feature/RosterServiceContractTest.php tests/Unit` |
| `T3` | `INTEGRATION_IMPL` | `database/seeders`, `app/Models` (scopes only) | `./vendor/bin/pest --testsuite=Feature` |
| `T3b` | `UI_IMPL` | `app/Filament`, `resources/views/filament`, `app/Providers/Filament` | `./vendor/bin/pest tests/Feature/Filament` |
| `T4` | `TEST_PYRAMID` | `tests/Feature/Filament`, `tests/Browser` | `./vendor/bin/pest` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** scoped runs via `./scripts/tdd-loop.sh "<cmd>"`.
- **Integration (`T4`):** Feature suite incl. Filament Livewire tests (`HARNESS_TEST_CMD`).
- **End-to-End (`T4`):** `HARNESS_E2E_CMD` — browser test: login, view roster, assign cleaner.
- **Manual / Browser Subagent QA (`T5`):** see `progress.md`.
- **Deliverable:** application screenshots + demo video generated from the seeded app (`demo/`).
