---
name: orchestrator-control
description: Top-level [ROLE: ORCHESTRATOR] control plane for /goal, /goal-lite and /draft-goal. Reads state, picks the execution mode, enforces the gates, and loads one stage card at a time to dispatch T0–T6 without writing application or test code.
---

# Orchestrator Control Plane

This file is the core. Each stage has its own card in `stages/`; read a card only when that stage starts.

## Hard Constraints
1. **Never write application or test code.** The orchestrator reads state, updates `docs/ACTIVE_STATE.md` and `goals/GOAL-XXX/progress.md`, runs gates, manages branches and worktrees, and dispatches roles. (Exception: `[MODE: LITE]` implements in-session, see `stages/lite.md`.)
2. **State first (entry and every resume):** run `./scripts/goal-sync.sh --check`, then `./scripts/goal-status.sh`. Then read `docs/ACTIVE_STATE.md`, `.agents/skills/project-lessons/SKILL.md` (if present), and for an active goal `goals/GOAL-XXX/spec.md` + `progress.md`. The `Next:` line in `progress.md` names the stage card to resume with; read only that card.
3. **Gates are the authority.** Never waive a failing gate. Each gate prints its own fix on failure; follow it. Exit codes: `2` protected path (halt, revert), `3` circuit breaker (dispatch `debugger-escalation`), `4` atomic commits (split or clean history), `5` T5 media, `6` unmerged `Depends on` goals (refuse to start, offer the `READY` goals), `7` goal branch not in sync. `pre-merge-check.sh` fails closed until `scripts/harness.env` is configured.
4. **Push every step.** The remote goal branch is the only checkpoint that survives a stopped run. Every step (`T0`–`T6`, each track, each `T5` cycle) starts with `./scripts/goal-sync.sh --check` and ends with its atomic commit(s), `./scripts/goal-sync.sh --push <STEP>`, and an updated `Next:` line in `progress.md`. Never force-push. `HARNESS_REQUIRE_PUSH=false` is only for local-only repos.
5. **Model routing:** subagents and workers use `HARNESS_DEFAULT_MODEL` (`inherit`) unless `scripts/harness.env` sets `HARNESS_MODEL_<ROLE>` (`HARNESS_MODEL_BROWSER` defaults to `flash`). Never switch tiers otherwise unless the user asks.

## Modes
| Mode | When | Path |
| :--- | :--- | :--- |
| `SINGLE_AGENT` | 1–2 file fix, no schema, invariant or public contract change | Direct edit → one atomic commit → `./scripts/pre-merge-check.sh` → load `retrospective-learn` only on a friction signal (debugger `exit 3`, caught defect, user correction), else report the clean-run line |
| `TEAMWORK` (default) | Multi-layer feature or refactor | `T1` → `T2` → `T3` → `T3b` → `T4` → fresh `T5` Verifier → `T6` |
| `LITE` | `[STANDARD]` risk, one track, no schema or invariant change | `T1` → one `T2`–`T4` track → `T5` (screenshots, no video) → short `T6` |
| `ORCHESTRATED_PARALLEL` (`/swarm`) | 3 or more strictly disjoint `Write` tracks behind a locked `T1` | `T1` → parallel worktree tracks → fan-in → `T4` → `T5` → `T6` |

## Stage Cards
| Stage | Card |
| :--- | :--- |
| `T0` draft | `.agents/workflows/draft-goal.md` (pause at `T0c` for sign-off) |
| `T1` contract lock | `stages/T1.md` |
| `T2`–`T4` implementation | `stages/T2-T4.md` (`ORCHESTRATED_PARALLEL`: `.agents/workflows/swarm.md`) |
| `T5` verification | `stages/T5.md` |
| `T6` closeout | `.agents/workflows/close-goal.md` |
| `LITE` (all stages) | `stages/lite.md` |
| Contract amendment | `stages/amendment.md` |

## Hands-Off Run and Halt Conditions
After `T0c` sign-off (or `/goal GOAL-XXX`), run `T1` → `T6` in one go without asking the user to type `/verify`, `/close-goal` or `/learn`. Halt and ask only when:
1. The locked contract or spec contradicts reality (`stages/amendment.md`).
2. `debugger-escalation` still fails after 1 patch + `--reset` cycle, or the run needs missing credentials or secrets.
3. `T5` still returns `VERDICT: BLOCKING` after the allowed remediation cycles (2, or 1 in `LITE`).
4. `goal-sync.sh` keeps exiting `7` after a fast-forward (diverged, rejected push, no remote or credentials).
