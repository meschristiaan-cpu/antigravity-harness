# Functional System Overview (`docs/system/FUNCTIONAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Delete `docs/system/` for simple repos. Read at `T1` (`ARCHITECT`) for deep context before locking contracts; never loaded into `T2`–`T4` workers; drift flagged read-only at `T5` (`VERIFIER`); refreshed in place at `T6` (`CURATOR`) only when core flows or state machines change.

## 1. Core Domain Actors & Permissions
| Actor / Role | Primary Capabilities | Hard Access Boundaries |
| :--- | :--- | :--- |
| **Board User** | View boards/columns/cards; create, edit, move, reorder, and delete cards/columns | Cannot assign a card to a column on a different board or inject arbitrary IDs/ranks |
| **Anonymous Visitor** | View public welcome / board if unauthenticated mode is chosen in `GOAL-001` | Mutating API/Inertia endpoints validate inputs and enforce policy rules when auth is active |

## 2. Primary Functional Flowchart
```mermaid
flowchart LR
    A["User Action (UI / Request)"] --> B["Validate Valid&lt;T&gt; & Authorize"]
    B -->|Allowed| C["Update Board / Column / Card in Tx"]
    B -->|Invalid / Denied| D["Return 422 Errors or 403/404"]
    C --> E["Redirect / Refresh Inertia Board Props"]
```

## 3. Core Domain State Machine (Card Lifecycle)
```mermaid
stateDiagram-v2
    [*] --> TODO : create card
    TODO --> IN_PROGRESS : move to active column
    IN_PROGRESS --> DONE : complete card
    DONE --> IN_PROGRESS : reopen card
    TODO --> ARCHIVED : delete / archive
    IN_PROGRESS --> ARCHIVED : delete / archive
    DONE --> ARCHIVED : delete / archive
    ARCHIVED --> [*]
```
- **Ordering & Integrity Rules:** Cards transition across columns freely while preserving deterministic non-negative positions (`docs/INVARIANTS.md`); archived/deleted cards are removed from active column ordering cleanly.

## 4. Key Business Edge Cases & Failure Modes
- Moving a card to an out-of-bounds position or cross-board column must fail cleanly (`422`/`404`) without partial rank corruption.
- Reordering multiple cards inside a column runs atomically in a SQLite transaction so concurrent or repeated moves never produce duplicate positions.
