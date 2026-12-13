# Goal Decisions: `GOAL-001`

> Working ADR scratchpad during `T0`–`T5`. At `T6`, `[ROLE: CURATOR]` promotes durable decisions (`<= 3` bullets each) to `docs/DECISIONS.md` and deletes this folder via `git rm -r goals/GOAL-001/`.

## Candidate ADRs

### ADR-Draft-1: TypeScript Full-Stack Baseline (Node 22 + Express + `node:sqlite` + React/Vite)
- **Context:** The repository starts stack-agnostic and needs a lightweight, self-contained local-first full-stack runtime with strong static typing and fast deterministic tests. Under npm 12's default install-script safety policy, `better-sqlite3` native compilation/prebuild install scripts are blocked.
- **Decision:** Standardize on TypeScript across backend (Node 22 + Express + built-in `node:sqlite` `DatabaseSync` with WAL mode & immutability triggers) and frontend (React + Vite), tested with Vitest (unit/contract/integration) and Playwright (E2E).
- **Consequences:** Zero native addon compilation or install-script approvals required; single language and shared `src/contracts/**` Zod/TS schemas across tracks; zero external database daemon required in CI or local verification.

### ADR-Draft-2: Immutable Clinical Records & Append-Only Hash-Chained Audit Log
- **Context:** Medical dossiers require defensible clinical history and tamper-evident access auditing under `[HIGH_RISK_ZERO_TRUST]` requirements.
- **Decision:** Prohibit in-place edits or deletes on clinical entries (enforce `ACTIVE` -> `SUPERSEDED`/`VOIDED` via explicit amendment/void endpoints with mandatory reason) and store SHA-256 hash-chained `audit_events` guarded by SQLite `BEFORE UPDATE`/`BEFORE DELETE` abort triggers.
- **Consequences:** Simplifies compliance auditing and red-team verification; UI must present superseding/voided version lineage clearly.

### ADR-Draft-3: Cookie-Based Revocable Sessions & Zero-PHI Redaction Boundary
- **Context:** Stateless JWTs complicate immediate session revocation on logout/compromise, and default HTTP/error loggers often leak request bodies containing PHI.
- **Decision:** Issue `HttpOnly`, `SameSite=Strict` signed session cookies backed by a revocable SQLite `sessions` table, and route all structured logging and error serialization through a centralized `redactPhi` sanitizer.
- **Consequences:** Enables instant server-side logout/revocation and mechanically testable zero-PHI logging guarantees.
