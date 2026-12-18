# Technical System Overview (`docs/system/TECHNICAL.md`)

> **Tier-2 Context Document** (required, `<= 150` lines per file, enforced by `E4-08`). Home of all diagrams (Mermaid only; Tier-1 docs stay prose only, `E4-11`). Keep it even in small repos; a one-line overview is fine until there is a real flow to draw. Read at `T1` (`ARCHITECT`) for deep context before locking contracts; never loaded into `T2`–`T4` workers; drift flagged read-only at `T5` (`VERIFIER`); refreshed in place at `T6` (`CURATOR`) only when system topology or critical request flows change.

## 1. High-Level System Topology
```mermaid
flowchart TD
    Client["Client / UI (T3b)"] --> API["API & Auth Layer (T3)"]
    API --> Domain["Core Domain & Invariants (T2)"]
    API --> DB[("Persistence / Storage")]
    Domain --> Contracts["Frozen Public Contracts (T1)"]
```

## 2. Critical End-to-End Request Sequence
```mermaid
sequenceDiagram
    participant C as Client
    participant A as API / Auth
    participant D as Domain Service
    participant S as Storage / Audit
    C->>A: Authenticated Request
    A->>D: Validate Input + Authorize
    D->>S: Atomic Write + Audit Event
    S-->>D: Committed State
    D-->>A: Redacted Response DTO
    A-->>C: HTTP 200 / Error
```

## 3. Data & Persistence Overview
- **Primary Store:** _(Engine, schema migration strategy, transaction/concurrency guarantees.)_
- **Key Entities & Constraints:** _(Concise table/collection list with critical unique/foreign-key/immutability constraints—link actual schema files rather than duplicating DDL.)_

## 4. External Integrations & Failure Boundaries
- **Dependencies:** _(External APIs, queues, auth providers, or `None (local-first)`.)_
- **Security & Observability:** _(Session/token strategy, redaction boundary, audit/log sinks.)_
