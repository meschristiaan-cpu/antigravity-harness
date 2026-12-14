# Functional System Overview (`docs/system/FUNCTIONAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Read at `T1` (`ARCHITECT`); refreshed in place at `T6` (`CURATOR`) when core flows change.

## 1. Core Domain Actors & Permissions (`identity`)
| Actor / Role (`Role`) | Dutch Label | Primary Capabilities | Hard Access Boundaries |
| :--- | :--- | :--- | :--- |
| Guest | — | Sign up new `Tenant` + initial `Company` + `TenantAdmin` (`/register`), sign in (`/login`), `/up`, `/api/version`. | Throttled `5/min` on `/login`; blocked from `/dashboard`, `/companies*`, `/team*` (`302 -> /login` or `401` JSON). |
| `TenantAdmin` | `Beheerder` | Full tenant control: manage `Company` entities (`/companies*`), manage team users (`/team*`), future contracts/rates & billing. | Strictly scoped to `actor.tenant_id` (`404` on cross-tenant IDs); cannot archive sole active `Company` or deactivate sole active `TenantAdmin`. |
| `Planner` | `Planner` | View `/dashboard`; future rostering, sickness cover, inspections, disputes, visit approval across tenant companies. | `403 Forbidden` on `/companies*` and `/team*`; no rates/invoicing/user admin. |
| `Cleaner` | `Schoonmaker` | Phone-first `/dashboard` (`Mijn bezoeken`, `390×844` mobile layout); future own visits, check-in/out, proof. | `403 Forbidden` on `/companies*` and `/team*`; no rates or other staff data. |
| `ClientContact` | `Klantcontact` | Client portal `/dashboard`; future own client sites, visits, invoices, disputes (`GOAL-002`+). | `403 Forbidden` on `/companies*` and `/team*`; `is_client_scoped() == true`. |

## 2. Primary Functional Flowchart (`identity`)
```mermaid
flowchart LR
    U["Browser / Client"] --> R["Laravel Rust Router (web / api)"]
    R --> M["Session + CSRF + Authenticate + ensure_active_user"]
    M -->|Inactive User / Archived Tenant| X["Invalidate Session (302 /login or 401 JSON)"]
    M -->|Active| P["CompanyPolicy / UserPolicy + ActorScope"]
    P -->|Wrong Role| F["403 Forbidden"]
    P -->|Cross-Tenant ID| N["404 Not Found"]
    P -->|Allowed| A["src/actions/identity.rs + src/domain/identity.rs"]
    A --> DB[("SQLite (tenants, companies, users)")]
    A --> Resp["Inertia Dutch View / Redirect + Flash Status"]
```

## 3. Core Entity Lifecycle State Machines
```mermaid
stateDiagram-v2
    state "Company (Legal Entity)" as C {
        [*] --> CompanyActive : POST /register or POST /companies
        CompanyActive --> CompanyArchived : POST /companies/{id}/archives (when active_companies > 1)
    }
    state "User (Tenant Member)" as U {
        [*] --> UserActive : POST /register or POST /team
        UserActive --> UserDeactivated : POST /team/{id}/deactivations (when active_admins > 1 if admin)
    }
```
- **Terminal & History Rules:** Neither `Company` nor `User` is ever hard-deleted (`docs/INVARIANTS.md` & `ADR-003`). `CompanyArchived` (`archived_at`) and `UserDeactivated` (`deactivated_at`) preserve full historical references while blocking access (`ensure_active_user`) immediately.

## 4. Key Business Edge Cases & Failure Modes
- `POST /register` runs inside a single SQLite transaction: invalid KvK (`8 digits`), BTW-id (`NL#########B##`), IBAN (ISO 7064 mod-97), IANA timezone, payment term (`1..=90`), or case-insensitive duplicate email rolls back atomically with zero orphan rows.
- Archiving the sole active `Company` rejects on field `company` (`"bedrijf"`), and deactivating the sole active `TenantAdmin` (including self-deactivation) rejects on field `user` (`"beheerder"`).
- Re-archiving an archived company or re-deactivating a deactivated user is idempotent and preserves original timestamps and active counts.
