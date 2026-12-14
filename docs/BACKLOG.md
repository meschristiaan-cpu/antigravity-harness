# Goal Backlog & Tech Debt (`docs/BACKLOG.md`)

> **Optional Tier-2 Context Document** (`<= 60` lines, enforced by `E4-09`). Loaded **only** by `ORCHESTRATOR`, `T0a`/`T0c`, and `T6`—never by `T1`–`T4` workers.

## Queued Goals & Multi-Epic Slices (KantoorSchoon — Dependency-Ordered)
| Goal ID | Bounded Context & Vertical Slice | Risk Tier | Status |
| :--- | :--- | :--- | :--- |
| `GOAL-001` | `identity`: Multi-entity `Tenant -> Company` (KvK/BTW/IBAN/payment terms), auth, RBAC (`TenantAdmin`/`Planner`/`Cleaner`/`ClientContact`), `404` tenant isolation, soft-archive/deactivation + session revocation, Dutch Inertia shell | `HIGH_RISK_ZERO_TRUST` | Drafted (`T0c`) |
| `GOAL-002` | `directory`: `Client` (strictly belongs to one `Company`), sites (travel defaults), cleaning objects, equipment assets, Client Contact site scoping, soft-archive protection, `404` tenant & client isolation | `HIGH_RISK_ZERO_TRUST` | Queued |
| `GOAL-003` | `contracts`: Service contracts scoped to `Client`/`Site` (frequency, `fixed_per_visit`/`hourly`/`fixed_monthly` EUR cents, NL BTW `21%`/`9%`/`0% verlegd`, validity dates), Admin-only rates, immutable snapshots | `STANDARD` | Queued |
| `GOAL-004` | `scheduling`: Recurring visits from contracts across DST (`Europe/Amsterdam` wall-clock), assignment across tenant companies, sickness cover, travel buffers, no double-booking, NL Arbeidstijdenwet (12h shift / 11h rest), recalc matrix | `STANDARD` | Queued |
| `GOAL-005` | `execution`: Phone-first Cleaner Inertia UI, UTC check-in/out, 15-min billable rounding + Planner override, checklists, private-disk EXIF-stripped photo proof via authorized route, completion snapshots & approval | `STANDARD` | Queued |
| `GOAL-006` | `quality`: Quality inspections & follow-up actions, Client Contact disputes (visit/invoice) with immutable history & single reopen, open visit dispute blocks invoicing | `STANDARD` | Queued |
| `GOAL-007` | `billing`: Draft invoices per `Company` from approved non-disputed visits + fixed monthly fees, recalc matrix, half-up BTW per rate group, gap-free per-`Company` numbering, immutable snapshots, 7-yr fiscal lock, partial/full credit notes | `HIGH_RISK_ZERO_TRUST` | Queued |

## Confirmed Cross-Goal Rules (NL Market & Legal)
- **Hierarchy:** `Tenant` (SaaS account) → `Company` (1+ legal entities with KvK/BTW-id/IBAN/payment terms) → `Client` (`company_id`) → `Site`; internal users (`TenantAdmin`/`Planner`/`Cleaner`) belong to `Tenant` and work across its companies.
- **Market / Locale / TZ:** `nl-NL`, Dutch UI labels, English code/DB, `Europe/Amsterdam` default (per-tenant IANA TZ); DST shifts nonexistent spring-forward minute forward and picks first fall-back occurrence.
- **Money / Tax / Retention:** EUR integer cents, ex-BTW, NL BTW (`21%`/`9%`/`0% verlegd`), half-up per BTW-rate group on invoice subtotal, gap-free per-`Company` numbering, 7-year `fiscale bewaarplicht` lock, soft-archive only.
- **Bounded Context Contracts:** Explicit contracts between `identity`, `directory`, `contracts`, `scheduling`, `execution`, `quality`, and `billing`; no full tactical DDD unless a criterion requires it.

## Non-Blocking Tech Debt & Follow-Ups
| Priority | Item | Origin | Suggested Goal |
| :--- | :--- | :--- | :--- |
| _(None yet)_ | _(Non-blocking `T5` Verifier findings promoted by `T6` Curator appear here)_ | — | — |
