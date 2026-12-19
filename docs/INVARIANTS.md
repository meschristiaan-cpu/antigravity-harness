# System & Harness Invariants (`docs/INVARIANTS.md`)

> **Protected Tier-1 Document** — Frozen after `./scripts/lock-t1.sh` commits `goals/GOAL-XXX/t1.lock` (`exit 2` on modification).

## Engineering & Safety Invariants
1. **Contract-First Immutability:** Once `goals/GOAL-XXX/t1.lock` is committed, frozen `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, and `docs/INVARIANTS.md` cannot be modified until goal closeout or an explicit Orchestrator reset.
2. **Fail-Closed Verification:** `scripts/pre-merge-check.sh` must fail non-zero whenever `HARNESS_BUILD_CMD`, `HARNESS_LINT_CMD`, or `HARNESS_TEST_CMD` is unset or empty.
3. **Bounded Self-Healing:** Worker TDD retries are tracked mechanically in `.git/harness-loop-attempts`; hitting the retry cap exits `3` and forces escalation to `debugger-escalation`.
4. **Independent Verification:** `T5` `[ROLE: VERIFIER]` runs in a fresh, read-only context against `git diff origin/main...HEAD` and never self-approves code it wrote.
5. **Anti-Bloat Context Budgets:** `docs/ACTIVE_STATE.md` stays `<= 40` lines and total Tier-1 `docs/` stays `<= 6,000` tokens.
6. **Atomic Commit Discipline:** Every commit is a single cohesive, reviewable, buildable unit (except `T1` Red lock) with a Conventional Commit subject (`<= 100` chars), zero `WIP`/`fixup!` history, and strict separation of harness control-plane vs. application code (`./scripts/check-atomic-commits.sh`, `exit 4` on violation).

## Domain Invariants
- _(Add non-negotiable security, data-integrity, idempotency, and state-transition invariants for this repository here.)_
