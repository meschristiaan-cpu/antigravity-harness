# Technical System Overview (`docs/system/TECHNICAL.md`)

> **Optional Tier-2 Context Document** (`<= 150` lines per file, enforced by `E4-08`). Read at `T1` (`ARCHITECT`) and audited for drift at `T5` (`VERIFIER`).

## 1. High-Level System Topology
```mermaid
flowchart TD
    UI["Filament 5 Admin UI (T3b: app/Filament/)"] --> Contract["RosterScheduling, TravelTime & SiteInventory Contracts (T1: app/Contracts/)"]
    Contract --> Service["RosterScheduling, TravelTime & SiteInventory Services (T2: app/Services/Roster/)"]
    Service --> Models["Eloquent Models (T3: Cleaner, Site, CleaningObject, Asset, Shift)"]
    Models --> DB[("SQLite (database.sqlite / :memory:)")]
```

## 2. Critical End-to-End Request Sequence
```mermaid
sequenceDiagram
    participant U as Admin Browser
    participant F as Filament CreateShift / ShiftsTable
    participant S as RosterSchedulingService
    participant T as TravelTimeCalculator
    participant DB as SQLite
    U->>F: Submit shift / transition action
    F->>S: scheduleShift() / transitionStatus()
    S->>DB: Query cleaner, site, same-day non-cancelled shifts
    S->>T: requiredTravelMinutes(fromSiteId, toSiteId)
    alt Conflict, < 30m travel gap, or terminal state
        S-->>F: Throw DomainException
        F-->>U: Danger Notification + halt()
    else Valid
        S->>DB: Persist Shift + paid_travel_minutes
        S-->>F: Return Shift model
        F-->>U: Success Notification / Redirect
    end
```

## 3. Data & Persistence Overview
- **Primary Store:** SQLite (`database/database.sqlite` locally; `:memory:` with `RefreshDatabase` in Pest).
- **Schema & Indexes:** `cleaners` (unique `email`), `sites`, `cleaning_objects` (FK `site_id`), `assets` (FK `site_id`, unique `serial_number`), and `shifts` (`paid_travel_minutes`, nullable `cleaning_object_id`, FKs to `sites`/`cleaners` with cascade delete, composite indexes on `['cleaner_id', 'starts_at', 'ends_at']` and `['starts_at', 'status']`).
