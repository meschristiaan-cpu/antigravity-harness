# System & Harness Invariants (`docs/INVARIANTS.md`)

> **Protected Tier-1 Document** — Frozen after `./scripts/lock-t1.sh` pins `harness-t1` (`exit 2` on modification).

## Engineering & Safety Invariants
1. **Contract-First Immutability:** Once `harness-t1` is pinned, frozen `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, and `docs/INVARIANTS.md` cannot be modified until goal closeout or an explicit Orchestrator reset.
2. **Fail-Closed Verification:** `scripts/pre-merge-check.sh` must fail non-zero whenever `HARNESS_BUILD_CMD`, `HARNESS_LINT_CMD`, or `HARNESS_TEST_CMD` is unset or empty.
3. **Bounded Self-Healing:** Worker TDD retries are tracked mechanically in `.git/harness-loop-attempts`; hitting the retry cap exits `3` and forces escalation to `[ROLE: DEBUGGER]`.
4. **Independent Verification:** `T5` `[ROLE: VERIFIER]` runs in a fresh, read-only context against `git diff origin/main...HEAD` and never self-approves code it wrote.
5. **Anti-Bloat Context Budgets:** `docs/ACTIVE_STATE.md` stays `<= 40` lines and total Tier-1 `docs/` stays `<= 6,000` tokens.
6. **Atomic Commit Discipline:** Every commit is a single cohesive, reviewable, buildable unit (except `T1` Red lock) with a Conventional Commit subject (`<= 100` chars), zero `WIP`/`fixup!` history, and strict separation of harness control-plane vs. application code (`./scripts/check-atomic-commits.sh`, `exit 4` on violation).

## Domain Invariants
1. **Board–Column–Card Referential Integrity:** Every card must belong to an existing column within the same board; cross-board column assignment or orphaned cards are forbidden.
2. **Deterministic Column & Card Ordering:** Columns within a board and cards within a column maintain deterministic, non-negative ordering without rank collisions or lost items across creates, moves, and deletes.
3. **Typed Validation & Mass-Assignment Protection:** All mutating routes validate input via typed structs (`Valid<T>`, `#[laravel::input(fills = ...)]`) and enforce authorization before persisting; raw SQL string interpolation of untrusted input is prohibited.
4. **Forward-Only Migrations & Atomic Multi-Row Mutations:** All `database/migrations/*.rs` are forward-only, and multi-row mutations (card move + rank updates, cascading column cleanup) execute inside a database transaction.
