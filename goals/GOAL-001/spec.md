# Goal Specification: `GOAL-001` — `Commercial Cleaning Roster Application`

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-001` pins `harness-t1` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-001`
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Risk Tier:** `[STANDARD]`
- **Branch:** `goal/GOAL-001`

## 2. Problem Statement & Non-Goals
- **Problem:** Commercial cleaning operations need a centralized roster application to manage cleaners, client sites, and shift assignments without double-booking cleaners or embedding business logic inside Filament UI classes.
- **Non-Goals:**
  - Payroll processing, invoicing, or external time-clock hardware integrations.
  - Multi-tenant SaaS billing or public customer-facing portals.
  - Embedding scheduling/transition validation rules inside Filament Resources, Pages, or Actions.

## 3. Acceptance Criteria (`AC-1..N`)
- **AC-1:** Admins can manage Cleaners (`name`, `email`, `phone`, `hourly_rate_cents`, `is_active`) and Sites (`name`, `address`, `client_name`, `required_cleaners`, `is_active`) in Filament `/admin`.
- **AC-2:** `RosterSchedulingService` schedules shifts (`site_id`, `cleaner_id`, `starts_at`, `ends_at`, `notes`) and rejects overlapping non-cancelled shifts for the same cleaner (`ShiftConflictException`), invalid time windows (`InvalidShiftWindowException`), and inactive cleaners (`CleanerInactiveException`).
- **AC-3:** `RosterSchedulingService` enforces valid shift state transitions (`scheduled -> in_progress -> completed`, `scheduled|in_progress -> cancelled`) and rejects invalid terminal transitions (`InvalidShiftTransitionException`).
- **AC-4:** Filament `ShiftResource` delegates shift creation, updates, and status transitions to `RosterSchedulingService`, surfacing domain errors cleanly in the UI, and the `/admin` dashboard displays weekly roster KPIs and a weekly roster board.
- **AC-5:** Critical flows (admin login, dashboard KPIs/roster board, creating/managing a shift, and conflict rejection) are verified by Pest Browser tests (`--group=browser`), plus screenshots and an `.mp4` demo video.

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas:**
  - `App\Contracts\RosterSchedulingContract` (`scheduleShift`, `rescheduleShift`, `transitionStatus`, `weeklySummary`)
  - Domain exceptions under `App\Exceptions\Roster\` (`ShiftConflictException`, `InvalidShiftWindowException`, `CleanerInactiveException`, `InvalidShiftTransitionException`)
  - Domain value object `App\Services\Roster\WeeklySummary`
- **Contract Test File(s):** `tests/Unit/RosterSchedulingContractTest.php`
- **Invariants Preserved:** Business rules live in `app/Services/` outside `app/Filament/`; SQLite `:memory:` isolation; Pest Browser coverage for critical flows.

## 5. Track Ownership & Write Scope
| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | `app/Contracts/`, `app/Exceptions/Roster/`, `app/Services/Roster/WeeklySummary.php`, `tests/Unit/RosterSchedulingContractTest.php` | `./vendor/bin/pest tests/Unit/RosterSchedulingContractTest.php` |
| `T2` | `DOMAIN_IMPL` | `app/Services/` | `./vendor/bin/pest tests/Unit/` |
| `T3` | `INTEGRATION_IMPL` | `app/Models/`, `database/`, `app/Providers/` | `./vendor/bin/pest tests/Unit/ tests/Feature/` |
| `T3b` | `UI_IMPL` | `app/Filament/`, `resources/views/` | `./vendor/bin/pest --exclude-group=browser` |
| `T4` | `TEST_PYRAMID` | `tests/Feature/`, `tests/Browser/` | `./vendor/bin/pest` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** Scoped runs via `./scripts/tdd-loop.sh "<cmd>"`.
- **Integration (`T4`):** `./vendor/bin/pest tests/Feature/`
- **End-to-End (`T4`):** `./vendor/bin/pest --group=browser`
- **Manual / Browser Subagent QA (`T5`):** See `[MANUAL]` items in `goals/GOAL-001/progress.md`.
