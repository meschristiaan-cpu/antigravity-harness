---
name: run-goal
description: Top-level [ROLE: ORCHESTRATOR] entrypoint for executing a drafted goal (GOAL-XXX) or routing a localized 1-2 file fix (named /run-goal to avoid shadowing Claude Code's native /goal command). Picks LITE or TEAMWORK from the spec. Use for /run-goal or when asked in words to run, execute or continue a GOAL-XXX.
---

Read and follow `.agents/workflows/goal.md` and `.agents/skills/orchestrator-control/SKILL.md` verbatim, applying the Claude Code tool mapping in `CLAUDE.md`.

Arguments: `$ARGUMENTS`
