# Antigravity Workspace Rules (`.antigravity/rules.md`)
1. Always enter via `[ROLE: ORCHESTRATOR]` (`/goal` or `/draft-goal`). Never write code before checking `docs/ACTIVE_STATE.md` and `goals/GOAL-XXX/progress.md`.
2. Never modify frozen `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, or `docs/INVARIANTS.md` after `./scripts/lock-t1.sh` pins `harness-t1` (`exit 2`).
3. Run scoped tests via `./scripts/tdd-loop.sh "<cmd>"` and escalate `exit 3` circuit breakers to `.agents/skills/debugger-escalation/SKILL.md`.
4. At `T5`, use Antigravity's Browser Subagent to verify `[MANUAL]` items in `goals/GOAL-XXX/progress.md` and attach screenshots to the Walkthrough artifact.
