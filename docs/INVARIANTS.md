# System & Harness Invariants (`docs/INVARIANTS.md`)

> **Protected Tier-1 Document** — Frozen after `./scripts/lock-t1.sh` pins `harness-t1` (`exit 2` on modification).

## Engineering & Safety Invariants
1. **Contract-First Immutability:** Once `harness-t1` is pinned, frozen `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, and `docs/INVARIANTS.md` cannot be modified until goal closeout or an explicit Orchestrator reset.
2. **Fail-Closed Verification:** `scripts/pre-merge-check.sh` must fail non-zero whenever `HARNESS_BUILD_CMD`, `HARNESS_LINT_CMD`, or `HARNESS_TEST_CMD` is unset or empty.
3. **Bounded Self-Healing:** Worker TDD retries are tracked mechanically in `.git/harness-loop-attempts`; hitting the retry cap exits `3` and forces escalation to `[ROLE: DEBUGGER]`.
4. **Independent Verification:** `T5` `[ROLE: VERIFIER]` runs in a fresh, read-only context against `git diff origin/main...HEAD` and never self-approves code it wrote.
5. **Anti-Bloat Context Budgets:** `docs/ACTIVE_STATE.md` stays `<= 40` lines and total Tier-1 `docs/` stays `<= 6,000` tokens.

## Domain Invariants
- `INV-D1` **Strict RBAC & Anti-IDOR Isolation:** Every patient/entry read or write verifies authenticated session, role, and care-team assignment; unauthorized access returns `403` without leaking existence or PHI.
- `INV-D2` **Immutable Clinical History:** Finalized clinical entries are never updated in place or deleted; `VOIDED` and `SUPERSEDED` are terminal states.
- `INV-D3` **Append-Only Tamper-Evident Audit Log:** Security and PHI operations emit SHA-256 hash-chained audit rows protected against `UPDATE`/`DELETE` at both application and SQLite trigger layers.
- `INV-D4` **Zero-PHI Logging:** Structured logs and error responses never emit patient identifiers, clinical content, passwords, or session tokens.
