# Goal Progress: `GOAL-001`

- **Current Phase:** `T0c` (Drafted — awaiting 30-second human sign-off)
- **Execution Mode:** `[MODE: TEAMWORK]` (`[HIGH_RISK_ZERO_TRUST]`)
- **Branch:** `goal/GOAL-001`
- **T1 Lock Commit (`harness-t1`):** _(Pending `lock-t1.sh`)_

## Stage Checklist
- [x] `T0a` `[ROLE: DECOMPOSER]` — Non-goals checked, sliced, candidate `AC-1..N` & open branches defined
- [x] `T0b` `[ROLE: EXPLORER]` — Codebase read-only discovery, mode selected & Grill-Me design interview resolved (`ask_question`)
- [ ] `T0c` `[ROLE: PLANNER]` — Goal artifacts + Grill-Me decisions authored & user sign-off received
- [ ] `T1` `[ROLE: ARCHITECT]` — Interfaces + Red `*contract*` tests committed atomically & `lock-t1.sh` run
- [ ] `T2` Domain implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3` API/persistence implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3b` UI/client implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T4` Full test pyramid (`cargo test` + `tests/kanban_redteam.rs` + `./scripts/pre-merge-check.sh`) green & committed atomically (`[ROLE: REDTEAM]` required for `[HIGH_RISK_ZERO_TRUST]`)
- [ ] `T5` `[ROLE: VERIFIER]` fresh read-only diff + atomic commit audit (`./scripts/check-atomic-commits.sh`) + Browser Subagent QA (screenshots + demo video inspected via `view_file`, persisted to `docs/media/goal-001/`) passed
- [ ] `T6` `[ROLE: LEARNER]` automatic `retrospective-learn` pass + `[ROLE: CURATOR]` Tier-1 docs updated, ADRs promoted, `goals/GOAL-001/` removed & committed atomically

## `[MANUAL]` Browser Subagent & Live QA Checklist (`T5`)
- [ ] `[MANUAL]` Auth & Guest Guard Flow: Visit `/` (verify public `Welcome` with Login/Register), navigate to `/boards` while logged out (verify redirect to `/login`), register a new user at `/register`, observe empty `/boards` state with primary CTA, log out, and log back in at `/login`.
- [ ] `[MANUAL]` Boards & Columns Flow: Create a board (verify auto-seeded `To Do`, `In Progress`, `Done` columns with `0` count badges), add a custom column, rename a column, create a second board, and switch cleanly between boards via the board switcher.
- [ ] `[MANUAL]` Cards, Validation, Moves & Cascade Delete Flow: Submit an empty card quick-add form (verify inline validation error), create and edit cards (title + description), move cards across columns and reorder within a column using accessible UI controls (reload page to verify SQLite persistence), delete a non-empty column via the confirmation modal (verify cards cascade-delete and remaining columns re-compact), and capture numbered screenshots + short `.mp4`/`.webm` walkthrough video inspected via `view_file` and persisted to `docs/media/goal-001/`.

## Escalation & Debugger Log
- _(Record any `exit 3` circuit-breaker escalations, root causes, and `--reset` resolutions here.)_
