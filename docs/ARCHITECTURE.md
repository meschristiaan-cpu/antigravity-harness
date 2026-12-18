# System Architecture (`docs/ARCHITECTURE.md`)

> **Tier-1 Context Document** — Updated in place at `T6` by `[ROLE: CURATOR]`. Reflects current system topology only.

## High-Level Topology
- **Runtime / Stack:** _(Unconfigured — update once project manifests are initialized.)_
- **Layer Boundaries:**
  - `T2` Domain / Core Logic: _(Module path and responsibilities)_
  - `T3` API / Persistence / Integration Layer: _(Module path and responsibilities)_
  - `T3b` UI / Client Presentation Layer: _(Module path and responsibilities)_

## Harness Control Plane
- **Orchestrator:** `.agents/skills/orchestrator-control/SKILL.md` routes `/draft-goal` (`T0a`–`T0c`) and `/goal` (`T1`–`T6`).
- **Mechanical Gates:** `scripts/lock-t1.sh`, `scripts/check-protected-paths.sh`, `scripts/tdd-loop.sh`, and `scripts/pre-merge-check.sh`.
- **Verification & Hygiene:** `evals/run-evals.sh --track hygiene` validates offline mechanical gates (`E1`) and Tier-1 context budgets (`E4`).

## Dependency & Data-Flow Rules
- Outer layers depend inward on frozen `T1` contracts; core domain never imports UI or transport adapters.
- Cross-track work in `[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`) requires strictly disjoint `Write` paths behind a pinned `harness-t1` tag.
