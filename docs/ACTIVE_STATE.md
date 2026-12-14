# Active State (`docs/ACTIVE_STATE.md`)

> Strictly `<= 40` lines. Updated in place by `[ROLE: ORCHESTRATOR]` and `[ROLE: CURATOR]`.

- **Harness Status:** In Progress (`T1` — `[ROLE: ARCHITECT]` Red contract lock)
- **Active Goal:** `GOAL-001` (`[HIGH_RISK_ZERO_TRUST]` — Multi-Tenant Identity, Companies, RBAC & Isolation)
- **Active Branch:** `goal/GOAL-001`
- **Execution Mode:** `TEAMWORK`
- **T1 Lock (`harness-t1`):** Unlocked *(pinning `harness-t1/GOAL-001` at `T1`)*
- **Build/Lint/Test Config:** `scripts/harness.env` (configured — Rust + Frontend + Playwright E2E)

## Current Focus
- Executing `GOAL-001` (`T1` → `T6`) on `goal/GOAL-001` (`Tenant -> Company -> Client -> Site` multi-entity identity foundation).
- Current stage: `T1` Red contract lock in `tests/identity_contract.rs`.

## Active Risks / Blockers
- `laravel-rust` is in `0.x` beta; consult version-matched docs (`docs-path.mjs`) before coding.
- `GOAL-001` is `[HIGH_RISK_ZERO_TRUST]` (requires `T4` `[ROLE: REDTEAM]` adversarial audit before `T5`).

## Recently Closed Goals
- _(None)_
