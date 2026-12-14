# Goal Specification: `GOAL-002` — `Same-Day Travel Time & Impossible-Roster Blocking`

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-002` pins `harness-t1` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-002`
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Risk Tier:** `[STANDARD]`
- **Branch:** `goal/GOAL-002`

## 2. Problem Statement & Non-Goals
- **Problem:** Cleaners often work at multiple client sites on the same day. The roster must account for paid travel time between different sites, block impossible schedules that leave insufficient travel gap, and never retroactively mutate shifts already completed or cancelled.
- **Non-Goals:**
  - Live GPS tracking, Google Maps API routing, or real-time traffic feeds.
  - Payroll export or invoice generation.
  - Retroactively modifying `Completed` or `Cancelled` shifts.

## 3. Acceptance Criteria (`AC-1..N`)
- **AC-1:** Same-day cross-site travel time (`30` minutes default when `site_id` differs from an adjacent non-cancelled shift on the same calendar day; `0` minutes for same-site back-to-back shifts or first shift of the day) is computed in `App\Services\Roster\TravelTimeCalculator` and persisted as `paid_travel_minutes` on newly scheduled/rescheduled shifts.
- **AC-2:** `RosterSchedulingService` blocks impossible rosters where the gap before a subsequent different-site shift or after a preceding different-site shift on the same day is less than required travel time, throwing `InsufficientTravelTimeException` (without mutating any existing shift).
- **AC-3:** Work already done is immutable: `rescheduleShift()` rejects `Completed` or `Cancelled` shifts with `InvalidShiftTransitionException`, and scheduling/rescheduling/cancelling other shifts on the same day never alters `starts_at`, `ends_at`, `status`, or `paid_travel_minutes` of any `Completed` shift.
- **AC-4:** `WeeklySummary` exposes `totalTravelHours` and `totalPaidHours` (`totalScheduledHours + totalTravelHours`), and Filament `RosterStatsOverview`, `ShiftsTable`, and `WeeklyRosterWidget` display paid travel time and surface `InsufficientTravelTimeException` cleanly on `CreateShift` / `EditShift`.
- **AC-5:** Unit, contract, feature, and Pest Browser E2E tests (`--group=browser`) pass, plus live `[MANUAL]` Browser Subagent QA, screenshots, and `.mp4` demo video.

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas:**
  - `App\Contracts\TravelTimeContract` (`requiredTravelMinutes(int $fromSiteId, int $toSiteId): int`)
  - `App\Exceptions\Roster\InsufficientTravelTimeException`
  - Updated `App\Services\Roster\WeeklySummary` (`totalTravelHours`, `totalPaidHours`)
- **Contract Test File(s):** `tests/Unit/TravelTimeContractTest.php`
- **Invariants Preserved:** Business rules live in `app/Services/` outside `app/Filament/`; completed work is immutable; SQLite `:memory:` isolation.

## 5. Track Ownership & Write Scope
| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | `app/Contracts/`, `app/Exceptions/Roster/`, `app/Services/Roster/WeeklySummary.php`, `tests/Unit/TravelTimeContractTest.php` | `./vendor/bin/pest tests/Unit/TravelTimeContractTest.php` |
| `T2` | `DOMAIN_IMPL` | `app/Services/` | `./vendor/bin/pest tests/Unit/` |
| `T3` | `INTEGRATION_IMPL` | `app/Models/`, `database/`, `app/Providers/` | `./vendor/bin/pest tests/Unit/ tests/Feature/` |
| `T3b` | `UI_IMPL` | `app/Filament/`, `resources/views/` | `./vendor/bin/pest --exclude-group=browser` |
| `T4` | `TEST_PYRAMID` | `tests/Feature/`, `tests/Browser/` | `./vendor/bin/pest` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** Scoped runs via `./scripts/tdd-loop.sh "<cmd>"`.
- **Integration (`T4`):** `./vendor/bin/pest tests/Feature/`
- **End-to-End (`T4`):** `./vendor/bin/pest --group=browser`
- **Manual / Browser Subagent QA (`T5`):** See `[MANUAL]` items in `goals/GOAL-002/progress.md`.
