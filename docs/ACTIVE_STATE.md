# Active State (`docs/ACTIVE_STATE.md`)

> Strictly `<= 40` lines. Updated in place by `[ROLE: ORCHESTRATOR]` and `[ROLE: CURATOR]`.

- **Harness Status:** Ready (clean after `GOAL-001` closeout; ready to merge `goal/GOAL-001` into `examples/rust/kantoorschoon` or start `GOAL-002`)
- **Active Goal:** None
- **Active Branch:** `goal/GOAL-001`
- **Execution Mode:** `TEAMWORK` (default)
- **T1 Lock (`harness-t1`):** Unlocked
- **Build/Lint/Test Config:** `scripts/harness.env` (configured — Rust + Frontend + Playwright E2E)

## Current Focus
- Closed `GOAL-001` (`identity` bounded context: multi-entity `Tenant -> Company`, RBAC, `404` isolation, soft-archive/deactivation, Dutch Inertia UI, 29/29 Rust + 5/5 Playwright + T5 verified media in `docs/media/goal-001/`).
- Next queued vertical slice in `docs/BACKLOG.md`: `GOAL-002` (`directory` — Clients bound to `Company`, Sites, Cleaning Objects, Equipment Assets, Client Contact scoping).

## Active Risks / Blockers
- `laravel-rust` is in `0.x` beta; keep exact versions pinned and consult bundled crate docs (`docs-path.mjs`) before coding.

## Recently Closed Goals
- `GOAL-001` (`[HIGH_RISK_ZERO_TRUST]`): Multi-Tenant Identity, Companies, RBAC & Tenant Isolation (`T5` PASS, `docs/media/goal-001/`).
