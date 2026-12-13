# Goal Specification: `GOAL-001` — Clinician Medical Dossier Core (RBAC, Records & Audit Trail)

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-001` pins `harness-t1` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-001`
- **Execution Mode:** `[MODE: TEAMWORK]` *(multi-layer greenfield vertical slice; sequential `T1` -> `T2` -> `T3` -> `T3b` -> `T4` -> `T5` -> `T6`)*
- **Risk Tier:** `[HIGH_RISK_ZERO_TRUST]` *(handles authentication, RBAC permissions, PHI/PII isolation, immutable clinical records, and tamper-evident audit logging — triggers `T4` `[ROLE: REDTEAM]`)*
- **Branch:** `goal/GOAL-001`

## 2. Problem Statement, Roadmap Slicing & Non-Goals
- **Problem:** Clinics need a trustworthy, auditable medical dossier application where authorized clinicians can manage patient profiles and record structured clinical history (diagnoses, medications, allergies, encounters) without risking cross-patient data leaks (IDOR), silent record tampering, or PHI leakage in logs. Because the repository is currently stack-agnostic, `GOAL-001` also establishes the TypeScript full-stack baseline (`Node + SQLite + React/Vite`, `Vitest + Playwright`) and fail-closed `scripts/harness.env` gates prior to locking `T1`.
- **Multi-Epic Slicing (Follow-up Goals):**
  - `GOAL-001` *(this goal)*: Clinician multi-patient dossier core, RBAC auth, patient registry, immutable clinical entries (amend/void), append-only audit log, zero-PHI logger, clinician React/Vite UI.
  - `GOAL-002` *(deferred)*: Clinical file attachments & lab PDF ingestion (encrypted blob storage, MIME/size scanning).
  - `GOAL-003` *(deferred)*: Patient self-service portal & explicit patient-to-clinician consent grants.
  - `GOAL-004` *(deferred)*: HL7 FHIR / structured dossier export & clinical reporting.
- **Non-Goals (`GOAL-001`):**
  - File/image/PDF uploads or external EHR/HL7 FHIR integrations.
  - External SSO/OAuth2/OIDC identity providers, billing/insurance workflows, or multi-clinic federation.
  - Destructive hard-delete or in-place overwrite of clinical entries or audit log rows.

## 3. Acceptance Criteria (`AC-1..8`)
- **AC-1 (Auth & RBAC Enforcement):** Users authenticate via `POST /api/auth/login` (email + scrypt-hashed password) and receive an `HttpOnly`, `SameSite=Strict` signed session cookie with TTL and server-side revocation on `POST /api/auth/logout`. Unauthenticated `/api/**` calls (except `/api/health` and `/api/auth/login`) return `401`. Role guards (`ADMIN`, `CLINICIAN`, `PATIENT`) reject unauthorized endpoints with `403`.
- **AC-2 (Patient Registry & Anti-IDOR Isolation):** `ADMIN` and `CLINICIAN` users can register patients (`POST /api/patients`), list assigned patients (`GET /api/patients`), and view a dossier (`GET /api/patients/:patientId`) with validated demographics (`fullName`, `dateOfBirth`, unique `mrn`, `assignedClinicianIds`). Duplicate `mrn` returns `409`. Accessing an unassigned patient returns `403` without leaking patient existence or PHI.
- **AC-3 (Structured Clinical Entries & Filtering):** Assigned clinicians can append clinical entries (`POST /api/patients/:patientId/entries`) of category `DIAGNOSIS`, `MEDICATION`, `ALLERGY`, or `ENCOUNTER` with validated structured payloads, server-assigned timestamps, and author ID, and query a chronological timeline filterable by category (`GET /api/patients/:patientId/entries?category=...`). Malformed payloads return `400` with non-PHI validation codes.
- **AC-4 (Immutable Clinical Records — Amend & Void Only):** Clinical entries cannot be updated in place or deleted (`PUT`/`PATCH`/`DELETE` rejected with `405`/`403`). Corrections use `POST /api/patients/:patientId/entries/:entryId/amend` (creates a linked superseding entry referencing `supersedesEntryId` with mandatory `reason`) or `POST /api/patients/:patientId/entries/:entryId/void` (transitions to terminal `VOIDED` state with mandatory `reason`). Attempting to amend or void an already `VOIDED` or `SUPERSEDED` entry returns `409 Conflict`.
- **AC-5 (Append-Only Hash-Chained Audit Trail):** Every login success/failure, logout, patient create/read, clinical entry create/read/amend/void, and `403` authorization denial writes an immutable audit event (`actorId`, `role`, `action`, `resourceType`, `resourceId`, `outcome`, `timestamp`, `prevHash`, `entryHash`). SQLite triggers reject `UPDATE`/`DELETE` on `audit_events`. Only `ADMIN` can query `GET /api/audit`; non-admins receive `403`.
- **AC-6 (Zero-PHI Structured Logging & Error Redaction):** Centralized logger and HTTP error handler scrub/redact PHI/PII keys (`fullName`, `dateOfBirth`, `mrn`, `notes`, `diagnosis`, `medication`, `allergy`, `password`, `cookie`, `authorization`) so zero PHI or credentials appear in stdout/stderr logs or error payloads.
- **AC-7 (Clinician React/Vite Web UI):** Web UI delivers Login/Logout, assigned Patient Roster with search + Register Patient form, Patient Dossier view with category tabs (`All`, `Diagnoses`, `Medications`, `Allergies`, `Encounters`), Add/Amend/Void clinical entry workflows with status badges (`ACTIVE`, `SUPERSEDED`, `VOIDED`), Admin-only Audit Log viewer, and clear empty/loading/error states.
- **AC-8 (Stack Baseline & Fail-Closed Harness Gate):** `T1` configures TypeScript (`Node 22 + Express + SQLite + React/Vite`, `Vitest`, `ESLint`, `Playwright`) and `scripts/harness.env` prior to `lock-t1.sh` so `./scripts/pre-merge-check.sh` and `./evals/run-evals.sh --track hygiene` pass cleanly.

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas (frozen in `T1`):**
  - `src/contracts/auth.contract.ts` — `Role`, `SessionUser`, `LoginRequest`, `AuthService`, RBAC authorization error codes (`AUTH_UNAUTHENTICATED`, `AUTH_FORBIDDEN`, `SESSION_REVOKED`).
  - `src/contracts/dossier.contract.ts` — `Patient`, `CreatePatientInput`, `ClinicalCategory`, `EntryStatus` (`ACTIVE` | `SUPERSEDED` | `VOIDED`), `ClinicalEntry`, `CreateEntryInput`, `AmendEntryInput`, `VoidEntryInput`, `DossierService`.
  - `src/contracts/audit.contract.ts` — `AuditAction`, `AuditOutcome`, `AuditEvent`, `AuditService`, hash-chain verifier signature.
  - `src/contracts/redaction.contract.ts` — `SafeLogger`, `redactPhi`, guaranteed redaction contract for nested objects and error stacks.
