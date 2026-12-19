# Antigravity Workspace Rules (`.antigravity/rules.md`)
1. On `/draft-goal`, `/goal`, `/goal-lite`, or whenever `goals/GOAL-XXX/` exists, enter as `[ROLE: ORCHESTRATOR]` via `.agents/skills/orchestrator-control/SKILL.md` before writing code. Ad-hoc work is fine when idle, still respecting locks and pre-merge checks.
2. After `./scripts/lock-t1.sh` commits `goals/GOAL-XXX/t1.lock`, never modify `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, or `docs/INVARIANTS.md` (`exit 2`).
3. Run scoped tests via `./scripts/tdd-loop.sh "<cmd>"`; on `exit 3` escalate to `.agents/skills/debugger-escalation/SKILL.md`.
4. At `T5`, verify every `[MANUAL]` UI item live and look at every captured screenshot (and video frame) before passing; never trust exit codes alone.
5. One cohesive, buildable Conventional Commit per stage (`<type>(<scope>): <summary>`); `./scripts/check-atomic-commits.sh` must pass.
6. Run `.agents/skills/retrospective-learn/SKILL.md` at `T6` (after releasing the lock), and after `SINGLE_AGENT` fixes only on a friction signal. Always report `Retrospective Learn:`.
7. Start every goal step with `./scripts/goal-sync.sh --check` and end it with `./scripts/goal-sync.sh --push <STEP>`; never force-push.
8. Never run irreversible destructive commands (`rm -rf` outside scratch/build dirs, DB drops, `git reset --hard` over uncommitted work, force-push to protected branches) without explicit human confirmation.
