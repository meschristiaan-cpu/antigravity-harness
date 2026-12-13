# Architecture Decision Records (`docs/DECISIONS.md`)

> **Tier-1 Context Document** — `[ROLE: CURATOR]` promotes only durable ADRs (`<= 3` bullets each) from `goals/GOAL-XXX/decisions.md` at `T6`.

## ADR-000: Adopt Antigravity Agentic Engineering Harness
- **Context:** Need deterministic, stack-agnostic agent orchestration with mechanical guardrails and bounded context.
- **Decision:** Enforce `[ROLE: ORCHESTRATOR]` routing (`TEAMWORK` default), `harness-t1` protected-path locking, script-owned `.git/harness-loop-attempts` retries, and Tier-1 doc budgets (`<= 40` lines `ACTIVE_STATE.md`, `<= 6,000` tokens `docs/`).
- **Consequences:** Slight upfront ceremony on multi-layer features in exchange for tamper-resistant TDD and repeatable verification.

## ADR-001: TypeScript Full-Stack Baseline (Node 22 + Express + `node:sqlite` + React/Vite)
- **Context:** The repository needed a self-contained local-first full-stack runtime with static typing and deterministic tests, while npm 12's default install-script safety policy blocks `better-sqlite3` native compilation/prebuild scripts.
- **Decision:** Standardize on TypeScript across backend (Node 22 + Express + built-in `node:sqlite` `DatabaseSync` with WAL mode and immutability triggers) and frontend (React + Vite), tested with Vitest and Playwright.
- **Consequences:** Zero native addon compilation or external DB daemon required; shared `src/contracts/**` Zod/TS schemas enforce strict boundaries across all tracks.

## ADR-002: Immutable Clinical Records & Append-Only Hash-Chained Audit Log
- **Context:** Medical dossiers require defensible clinical history and tamper-evident access auditing under `[HIGH_RISK_ZERO_TRUST]` requirements.
- **Decision:** Prohibit in-place edits or deletes on clinical entries (`ACTIVE` -> `SUPERSEDED`/`VOIDED` via explicit amend/void endpoints with mandatory `reason`) and persist SHA-256 hash-chained `audit_events` guarded by SQLite `BEFORE UPDATE`/`BEFORE DELETE` abort triggers.
- **Consequences:** Strengthens compliance auditing and red-team guarantees; UI explicitly renders superseding/voided version lineage.

## ADR-003: Cookie-Based Revocable Sessions & Zero-PHI Redaction Boundary
- **Context:** Stateless JWTs complicate immediate logout/compromise revocation, and standard HTTP/error loggers frequently leak PHI in request bodies or stack traces.
- **Decision:** Issue `HttpOnly`, `SameSite=Strict` HMAC-signed session cookies backed by a revocable SQLite `sessions` table, and route all structured logging and error serialization through a centralized `redactPhi` sanitizer.
- **Consequences:** Enables instant server-side session revocation and mechanically testable zero-PHI logging guarantees.