- **Contract Test File(s):**
  - `tests/contracts/auth-rbac.contract.test.ts`
  - `tests/contracts/dossier-records.contract.test.ts`
  - `tests/contracts/audit-redaction.contract.test.ts`
- **Invariants Preserved (`docs/INVARIANTS.md`):**
  - Harness Invariants 1–5 (contract immutability, fail-closed `pre-merge-check.sh`, bounded `tdd-loop.sh`, fresh `T5` verifier, Tier-1 doc budgets).
  - Domain Invariants *(to be appended to `docs/INVARIANTS.md` in `T1` before `lock-t1.sh`)*:
    - `INV-D1` **Strict RBAC & Anti-IDOR Isolation:** Every patient/entry read or write checks authenticated session + role + care-team assignment.
    - `INV-D2` **Immutable Clinical History:** Finalized clinical entries are never mutated or deleted; `VOIDED` and `SUPERSEDED` are terminal states.
    - `INV-D3` **Append-Only Tamper-Evident Audit Log:** Security/PHI operations emit hash-chained audit rows protected from `UPDATE`/`DELETE` at both app and SQLite trigger layers.
    - `INV-D4` **Zero-PHI Logging:** Structured logs and error responses never emit patient identifiers, clinical content, passwords, or session tokens.

## 5. Track Ownership & Write Scope
*(Note: No path outside `T1` contains the substring `contract`, preserving mechanical `check-protected-paths.sh` isolation.)*

| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | `package.json`, `tsconfig*.json`, `eslint.config.*`, `vitest.config.ts`, `playwright.config.ts`, `scripts/harness.env`, `docs/INVARIANTS.md`, `src/contracts/**`, `tests/contracts/*contract*.test.ts` | `npm run test:contracts` |
| `T2` | `DOMAIN_IMPL` | `src/domain/**`, `tests/unit/**` | `npm run test:unit` |
| `T3` | `INTEGRATION_IMPL` | `src/server/**`, `tests/integration/api/**` | `npm run test:api` |
| `T3b` | `UI_IMPL` | `src/client/**`, `index.html`, `vite.config.ts`, `tests/ui/**` | `npm run test:ui` |
| `T4` | `TEST_PYRAMID` + `REDTEAM` | `tests/integration/**`, `tests/e2e/**`, `tests/redteam/**` | `npm run test:integration && npm run test:e2e` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** Scoped Vitest runs via `./scripts/tdd-loop.sh "<cmd>"`.
- **Integration (`T4`):** `HARNESS_INTEGRATION_CMD="npm run test:integration"` (Supertest HTTP API + real SQLite DB + SQLite audit triggers + RBAC/IDOR + redaction tests).
- **End-to-End (`T4`):** `HARNESS_E2E_CMD="npm run test:e2e"` (Playwright headless Chromium end-to-end flows against running API + Vite UI).
- **Adversarial Red-Team (`T4` `[HIGH_RISK_ZERO_TRUST]`):** `[ROLE: REDTEAM]` probes IDOR across clinicians/patients, expired/revoked session replay, audit-log mutation attempts, terminal `VOIDED`/`SUPERSEDED` re-amendment, and PHI log leakage.
- **Manual / Browser Subagent QA (`T5`):** See `[MANUAL]` items in `goals/GOAL-001/progress.md`.
