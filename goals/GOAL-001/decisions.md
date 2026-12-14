# Goal Decisions: `GOAL-001`

> Working ADR scratchpad during `T0`–`T5`. At `T6`, `[ROLE: CURATOR]` promotes durable decisions (`<= 3` bullets each) to `docs/DECISIONS.md` and deletes this folder via `git rm -r goals/GOAL-001/`.

## Candidate ADRs
### ADR-Draft-1: Multi-Entity Hierarchy (`Tenant -> Company -> Client -> Site`) & `404` Isolation
- **Context:** Dutch cleaning groups frequently operate multiple legal entities (`BV`s), each with its own KvK, BTW-id, IBAN, clients, and statutory invoice sequence, under one SaaS tenant.
- **Decision:** Model `Tenant` (SaaS account + IANA timezone) separately from `Company` (legal entity owning KvK, BTW-id, IBAN, payment terms, and downstream `Client`s). `TenantAdmin`, `Planner`, and `Cleaner` belong to the `Tenant` and work across its companies; cross-tenant `Company` or `User` ID lookups always return `404 Not Found`.
- **Consequences:** Downstream `Client` records bind strictly to `company_id` (`GOAL-002`) and invoice/credit-note numbering (`GOAL-007`) is gap-free per `Company` and fiscal year.

### ADR-Draft-2: Soft-Archive / Soft-Deactivation with Immediate Session Revocation & Lockout Guards
- **Context:** Historical visits, proof, and issued invoices reference companies and users and must survive deactivation/archival, yet revoked staff must lose access immediately and tenants cannot lose their last active company or admin.
- **Decision:** Use `archived_at` on `Tenant`/`Company` and `deactivated_at` on `User` (no hard deletes), enforce `deactivated_at.is_none()` on every authenticated request via middleware (immediate session invalidation), and block archiving the last active `Company` or deactivating the last active `TenantAdmin` in `src/domain/identity.rs`.
- **Consequences:** Preserves full audit/referential integrity for 7-year `fiscale bewaarplicht` while guaranteeing instant access revocation and zero tenant lockout.
