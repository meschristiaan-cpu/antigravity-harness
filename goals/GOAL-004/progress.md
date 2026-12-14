# Goal Progress: `GOAL-004`

- **Current Phase:** `T0c` (Drafted — awaiting 30-second human sign-off)
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Branch:** `goal/GOAL-004`
- **T1 Lock Commit (`harness-t1`):** _(Pending `lock-t1.sh`)_

## Stage Checklist
- [x] `T0a` `[ROLE: DECOMPOSER]` — Multi-epic sliced (`GOAL-004` -> `GOAL-005` -> `GOAL-006`), Ambiguity Gate passed, `AC-1..5` defined
- [x] `T0b` `[ROLE: EXPLORER]` — Codebase read-only discovery & mode selected
- [x] `T0c` `[ROLE: PLANNER]` — Goal artifacts authored & awaiting `/goal GOAL-004`
- [ ] `T1` `[ROLE: ARCHITECT]` — Interfaces + Red `*contract*` tests committed atomically & `lock-t1.sh` run
- [ ] `T2` Domain implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3` Persistence/migration/seeder implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3b` Filament UI implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T4` Full test pyramid (`HARNESS_TEST_CMD` + `HARNESS_E2E_CMD`) green & committed atomically
- [ ] `T5` `[ROLE: VERIFIER]` fresh read-only diff + atomic commit audit + Browser Subagent QA
- [ ] `T6` `[ROLE: CURATOR]` Tier-1/Tier-2 docs updated, ADRs promoted, `goals/GOAL-004/` removed & committed atomically

## `[MANUAL]` Browser Subagent & Live QA Checklist (`T5`)
- [ ] `[MANUAL]` Log into `/admin`, verify `Cleaning Objects` and `Assets` resources render seeded records per `Site`, and transition an asset's condition (`Flag Maintenance` -> `Mark Operational`).
- [ ] `[MANUAL]` Open `/admin/shifts/create`, select a `Site`, verify `Cleaning Object` options filter to that site, and save a shift linked to a cleaning object.

## Escalation & Debugger Log
- _(None)_
