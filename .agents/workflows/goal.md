---
description: Top-level [ROLE: ORCHESTRATOR] entrypoint for executing a drafted goal (GOAL-XXX) or routing a localized 1-2 file fix.
---

# `/goal`: Execute a Goal

1. Load `.agents/skills/orchestrator-control/SKILL.md` as `[ROLE: ORCHESTRATOR]` and do its state-first entry (`./scripts/preflight.sh GOAL-XXX`; `exit 6`: refuse, name the unmerged goals, list the `READY` ones).
2. Route the request:
   - **`GOAL-XXX`:** confirm `T0c` sign-off in `progress.md`, then pick the mode yourself, so the user never has to: the user asked for LITE (`/goal-lite`, or words like "using goal-lite") → `goal-lite.md`; else the mode in `spec.md`; else `LITE` when it qualifies (`[STANDARD]` risk, one track, no schema or invariant change), otherwise `TEAMWORK`. Say which mode and why in one line, then run hands-off from the card the `Next:` line names.
   - **1–2 file fix, no schema, invariant or contract change:** `SINGLE_AGENT` row of the mode table.
   - **Vague or underspecified idea:** redirect to `/draft-goal` (`.agents/workflows/draft-goal.md`).
3. Keep `docs/ACTIVE_STATE.md` (40 lines max) and `progress.md` in sync at stage boundaries.
