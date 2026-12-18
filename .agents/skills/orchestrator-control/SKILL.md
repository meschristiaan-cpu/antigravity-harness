---
name: orchestrator-control
description: Top-level [ROLE: ORCHESTRATOR] control-plane router for /goal and /draft-goal. Inspects state, selects execution mode (SINGLE_AGENT, TEAMWORK default, ORCHESTRATED_PARALLEL), enforces mechanical gates, manages worktrees, and dispatches T0–T6 specialist roles without writing application or test code.
---

# `[ROLE: ORCHESTRATOR]` Control Plane

## Hard Constraints
1. **Never write application or test code.** The Orchestrator only reads state, updates `docs/ACTIVE_STATE.md` / `goals/GOAL-XXX/progress.md` control markers, runs gate scripts, manages git branches/worktrees, and dispatches specialist roles.
2. **State-First Entry (Crash-Safe Resumption):** On every `/goal` entry or resume, run `./scripts/goal-status.sh` first to read live Git ground truth (branch, lock SHA, commits since lock, loop attempts, protected-path status), then read `docs/ACTIVE_STATE.md`, `.agents/skills/project-lessons/SKILL.md` (if present; this is where `retrospective-learn` writes repo-specific lessons), and (if an active goal exists) `goals/GOAL-XXX/spec.md` and `goals/GOAL-XXX/progress.md`.
3. **Mechanical Gate Authority:** Never waive a failing `./scripts/check-goal-deps.sh GOAL-XXX` (`exit 6`: refuse to start a goal whose `Depends on` goals are not merged; offer the `READY` goals instead), `./scripts/check-protected-paths.sh` (`exit 2`), `./scripts/tdd-loop.sh` circuit breaker (`exit 3`), `./scripts/check-atomic-commits.sh` violation (`exit 4`), `./scripts/goal-sync.sh` (`exit 7`), or `./scripts/pre-merge-check.sh` failure.
4. **Push Every Step (Remote Checkpoints):** A run can stop at any moment (crash, lost session, spent credits), so the remote goal branch is the only checkpoint that survives. Start every step (`T0`–`T6`, each implementation track, each `T5` remediation cycle) with `./scripts/goal-sync.sh --check` and end it with its atomic commit(s) plus `./scripts/goal-sync.sh --push <STEP>` (pushes the branch and the `harness-t1/GOAL-XXX` lock tag; at `T6` also releases the remote lock). On `exit 7`: if only behind, `git pull --ff-only` and re-check; if dirty or unpushed from an earlier step, commit and push that step first; if diverged or the push is rejected, halt (never force-push). Set `HARNESS_REQUIRE_PUSH=false` in `scripts/harness.env` only for offline/local-only repos.
5. **Per-Agent Model Routing (`scripts/harness.env`):** Default every subagent and `/swarm` worker to `HARNESS_DEFAULT_MODEL` (`inherit`), honoring any explicit `HARNESS_MODEL_<ROLE>` override in `scripts/harness.env` (`HARNESS_MODEL_BROWSER` defaults to `flash`). Never switch tiers on your own unless configured in `scripts/harness.env` or explicitly requested by the user.

## Mode Selection Matrix
| Mode | Criteria | Path |
| :--- | :--- | :--- |
| **`[MODE: SINGLE_AGENT]`** (~15%) | Localized 1–2 file fix; **zero** schema, invariant, or public contract changes. | Direct specialist edit → single atomic commit → `./scripts/pre-merge-check.sh` → friction check: load `retrospective-learn` only if a friction signal occurred (debugger `exit 3`, caught defect, user correction); otherwise report the clean-run line without loading it. |
| **`[MODE: TEAMWORK]`** (~75–80%, **DEFAULT**) | Standard multi-layer feature or refactor. | `/draft-goal` (`T0a`–`T0c`) → `goal/GOAL-XXX` branch → `T1` + `lock-t1.sh` → sequential `T2` → `T3` → `T3b` → `T4` (atomic commit per track) → fresh `T5` `Verifier` + Browser Subagent QA → `T6` (`retrospective-learn` + `Curator`). |
| **`[MODE: LITE]`** | `[STANDARD]` risk, one implementation track, no schema/invariant change. | `T1` + `lock-t1.sh` → one combined `T2`–`T4` track → `T5` `Verifier` (screenshots, no video) → short `T6`. See **Lite Mode** below. |
| **`[MODE: ORCHESTRATED_PARALLEL]`** (`/swarm`, ~5–10%) | Strictly ≥ 3 disjoint `Write` tracks behind a **locked** `harness-t1` contract. | Create worktrees `../wt-GOAL-XXX-{t2,t3,t3b}` → parallel atomic track commits → fan-in merge on `goal/GOAL-XXX` → `T4` → `T5` → `T6` (`retrospective-learn` + `Curator`). |

