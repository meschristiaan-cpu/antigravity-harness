# Active State (`docs/ACTIVE_STATE.md`)

> Strictly `<= 40` lines. Updated in place by `[ROLE: ORCHESTRATOR]` and `[ROLE: CURATOR]`.

- **Harness Status:** `GOAL-001` active (`T1` `[ROLE: ARCHITECT]` in progress)
- **Active Goal:** `GOAL-001` — Clinician Medical Dossier Core (RBAC, Records & Audit Trail)
- **Active Branch:** `goal/GOAL-001`
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Risk Tier:** `[HIGH_RISK_ZERO_TRUST]`
- **T1 Lock (`harness-t1`):** Unlocked
- **Build/Lint/Test Config:** `scripts/harness.env` *(configuring in `T1` before `lock-t1.sh`)*

## Current Focus
- `T1` `[ROLE: ARCHITECT]` scaffolding TypeScript full-stack baseline, `scripts/harness.env`, `docs/INVARIANTS.md`, public contracts, and Red `*contract*` tests.

## Active Risks / Blockers
- `[HIGH_RISK_ZERO_TRUST]`: Requires `T4` `[ROLE: REDTEAM]` verification for RBAC/IDOR, session replay, audit immutability, and zero-PHI logging.
- Configure `scripts/harness.env` and domain invariants in `docs/INVARIANTS.md` during `T1` before pinning `harness-t1`.

## Recently Closed Goals
- _(None)_
