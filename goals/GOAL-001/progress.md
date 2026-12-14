# Goal Progress: `GOAL-001`

- **Current Phase:** `T1` (`[ROLE: ARCHITECT]` — Red contract lock in progress)
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Branch:** `goal/GOAL-001`
- **T1 Lock Commit (`harness-t1/GOAL-001`):** _(Pending `lock-t1.sh`)_

## Stage Checklist
- [x] `T0a` `[ROLE: DECOMPOSER]` — Non-goals checked, 7-goal vertical queue sliced, `Tenant -> Company -> Client -> Site` confirmed, `AC-1..AC-11` defined
- [x] `T0b` `[ROLE: EXPLORER]` — Codebase read-only discovery & `[MODE: TEAMWORK]` selected
- [x] `T0c` `[ROLE: PLANNER]` — Goal artifacts authored & user sign-off received
- [ ] `T1` `[ROLE: ARCHITECT]` — Interfaces + Red `tests/identity_contract.rs` committed atomically & `lock-t1.sh GOAL-001 --verify-red` run
- [ ] `T2` Domain implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3` API/persistence implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T3b` UI/client implementation green via `./scripts/tdd-loop.sh` & committed atomically
- [ ] `T4` Full test pyramid (`cargo test` + `npx playwright test`) + `[ROLE: REDTEAM]` (`[HIGH_RISK_ZERO_TRUST]`) green & committed atomically
- [ ] `T5` `[ROLE: VERIFIER]` fresh read-only diff + atomic commit audit (`./scripts/check-atomic-commits.sh`) + Browser Subagent QA (screenshots + demo video inspected via `view_file`, persisted to `docs/media/goal-001/`) passed
- [ ] `T6` `[ROLE: LEARNER]` automatic `retrospective-learn` pass + `[ROLE: CURATOR]` Tier-1 docs updated, ADRs promoted, `goals/GOAL-001/` removed & committed atomically

## `[MANUAL]` Browser Subagent & Live QA Checklist (`T5`)
- [ ] `[MANUAL]` **Tenant + Initial Company Signup & Dashboard (`1280×800`):** Visit `/register`, test invalid KvK/BTW-id inline Dutch validation feedback, then register a valid Dutch cleaning group + initial company and verify redirect to `/dashboard` displaying tenant name, active company count, `Europe/Amsterdam`, and `Beheerder` navigation (`Bedrijven`, `Teambeheer`).
- [ ] `[MANUAL]` **Multi-Entity Company Management & Last-Company Guard (`1280×800`):** On `/companies`, confirm archiving the sole active company shows a clear Dutch error without archiving, add a second `Company` legal entity (separate KvK/BTW/IBAN), then soft-archive the second company and verify archived badge persists.
- [ ] `[MANUAL]` **Team Provisioning, Last-Admin Guard & Deactivation (`1280×800`):** On `/team`, create a `Planner` and a `Schoonmaker`, confirm self-deactivation as sole `Beheerder` shows a Dutch error, then deactivate the `Planner` and verify deactivated state persists.
- [ ] `[MANUAL]` **Role-Gated Login & Phone-First Cleaner View (`390×844`):** Log out, verify deactivated `Planner` is blocked at `/login`, then log in as `Schoonmaker` on `390×844` mobile viewport and confirm clean phone-first Dutch UI without `Bedrijven`/`Teambeheer` links and zero horizontal overflow or console errors.
- [ ] `[MANUAL]` **Visual Evidence:** Capture numbered screenshots + short `.mp4`/`.webm` walkthrough video, inspect every artifact via `view_file`, attach to Walkthrough, and persist verified media to `docs/media/goal-001/` passing `./scripts/check-t5-media.sh`.

## Escalation & Debugger Log
- _(None)_
