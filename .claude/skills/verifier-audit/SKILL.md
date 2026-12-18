---
name: verifier-audit
description: T5 [ROLE: VERIFIER] fresh clean-context, strictly read-only audit of git diff origin/main...HEAD combined with live verification of [MANUAL] items in progress.md.
disable-model-invocation: true
---

Read and follow `.agents/skills/verifier-audit/SKILL.md` verbatim (preferring the read-only `.claude/agents/verifier.md` subagent), applying the Claude Code tool mapping in `CLAUDE.md`.

Arguments: `$ARGUMENTS`
