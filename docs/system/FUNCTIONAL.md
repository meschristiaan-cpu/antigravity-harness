# Functional System Overview (`docs/system/FUNCTIONAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Delete `docs/system/` for simple repos. Read at `T1` (`ARCHITECT`) for deep context before locking contracts; never loaded into `T2`–`T4` workers; drift flagged read-only at `T5` (`VERIFIER`); refreshed in place at `T6` (`CURATOR`) only when core flows or state machines change.

## 1. Core Domain Actors & Permissions
| Actor / Role | Primary Capabilities | Hard Access Boundaries |
| :--- | :--- | :--- |
| **Authenticated User** | Manage own boards (auto-seeded `To Do`/`In Progress`/`Done`), create/rename/delete columns, and create/edit/move/delete cards | Stealth `404` on any cross-user board/column/card ID or cross-user `column_id`; cross-board move rejected (`422`) |
| **Guest Visitor** | View public `/` landing page, `/register`, and throttled `/login` (`Limit::per_minute(5)`) | Redirected to `/login` (`401` JSON) on all `/boards*`, `/columns*`, `/cards*`, and `/logout` routes |

## 2. Primary Functional Flowchart
```mermaid
flowchart LR
    A["Request (/boards*, /columns*, /cards*)"] --> B["Authenticate Middleware"]
    B -->|Guest| G["Redirect /login (or 401 JSON)"]
    B -->|Signed In| C["find_owned_* (BoardPolicy::manage)"]
    C -->|Missing / Cross-User| D["Stealth 404 Not Found"]
    C -->|Owner| E["Validate Input -> SQLite Tx"]
    E -->|Invalid| F["422 Field Errors"]
    E -->|Valid| H["Redirect + Refresh Inertia Props"]
```

## 3. Board, Column & Card Lifecycle
```mermaid
stateDiagram-v2
    [*] --> SeededBoard : POST /boards (To Do, In Progress, Done)
    SeededBoard --> ActiveBoard : add/rename custom columns & cards
    ActiveBoard --> ActiveBoard : move/reorder cards (0..N-1 tx)
    ActiveBoard --> [*] : cascade delete column or board
```
- **Ordering & Cascade Rules:** Every column on a board and card on a column maintains contiguous `0..N-1` positions (`docs/INVARIANTS.md`); deleting a column or board hard-deletes child records inside `db::transaction` and compacts remaining siblings.

## 4. Key Business Edge Cases & Failure Modes
- Ownership checks (`find_owned_*`) execute **before** input validation so malformed probes on another user's ID always return stealth `404` rather than `422`.
- Moving a card across boards owned by the same user (`422` on `column_id`) or to a negative/out-of-bounds position (`422` on `position`) leaves all persisted ranks untouched.
