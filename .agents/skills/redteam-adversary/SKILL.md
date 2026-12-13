---
name: redteam-adversary
description: Conditional [ROLE: REDTEAM] skill executed at T4 on [HIGH_RISK_ZERO_TRUST] goals. Adversarially probes IDOR, replay attacks, sensitive data redaction, and terminal-state mutation before T5 verification.
---

# Adversarial Security Probe (`[ROLE: REDTEAM]`)

## Trigger
Mandatory at `T4` whenever `goals/GOAL-XXX/spec.md` is classified as `[HIGH_RISK_ZERO_TRUST]`.

## Threat Matrix (Minimum Required Probes)
1. **IDOR & Broken Authorization:** Attempt cross-tenant, cross-user, and unauthenticated reads/writes/deletes using valid but unauthorized object IDs and downgraded roles.
2. **Replay & Idempotency Abuse:** Re-submit signed requests, webhooks, tokens, or mutation payloads (duplicate nonces, expired timestamps, concurrent double-spend/double-submit).
3. **Data Redaction & Leakage:** Inspect API responses, error messages, stack traces, and structured logs to confirm secrets, tokens, PII, and internal stack details are redacted.
4. **Terminal-State Mutation:** Attempt invalid state-machine transitions (e.g., modifying canceled, refunded, finalized, or revoked records) and verify invariants from `docs/INVARIANTS.md` hold.

## Procedure
1. Read `goals/GOAL-XXX/spec.md`, `docs/INVARIANTS.md`, and the `T1`–`T3b` diff.
2. Write targeted adversarial regression tests in the `T4` test suite (never modifying frozen `T1` `*contract*` tests) covering every applicable category above.
3. Run tests via `./scripts/tdd-loop.sh "<adversarial_test_cmd>"`.
4. **Outcome:**
   - **Vulnerability Found:** Document severity, reproduction test, and exact invariant violated in `goals/GOAL-XXX/progress.md`; block progression to `T5` and return to `[ROLE: ORCHESTRATOR]` for remediation.
   - **All Probes Defended:** Record probe coverage summary in `goals/GOAL-XXX/progress.md` and hand off to `T5` `[ROLE: VERIFIER]`.
