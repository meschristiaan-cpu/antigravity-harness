# Goal Progress: `GOAL-XXX`

- **Current Phase:** `T0c` (Drafted — awaiting 30-second human sign-off)
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Branch:** `goal/GOAL-XXX`
- **T1 Lock Commit (`harness-t1`):** _(Pending `lock-t1.sh`)_
- **Next:** T1 _(stage card in `.agents/skills/orchestrator-control/stages/`; update at every `goal-sync.sh --push`)_

## Stage Checklist
- [ ] `T0a` `[ROLE: DECOMPOSER]` — Non-goals checked, sliced, candidate `AC-1..N` & open branches defined
- [ ] `T0b` `[ROLE: EXPLORER]` — Codebase read-only discovery, mode selected & Grill-Me design interview resolved (`ask_question`)
- [ ] `T0c` `[ROLE: PLANNER]` — Goal artifacts + Grill-Me decisions authored & user sign-off received
- [ ] `T1` `[ROLE: ARCHITECT]` — Interfaces + Red `*contract*` tests committed atomically & `lock-t1.sh` run
- [ ] `T2` Domain implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3` API/persistence implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3b` UI/client implementation green via `./scripts/tdd-loop.sh` & committed atomically *(N/A if headless)*
- [ ] `T4` Full test pyramid (`HARNESS_INTEGRATION_CMD` + `HARNESS_E2E_CMD`) green & committed atomically *(+ `[ROLE: REDTEAM]` if `[HIGH_RISK_ZERO_TRUST]`)*
- [ ] `T5` `[ROLE: VERIFIER]` fresh read-only diff + atomic commit audit (`./scripts/check-atomic-commits.sh`) + Browser Subagent QA (screenshots + demo video inspected via `view_file`, persisted to `docs/media/goal-xxx/` if UI) passed
- [ ] `T6` `[ROLE: LEARNER]` automatic `retrospective-learn` pass + `[ROLE: CURATOR]` Tier-1 docs updated, ADRs promoted, `goals/GOAL-XXX/` removed & committed atomically

## `[MANUAL]` Browser Subagent & Live QA Checklist (`T5`)
- [ ] `[MANUAL]` _(Describe interactive user flow, expected visual/DOM state, and target URL/route; capture numbered screenshots + short `.mp4`/`.webm` demo video, inspect all media with `view_file`, attach to Walkthrough artifact, and persist to `docs/media/goal-xxx/` — or mark `N/A (headless)` for CLI-only goals.)_

## Escalation & Debugger Log
- _(Record any `exit 3` circuit-breaker escalations, root causes, and `--reset` resolutions here.)_
