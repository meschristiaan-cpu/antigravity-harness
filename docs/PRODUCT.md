# Product Overview (`docs/PRODUCT.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Keep concise and current; do not append historical logs here.

## Mission & Scope
- **Product:** **AegisMD** — Clinician Medical Dossier web application for authorized clinic staff (`ADMIN`, `CLINICIAN`).
- **Primary Value Proposition:** Defensible, auditable multi-patient clinical dossiers combining strict RBAC/anti-IDOR care-team isolation, immutable amend/void clinical history, tamper-evident hash-chained audit logging, and zero-PHI observability.

## In-Scope Capabilities
- **RBAC & Revocable Sessions:** Email + `scrypt` password login issuing `HttpOnly`, `SameSite=Strict` signed session cookies with TTL expiration, server-side logout revocation, and `ADMIN` / `CLINICIAN` / `PATIENT` role guards.
- **Assigned Patient Registry & Anti-IDOR Isolation:** Patient registration (`fullName`, ISO `dateOfBirth`, unique `mrn`, `assignedClinicianIds`), roster search, and strict care-team authorization (`403` without leaking patient existence or PHI).
- **Structured Immutable Clinical Entries:** Chronological patient timeline across `DIAGNOSIS`, `MEDICATION`, `ALLERGY`, and `ENCOUNTER` categories with filtering and append-only `ACTIVE` -> `SUPERSEDED` (linked amendment with mandatory `reason`) or `VOIDED` (terminal state with mandatory `reason`) lifecycle.
- **Append-Only Hash-Chained Audit Trail:** Automatic SHA-256 hash-chained audit events for auth, patient, clinical entry, and denial actions, guarded against `UPDATE`/`DELETE` and viewable/verifiable by `ADMIN` users.
- **Zero-PHI Logging & Error Redaction:** Centralized `redactPhi` sanitizer and HTTP error handler ensuring zero PHI, clinical payloads, credentials, or session tokens appear in logs or error responses.
- **Clinician React/Vite Web UI:** Login/Logout, assigned Patient Roster with search and Register Patient form, Patient Dossier with category tabs and Add/Amend/Void workflows (`ACTIVE`/`SUPERSEDED`/`VOIDED` badges), and Admin-only Audit Log viewer with chain verification status.

## Explicit Non-Goals
- **Deferred Roadmap:** `GOAL-002` (clinical file/lab PDF attachments), `GOAL-003` (patient self-service portal & consent grants), `GOAL-004` (HL7 FHIR export & clinical reporting).
- **Out of Scope:** External SSO/OAuth2/OIDC providers, billing/insurance workflows, multi-clinic federation, and destructive hard-delete or in-place mutation of clinical entries or audit rows.

## User Journeys & Quality Bar
- **Critical Flows:** Unauthenticated redirect to `/login` -> clinician login -> patient registration & roster search -> structured entry create/filter/amend/void -> clinician `403` RBAC isolation -> Admin hash-chain audit review.
- **Release Gate:** All acceptance criteria (`AC-1..N`) verified across unit, contract, integration, Playwright E2E, zero-trust red-team (when high-risk), and `[MANUAL]` Browser Subagent QA.
