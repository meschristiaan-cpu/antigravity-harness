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
7. **Docs-First Laravel Rust APIs:** Before writing or modifying code, consult the installed `laravel-rust` crate docs (`node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs`) and skeleton skills in `.agents/skills/`. Never infer APIs, macros, or conventions from Laravel PHP.
8. **External Contract Tests Only:** All locked `T1` contract tests MUST live under `tests/` with `contract` in the filename (e.g., `tests/<feature>_contract.rs`)—never inline (`#[cfg(test)]`) inside `src/`—so `./scripts/check-protected-paths.sh` protects them mechanically.
9. **Exact Version Pinning:** Pin exact toolchain and dependency versions (`rust-toolchain.toml`, `=x.y.z` in `Cargo.toml`, exact versions in `package.json`, `.nvmrc`, committed `Cargo.lock` and `package-lock.json`).
10. **SQLite & Library Crate Convention:** Keep `database-sqlite` enabled, forward-only migrations in `database/migrations/`, `refresh_database()` in `src/testing.rs`, and `[lib] name = "app"` in `Cargo.toml`.
11. **Zero-Warning Full-Stack Gates:** Every mergeable commit must pass `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `npm run types:check`, `npm run check`, `npm run build`, and `npx playwright test`.
