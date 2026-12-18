# Antigravity Workspace Rules (`.antigravity/rules.md`)
1. On `/draft-goal`, `/goal`, `/goal-lite`, or whenever `goals/GOAL-XXX/` exists, enter as `[ROLE: ORCHESTRATOR]` and read `docs/ACTIVE_STATE.md` + `goals/GOAL-XXX/progress.md` before writing code. Ad-hoc work is fine when idle, still respecting locks and pre-merge checks.
2. After `./scripts/lock-t1.sh` pins `harness-t1/GOAL-XXX`, never modify `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, or `docs/INVARIANTS.md` (`exit 2`).
3. Run scoped tests via `./scripts/tdd-loop.sh "<cmd>"`; on `exit 3` escalate to `.agents/skills/debugger-escalation/SKILL.md`.
4. At `T5`, verify every `[MANUAL]` UI item live and visually inspect every captured screenshot (and video frame) before passing; never trust exit codes alone.
5. One cohesive, buildable Conventional Commit per stage (`<type>(<scope>): <summary>`), per `.agents/skills/atomic-commits/SKILL.md`; `./scripts/check-atomic-commits.sh` must pass.
6. Run `.agents/skills/retrospective-learn/SKILL.md` at `T6` (after releasing the lock); after `SINGLE_AGENT` fixes only if a friction signal occurred. Always report `Retrospective Learn:`.
7. Every goal step (`T0`–`T6`) ends with an atomic commit and `./scripts/goal-sync.sh --push <STEP>`; start each step with `./scripts/goal-sync.sh --check` and never start on `exit 7` (fast-forward when behind; never force-push).
8. Never run irreversible destructive commands (`rm -rf` outside scratch/build dirs, DB drops, `git reset --hard` over uncommitted work, force-push to protected branches) without explicit human confirmation.
