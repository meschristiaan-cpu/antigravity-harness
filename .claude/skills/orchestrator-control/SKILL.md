---
name: orchestrator-control
description: Top-level [ROLE: ORCHESTRATOR] control-plane router for /goal and /draft-goal. Inspects state, selects execution mode (SINGLE_AGENT, TEAMWORK default, ORCHESTRATED_PARALLEL), enforces mechanical gates, and dispatches T0-T6 specialist roles.
disable-model-invocation: true
---

Read and follow `.agents/skills/orchestrator-control/SKILL.md` verbatim, applying the Claude Code tool mapping in `CLAUDE.md`.

Arguments: `$ARGUMENTS`
