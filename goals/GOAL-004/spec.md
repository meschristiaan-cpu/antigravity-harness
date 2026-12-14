# Goal Specification: `GOAL-004` — `Site Cleaning Objects & Equipment Assets`

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-004` pins `harness-t1` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-004` *(Slice 1 of 3: `GOAL-004` Objects & Assets $\rightarrow$ `GOAL-005` Service Contracts $\rightarrow$ `GOAL-006` Invoices)*
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Risk Tier:** `[STANDARD]`
- **Branch:** `goal/GOAL-004`

## 2. Problem Statement & Non-Goals
- **Problem:** Commercial cleaning sites contain distinct cleanable zones/areas (`CleaningObject`) and tracked equipment (`Asset`), which operations need to manage per `Site` and reference on `Shift` assignments without embedding business rules in Filament UI classes.
- **Non-Goals:**
  - Service Contracts (`GOAL-005`) and Invoice generation/billing (`GOAL-006`).
  - Consumables inventory stock levels, barcode scanning, or external CMMS integrations.
  - Embedding asset/object lifecycle validation rules inside Filament Resources or Actions.

## 3. Acceptance Criteria (`AC-1..N`)
- **AC-1 (Cleaning Objects per Site):** Admins can manage `CleaningObject` records (`site_id`, `name`, `floor_or_zone`, `surface_area_sqm`, `cleaning_frequency`, `is_active`) in `/admin` (`CleaningObjectResource` and `SiteResource` relation manager).
- **AC-2 (Equipment Assets per Site):** Admins can manage `Asset` records (`site_id`, `name`, `serial_number` unique, `category`, `condition_status`: `operational|maintenance_required|retired`, `last_inspected_at`) in `/admin` (`AssetResource` and `SiteResource` relation manager).
- **AC-3 (Domain Service & Shift Guardrails):** `SiteInventoryService` (`SiteInventoryContract`) enforces valid `Asset` condition transitions (cannot assign/schedule a `retired` asset or transition `retired -> operational` directly without explicit reactivation; `InvalidAssetTransitionException`) and links optional `cleaning_object_id` on `Shift` only if the object belongs to the shift's `site_id` (`ObjectSiteMismatchException`).
- **AC-4 (Filament Integration & KPIs):** `ShiftForm` allows selecting an optional `CleaningObject` filtered to the chosen `Site`; `AssetResource` exposes `Flag Maintenance` / `Mark Operational` / `Retire` actions delegating to `SiteInventoryService`.
- **AC-5 (Full Pyramid & Browser QA):** Unit, `*contract*`, Feature, and Pest Browser (`--group=browser`) tests pass, plus `[MANUAL]` Browser Subagent QA.

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas:**
  - `App\Contracts\SiteInventoryContract` (`transitionAssetCondition(int $assetId, AssetCondition $target): Asset`, `assertObjectBelongsToSite(int $cleaningObjectId, int $siteId): void`)
  - `App\Enums\{AssetCondition, CleaningFrequency}`
  - `App\Exceptions\Roster\{InvalidAssetTransitionException, ObjectSiteMismatchException}`
- **Contract Test File(s):** `tests/Unit/SiteInventoryContractTest.php`
- **Invariants Preserved:** Business rules live in `app/Services/` outside `app/Filament/`; SQLite `:memory:` isolation; Pest Browser coverage.

## 5. Track Ownership & Write Scope
| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | `app/Contracts/`, `app/Enums/`, `app/Exceptions/Roster/`, `tests/Unit/SiteInventoryContractTest.php` | `./vendor/bin/pest tests/Unit/SiteInventoryContractTest.php` |
| `T2` | `DOMAIN_IMPL` | `app/Services/` | `./vendor/bin/pest tests/Unit/` |
| `T3` | `INTEGRATION_IMPL` | `app/Models/`, `database/`, `app/Providers/` | `./vendor/bin/pest tests/Unit/ tests/Feature/` |
| `T3b` | `UI_IMPL` | `app/Filament/`, `resources/views/` | `./vendor/bin/pest --exclude-group=browser` |
| `T4` | `TEST_PYRAMID` | `tests/Feature/`, `tests/Browser/` | `./vendor/bin/pest` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** Scoped runs via `./scripts/tdd-loop.sh "<cmd>"`.
- **Integration (`T4`):** `./vendor/bin/pest tests/Feature/`
- **End-to-End (`T4`):** `./vendor/bin/pest --group=browser`
- **Manual / Browser Subagent QA (`T5`):** See `[MANUAL]` items in `goals/GOAL-004/progress.md`.
