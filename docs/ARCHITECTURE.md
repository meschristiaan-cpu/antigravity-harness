# System Architecture (`docs/ARCHITECTURE.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Reflects current system topology only.

## High-Level Topology
- **Runtime / Stack:** TypeScript full-stack on Node 22 + Express + built-in `node:sqlite` (`DatabaseSync`, WAL mode, foreign keys) + React / Vite; verified with Vitest, Supertest, Testing Library, and Playwright.
- **Layer Boundaries:**
  - `T1` Contracts (`src/contracts/**`): Frozen Zod schemas, `DomainError` codes, service interfaces (`AuthService`, `DossierService`, `AuditService`, `SafeLogger`), and PHI redaction contracts (`auth`, `dossier`, `audit`, `redaction`).
  - `T2` Domain / Core Logic (`src/domain/**`): Pure auth (`scrypt`, session validation, RBAC/anti-IDOR), dossier lifecycle (per-`entryId` concurrency serialization), SHA-256 hash-chained audit service, `redactPhi` logger/error sanitizer, repository ports (`repositories.ts`), and in-memory test adapters (`in-memory-repositories.ts`).
  - `T3` API / Persistence Layer (`src/server/**`): Express app & RBAC/405 guards (`app.ts`), HMAC cookie signing (`cookies.ts`), SQLite schema/triggers (`sqlite-db.ts`), SQLite repositories (`sqlite-repositories.ts`), seed bootstrap (`seed.ts`), and server entrypoint (`main.ts`).
  - `T3b` UI / Client Layer (`src/client/**`): React/Vite clinician SPA (`App.tsx`, `api.ts`, `router.ts`, `styles.css`, and views/modals in `components/`).

## Persistence & Zero-PHI Data-Flow Boundaries
- **SQLite Enforcement (`src/server/sqlite-db.ts`):** Tables `users`, `sessions`, `patients`, `patient_clinicians`, `clinical_entries`, and `audit_events`. Triggers `trg_audit_events_no_update` and `trg_audit_events_no_delete` enforce append-only auditing (`INV-D3`); `trg_clinical_entries_no_delete`, `trg_clinical_entries_immutable_update`, and partial unique index `idx_clinical_entries_unique_supersedes` enforce immutable clinical history (`INV-D2`).
- **Zero-PHI Boundary (`INV-D4`):** HTTP logging emits route templates without query parameters and passes all log context and error responses through `createSafeLogger` + `sanitizeErrorResponse` (`redactPhi`). API responses set `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store`.

## Harness Control Plane
- **Orchestrator:** `.agents/skills/orchestrator-control/SKILL.md` routes `/draft-goal` (`T0a`–`T0c`) and `/goal` (`T1`–`T6`).
- **Mechanical Gates:** `scripts/lock-t1.sh`, `scripts/check-protected-paths.sh`, `scripts/tdd-loop.sh`, and `scripts/pre-merge-check.sh`.
- **Verification & Hygiene:** `evals/run-evals.sh --track hygiene` validates offline mechanical gates (`E1`) and Tier-1 context budgets (`E4`).

## Dependency & Data-Flow Rules
- Outer layers (`src/server/**`, `src/client/**`) depend inward on `src/contracts/**` and `src/domain/**`; core domain never imports Express, SQLite, or React adapters.
- Cross-track work in `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) requires strictly disjoint `Write` paths behind a pinned `harness-t1` tag.