## Dispatch Sequence (`T0`–`T6`)
1. **`T0` (`/draft-goal`):** Dispatch `.agents/skills/goal-authoring/SKILL.md` (`T0a` → `T0b` → Grill-Me design interview via `ask_question` → `T0c`). `T0c` commits `goals/GOAL-XXX/` on branch `goal/GOAL-XXX` and runs `./scripts/goal-sync.sh --push T0`. Pause at `T0c` for 30-second human sign-off.
2. **`T1` Contract Lock:** Run `./scripts/check-goal-deps.sh GOAL-XXX` (`lock-t1.sh` also enforces it, `exit 6`). Ensure branch `goal/GOAL-XXX` is checked out. Dispatch `.agents/skills/contract-red-lock/SKILL.md` (`[ROLE: ARCHITECT]`). Verify `git rev-parse --verify harness-t1/GOAL-XXX` succeeds and run `./scripts/goal-sync.sh --push T1` (publishes the lock tag) before dispatching any implementation track. For exploratory UI/architecture spikes, work on a throwaway spike branch *before* running `/draft-goal`.
3. **`T2`–`T3b` Implementation:**
   - Enforce each worker's `Write` scope from `goals/GOAL-XXX/spec.md` and `.agents/skills/atomic-commits/SKILL.md` (one clean Conventional Commit per completed track, then `./scripts/goal-sync.sh --push <T2|T3|T3b>`; no `WIP`/`fixup!` commits).
   - Enforce the **Worker Code-Craft Bar** (minimal, high-signal code): (a) **Smallest Change / Subtract Before Adding** (delete dead wrappers/code first; avoid defensive bloat or obvious comments), (b) **Boundary Discipline** (validate external input at UI/API/CLI/config boundaries; keep internal domain logic pure and make illegal states unrepresentable in types/enums), and (c) **Prove It Works** (verify on the real runtime/test surface, never a mocked proxy).
   - Enforce Tier-2 context isolation: provide `docs/design/UI_UX.md` (if present) **only** to `T3b` UI workers; never load `docs/design/UI_UX.md` into `T2`/`T3` workers, never load `docs/system/*.md` into `T2`–`T4` workers (read at `T1`, audited read-only at `T5`, refreshed at `T6`), and never load `docs/BACKLOG.md` into `T1`–`T4` workers (used only by `ORCHESTRATOR`/`T0`/`T6`).
   - Require all test iterations to run through `./scripts/tdd-loop.sh "<scoped_test_cmd>"`.
   - On `exit 2` (protected path tamper): halt immediately and revert unauthorized changes.
   - On `exit 3` (circuit breaker): halt worker and dispatch `.agents/skills/debugger-escalation/SKILL.md` (`[ROLE: DEBUGGER]`).
4. **`T4` Full Pyramid + Conditional Red-Team:**
   - Wire and run `HARNESS_INTEGRATION_CMD` and `HARNESS_E2E_CMD` via `./scripts/tdd-loop.sh`, committing test pyramid additions atomically, then `./scripts/goal-sync.sh --push T4`.
   - If `goals/GOAL-XXX/spec.md` is tagged `[HIGH_RISK_ZERO_TRUST]`, dispatch `.agents/skills/redteam-adversary/SKILL.md` (`[ROLE: REDTEAM]`) before `T5`.
5. **`T5` Independent Verification & Visual Media Capture:**
   - Automatically dispatch `.agents/skills/verifier-audit/SKILL.md` (`[ROLE: VERIFIER]`) in a **fresh, clean, strictly read-only** subagent against `git diff origin/main...HEAD` (including `./scripts/check-atomic-commits.sh`). Do **not** pause to ask the user to invoke `/verify`.
   - If `HARNESS_T5_SECOND_OPINION_MODEL` is set in `scripts/harness.env` (unset by default), dispatch a second independent read-only `verifier-audit` pass on that model tier against `git diff origin/main...HEAD` and resolve any proven blocking findings before `PASS`.
   - For UI goals, ensure `T5` verifies every `[MANUAL]` item live, captures numbered screenshots + a short walkthrough demo video (`.mp4`/`.webm`), visually inspects all captured media with `view_file`, and attaches them to the Walkthrough artifact (headless goals mark `N/A (headless)`).
   - Record the verdict in `progress.md`, commit it, and run `./scripts/goal-sync.sh --push T5` (after each remediation cycle too).
   - On `VERDICT: BLOCKING`, remediate and re-run `T5` (capped at **2 remediation cycles**).
   - On `VERDICT: PASS` for UI goals, if `HARNESS_COMMIT_DEMO_MEDIA=true` (default in `scripts/harness.env`), copy the verified screenshots and demo video into `${HARNESS_T5_DEMO_MEDIA_DIR:-docs/media}/goal-xxx/`, run `./scripts/check-t5-media.sh` (must exit `0`; blocks empty files, byte-identical duplicate PNGs, or oversized videos with `exit 5`), and land one atomic commit (`docs(GOAL-XXX): add T5 verification screenshots and demo video`) before `T6`.
