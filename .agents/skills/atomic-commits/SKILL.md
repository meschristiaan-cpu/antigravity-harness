---
name: atomic-commits
description: Atomic commit rules for T1–T6 and SINGLE_AGENT work - one coherent, buildable Conventional Commit per unit, enforced by ./scripts/check-atomic-commits.sh (exit 4 on violation).
---

# Atomic Commits

`./scripts/check-atomic-commits.sh` enforces these rules and prints the fix on `exit 4`.

1. **One logical unit per commit:** one track, fix, refactor or closeout.
2. **Buildable at every commit**, except the `T1` Red contract commit made just before `lock-t1.sh`.
3. **Subject:** `<type>(<scope>): <imperative summary>`, 100 characters max. Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`, `perf`, `style`, `revert`.
4. **No scratch history** (`WIP`, `fixup!`, `squash!`, `tmp`, `checkpoint`) on `goal/GOAL-XXX` before `T5`.
5. **Never mix** harness files (`.agents/`, `.antigravity/`, `.claude/`, `scripts/`, `.github/`) with application source in one commit. Stay within `HARNESS_ATOMIC_MAX_FILES` (default 20); a justified mechanical change adds the trailer `Atomic-Exception: <reason>`.

Goal commits use the goal as scope at the ends: `test(GOAL-001): lock T1 billing contract` and `docs(GOAL-001): curate Tier-1 docs and close goal`.
