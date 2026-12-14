# Functional System Overview (`docs/system/FUNCTIONAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Read at `T1` (`ARCHITECT`) and audited for drift at `T5` (`VERIFIER`).

## 1. Core Domain Actors & Permissions
| Actor / Role | Primary Capabilities | Hard Access Boundaries |
| :--- | :--- | :--- |
| `Roster Operations Manager` (`User` with `canAccessPanel`) | Manage Cleaners, Sites, Shifts; start/complete/cancel shifts; view weekly KPIs & roster | Authenticated `/admin` session required; `FilamentUser` gate enforced |
| `Cleaner` (Domain Entity) | Assigned to shifts at client sites when `is_active = true` | Cannot be double-booked; inactive cleaners cannot be scheduled |

## 2. Primary Functional Flowchart
```mermaid
flowchart LR
    A["Admin submits Shift in Filament"] --> B["RosterSchedulingService::scheduleShift"]
    B -->|Valid window + active cleaner + no overlap| C["Persist Scheduled Shift (SQLite)"]
    B -->|DomainException| D["Danger Notification + halt()"]
    C --> E["Update Dashboard KPIs & Weekly Roster"]
```

## 3. Core Domain State Machine
```mermaid
stateDiagram-v2
    [*] --> Scheduled : scheduleShift()
    Scheduled --> InProgress : transitionStatus(InProgress)
    Scheduled --> Cancelled : transitionStatus(Cancelled)
    InProgress --> Completed : transitionStatus(Completed)
    InProgress --> Cancelled : transitionStatus(Cancelled)
    Completed --> [*]
    Cancelled --> [*]
```
- **Terminal-State Rules:** `Completed` and `Cancelled` shifts cannot transition to any other status (`InvalidShiftTransitionException`; see `docs/INVARIANTS.md`). `Cancelled` shifts release the cleaner's time slot for rebooking.
