# Antigravity Workspace Rules (`.antigravity/rules.md`)
1. Always enter via `[ROLE: ORCHESTRATOR]` (`/goal` or `/draft-goal`). Never write code before checking `docs/ACTIVE_STATE.md` and `goals/GOAL-XXX/progress.md`.
2. Never modify frozen `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, or `docs/INVARIANTS.md` after `./scripts/lock-t1.sh` pins `harness-t1` (`exit 2`).
3. Run scoped tests via `./scripts/tdd-loop.sh "<cmd>"` and escalate `exit 3` circuit breakers to `.agents/skills/debugger-escalation/SKILL.md`.
4. At `T5`, verify every `[MANUAL]` item in `goals/GOAL-XXX/progress.md` live via the Browser Subagent and visually inspect every captured screenshot with `view_file` before passing—never trust script exit codes alone or accept unintended validation errors, identical before/after frames, or clipped primary actions.
5. Land one cohesive, buildable atomic commit per stage (`T1`–`T6`) using Conventional Commits (`<type>(<scope>): <summary>`), following `.agents/skills/atomic-commits/SKILL.md` and passing `./scripts/check-atomic-commits.sh` (`exit 4` on violation).
6. At `T6` closeout (after releasing `harness-t1/GOAL-XXX`) and after `[MODE: SINGLE_AGENT]` fixes, automatically run `.agents/skills/retrospective-learn/SKILL.md` without waiting for `/learn` and always report `Retrospective Learn:` in the final summary.
