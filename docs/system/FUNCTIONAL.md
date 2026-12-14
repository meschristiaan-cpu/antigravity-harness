# Functional System Overview (`docs/system/FUNCTIONAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Read at `T1` (`ARCHITECT`); refreshed in place at `T6` (`CURATOR`) when core flows change.

## 1. Core Domain Actors & Permissions
| Actor / Role | Primary Capabilities | Hard Access Boundaries |
| :--- | :--- | :--- |
| Guest | View public Inertia pages (`/`), health (`/up`), and public API version (`/api/version`). | No access to authenticated/mutating routes; CSRF + session middleware enforced on `web`. |
| Authenticated User _(future goals)_ | Domain CRUD actions via Inertia web routes and JSON APIs. | Authorized explicitly via `#[policy]` / gates; cross-tenant isolation returns `404`/`403`. |

## 2. Primary Functional Flowchart
```mermaid
flowchart LR
    U["Browser / Client"] --> R["Laravel Rust Router (web / api)"]
    R --> M["Middleware (Session, CSRF, HandleInertiaRequests)"]
    M --> V["Typed Input Valid<T> + Policy Authorization"]
    V -->|Allowed| A["Model / Domain Action (src/actions/)"]
    V -->|Denied| E["401 / 403 / 404 or Redirect w/ Errors"]
    A --> DB[("SQLite Database")]
    A --> Resp["inertia::render / redirect! / Json"]
```

## 3. Core Domain State Machine
- _(Greenfield baseline — hydrate with domain entity state diagrams when `GOAL-001` introduces the first stateful domain model.)_

## 4. Key Business Edge Cases & Failure Modes
- Validation failures on Inertia web routes redirect back with typed form errors; JSON API routes (`Accept: application/json`) return structured `422` JSON responses.
- Forward-only migrations (`database/migrations/`) run inside transactions on SQLite so failed migrations roll back cleanly.
