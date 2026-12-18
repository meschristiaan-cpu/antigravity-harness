---
description: Top-level [ROLE: ORCHESTRATOR] entrypoint for executing a drafted goal (GOAL-XXX) or routing a localized 1-2 file fix.
---

# `/goal`: Execute a Goal

1. Load `.agents/skills/orchestrator-control/SKILL.md` as `[ROLE: ORCHESTRATOR]` and do its state-first entry (Hard Constraint 2).
2. Route the request:
   - **`GOAL-XXX`:** confirm `T0c` sign-off in `progress.md`, run `git fetch` + `./scripts/check-goal-deps.sh GOAL-XXX` (`exit 6`: refuse, name the unmerged goals, list the `READY` ones), then run the mode declared in `spec.md` hands-off from the card its `Next:` line names (`stages/T1.md` for a new goal; `stages/lite.md` for `LITE`).
   - **1–2 file fix, no schema, invariant or contract change:** `SINGLE_AGENT` row of the mode table.
   - **Vague or underspecified idea:** redirect to `/draft-goal` (`.agents/workflows/draft-goal.md`).
3. Keep `docs/ACTIVE_STATE.md` (40 lines max) and `progress.md` in sync at stage boundaries.
