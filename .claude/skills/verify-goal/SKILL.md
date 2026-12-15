---
name: verify-goal
description: Run T5 fresh clean-context read-only diff audit plus live UI verification of [MANUAL] QA items (named /verify-goal to avoid shadowing Claude Code's bundled /verify skill).
disable-model-invocation: true
---

Read and follow `.agents/workflows/verify.md` and `.agents/skills/verifier-audit/SKILL.md` verbatim (preferring the read-only `.claude/agents/verifier.md` subagent), applying the Claude Code tool mapping in `CLAUDE.md`.

Arguments: `$ARGUMENTS`
