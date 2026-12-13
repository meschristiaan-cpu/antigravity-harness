# Public Contracts & Interfaces (`docs/CONTRACTS.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]` after contract-changing goals merge.

## Contract Testing Convention
- Every public API, schema, CLI interface, or cross-layer boundary introduced in `T1` must have a companion test file matching `*contract*`.
- Contract tests are committed in Red state and frozen by `./scripts/lock-t1.sh <GOAL-ID>` before implementation (`T2`–`T4`) begins.

## Registered Contracts
- **`src/contracts/auth.contract.ts`** (`tests/contracts/auth-rbac.contract.test.ts`): `Role` (`ADMIN` | `CLINICIAN` | `PATIENT`), `AUTH_ERROR_CODES` (`AUTH_UNAUTHENTICATED`, `AUTH_INVALID_CREDENTIALS`, `AUTH_SESSION_EXPIRED`, `SESSION_REVOKED`, `AUTH_FORBIDDEN`), `DomainError`, `SessionUser`, `SessionRecord`, `LoginInputSchema`, `RegisterUserInputSchema`, `AuthService`.
- **`src/contracts/dossier.contract.ts`** (`tests/contracts/dossier-records.contract.test.ts`): `ClinicalCategory` (`DIAGNOSIS` | `MEDICATION` | `ALLERGY` | `ENCOUNTER`), `EntryStatus` (`ACTIVE` | `SUPERSEDED` | `VOIDED`), `Patient`, `CreatePatientInputSchema`, category payload schemas, `CreateEntryInputSchema`, `AmendEntryInputSchema`, `VoidEntryInputSchema`, `ClinicalEntry`, `DossierService`.
- **`src/contracts/audit.contract.ts`** (`tests/contracts/audit-redaction.contract.test.ts`): `GENESIS_AUDIT_HASH`, `AuditAction`, `AuditOutcome`, `AuditResourceType`, `AuditEvent`, `AuditQueryFilterSchema`, `AuditChainVerificationResult`, `AuditService`.
- **`src/contracts/redaction.contract.ts`** (`tests/contracts/audit-redaction.contract.test.ts`): `REDACTED_VALUE`, `PHI_SENSITIVE_KEYS`, `SafeLogger`, `SanitizedErrorResponse`, `RedactPhiFn`, `SanitizeErrorResponseFn`.

## HTTP API Contract (`/api`)
- **Public:** `GET /api/health` (`200`), `POST /api/auth/login` (`200`, sets `HttpOnly`/`SameSite=Strict` signed session cookie).
- **Session (Authenticated):** `POST /api/auth/logout` (`204`, revokes session + clears cookie), `GET /api/auth/me` (`200`).
- **Patients (`ADMIN`, `CLINICIAN`):** `GET /api/patients`, `POST /api/patients` (`201`; `409` duplicate `mrn`), `GET /api/patients/:patientId` (`403` if unassigned).
- **Clinical Entries (`ADMIN`, assigned `CLINICIAN`):** `GET /api/patients/:patientId/entries` (`?category=&status=`), `POST /api/patients/:patientId/entries` (`201`), `POST /api/patients/:patientId/entries/:entryId/amend` (`201`; `409` if terminal), `POST /api/patients/:patientId/entries/:entryId/void` (`200`; `409` if terminal). `PUT`/`PATCH`/`DELETE` on entry routes return `405`.
- **Audit (`ADMIN` only; `403` non-admin):** `GET /api/audit` (events + `chainValid`/`verification`), `GET /api/audit/verify`. `POST`/`PUT`/`PATCH`/`DELETE` on `/api/audit*` return `405`.

## Compatibility Policy
- Breaking changes require a new goal (`T0a`–`T0c`), explicit ADR entry in `docs/DECISIONS.md`, and coordinated `T1` contract updates prior to locking.