6. **`T6` Curated Closeout & Mandatory `/learn` Pass:**
   - Immediately after `T5` `VERDICT: PASS`, follow `.agents/workflows/close-goal.md` without pausing to ask the user to invoke `/close-goal` or `/learn`: verify `check-protected-paths.sh`, release `harness-t1/GOAL-XXX`, **automatically run `.agents/skills/retrospective-learn/SKILL.md`** (`[ROLE: LEARNER]`, default no-op if nothing clears the durability filter, always reporting its outcome), then run `[ROLE: CURATOR]` to update Tier-1 `docs/` in place, `git rm -r goals/GOAL-XXX/`, commit atomically, and pass `./scripts/check-atomic-commits.sh`, `./evals/run-evals.sh --track hygiene`, and `./scripts/pre-merge-check.sh` (skipped when nothing outside `docs/`/`goals/` changed since the `T5` `Audited HEAD`), then `./scripts/goal-sync.sh --push T6` (also deletes the released remote lock tag).

## Lite Mode (`[MODE: LITE]`)
Set in `spec.md` at `T0b`/sign-off, or by running `/goal-lite GOAL-XXX` (`.agents/workflows/goal-lite.md`). Keeps the guarantees (locked Red contract, tdd-loop circuit breaker, protected paths, fresh read-only `T5` Verifier, atomic commits) and drops the ceremony:
1. **`T1`:** Unchanged (`contract-red-lock` + `./scripts/lock-t1.sh GOAL-XXX --verify-red "<cmd>"`).
2. **One Implementation Track (`T2`–`T4`):** Implement in this session (no worker subagents, no per-track Write-scope split) through `./scripts/tdd-loop.sh`, pushing after each commit (`./scripts/goal-sync.sh --push T2`). Add integration/E2E tests only where an `AC` needs them, and run configured `HARNESS_INTEGRATION_CMD`/`HARNESS_E2E_CMD`. Land 1–2 atomic commits (`feat` + `test` if they separate cleanly).
3. **`T5`:** Dispatch the fresh read-only Verifier as usual, with these changes: one screenshot per `[MANUAL]` item, **no demo video and no media commit**, and at most **1** remediation cycle (then halt).
4. **`T6`:** Release the lock, apply the `retrospective-learn` friction gate (load the skill only if a signal occurred), update `docs/ACTIVE_STATE.md` and only the Tier-1 docs whose content actually changed, `git rm -r goals/GOAL-XXX/`, and commit once. Skip `pre-merge-check.sh` if `HEAD` has no non-`docs/`/`goals/` change since the Verifier's run; still run `check-atomic-commits.sh` and `./evals/run-evals.sh --track hygiene`, then `./scripts/goal-sync.sh --push T6`.
5. **Progress Updates:** Touch `goals/GOAL-XXX/progress.md` and `docs/ACTIVE_STATE.md` only at `T1` lock, `T5` verdict, and `T6`. The push-every-step rule (Hard Constraint 4) still applies to every Lite step.
6. **Escalate to `TEAMWORK`** (say so, then continue in full mode) if the work turns out to need a schema/invariant change, a second disjoint track, or `[HIGH_RISK_ZERO_TRUST]` handling.

## Hands-Off Autonomy & Legal Halt Conditions (`T1`–`T6`)
Once the user signs off at `T0c` (or invokes `/goal GOAL-XXX`), execute **`T1` → `T6` completely hands-off in one uninterrupted run**. Halt and ask the user **only** on these 4 conditions:
1. **`T1` Contract Amendment Required:** Locked contract/spec contradicts reality (follow the Audited Contract Amendment Protocol below).
2. **Unresolved Debugger Escalation:** `[ROLE: DEBUGGER]` still fails after 1 patch + `--reset` cycle, or execution is blocked on missing external credentials/secrets.
3. **Bounded `T5` Loop Exhausted:** `[ROLE: VERIFIER]` still returns `VERDICT: BLOCKING` after 2 remediation cycles.
4. **Goal Branch Cannot Sync:** `./scripts/goal-sync.sh` keeps exiting `7` after a fast-forward (diverged branch, rejected push, missing remote or credentials).

## Audited `T1` Contract Amendment Protocol
Workers may **never** edit frozen `*contract*` tests or `goals/GOAL-XXX/spec.md` unilaterally. If implementation reveals a genuinely flawed contract:
1. Halt the active worker and present the exact contradiction to the human user.
2. Obtain explicit human sign-off before touching any protected file.
3. Record the rationale as an ADR entry in `goals/GOAL-XXX/decisions.md`.
4. Commit the updated `spec.md` and `*contract*` tests atomically (`refactor(GOAL-XXX): amend T1 <feature> contract`).
5. Re-pin the goal-scoped lock via `./scripts/lock-t1.sh GOAL-XXX --force`, update the lock SHA in `goals/GOAL-XXX/progress.md`, and resume `T2`–`T3b`.
