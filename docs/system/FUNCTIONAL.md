# Functional System Overview (`docs/system/FUNCTIONAL.md`)

> **Tier-2 Context Document** (required, `<= 150` lines per file, enforced by `E4-08`). Home of all diagrams (Mermaid only; Tier-1 docs stay prose only, `E4-11`). Keep it even in small repos; a one-line overview is fine until there is a real flow to draw. Read at `T1` (`ARCHITECT`) for deep context before locking contracts; never loaded into `T2`–`T4` workers; drift flagged read-only at `T5` (`VERIFIER`); refreshed in place at `T6` (`CURATOR`) only when core flows or state machines change.

## 1. Core Domain Actors & Permissions
| Actor / Role | Primary Capabilities | Hard Access Boundaries |
| :--- | :--- | :--- |
| _(`<Role A>`)_ | _(Core actions permitted)_ | _(Tenant/ownership/RBAC restrictions)_ |
| _(`<Role B / Admin>`)_ | _(Administrative or audit actions)_ | _(Restrictions & audit requirements)_ |

## 2. Primary Functional Flowchart
```mermaid
flowchart LR
    A["Actor / Entry"] --> B["Validate & Authorize"]
    B -->|Allowed| C["Domain Action / State Transition"]
    B -->|Denied| D["Reject (401/403) + Audit"]
    C --> E["Persist & Emit Audit Event"]
```

## 3. Core Domain State Machine
```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> ACTIVE : submit / activate
    ACTIVE --> COMPLETED : finalize
    ACTIVE --> CANCELLED : cancel (reason required)
    COMPLETED --> [*]
    CANCELLED --> [*]
```
- **Terminal-State Rules:** _(List states that must never mutate once entered; cross-link `docs/INVARIANTS.md`.)_

## 4. Key Business Edge Cases & Failure Modes
- _(Document only non-obvious functional rules, conflict/idempotency rules, or regulatory constraints—do not duplicate `docs/PRODUCT.md` prose.)_
