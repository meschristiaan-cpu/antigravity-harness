---
name: debugger-escalation
description: Conditional [ROLE: DEBUGGER] skill invoked when ./scripts/tdd-loop.sh hits its retry cap (exit 3). Attacks the shared premise, applies a minimal in-scope patch, proves it, resets via --reset, and logs root cause.
disable-model-invocation: true
---

Read and follow `.agents/skills/debugger-escalation/SKILL.md` verbatim, applying the Claude Code tool mapping in `CLAUDE.md`.

Arguments: `$ARGUMENTS`
