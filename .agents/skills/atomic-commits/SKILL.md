---
name: atomic-commits
description: Enforces atomic commit discipline across T1–T6 and SINGLE_AGENT work. Ensures every commit represents one coherent, reviewable, buildable unit using Conventional Commits (<type>(<scope>): <summary>), cleanly separates refactors/features/tests/docs/harness changes, and passes ./scripts/check-atomic-commits.sh (exit 0; blocks violations with exit 4).
---

# Atomic Commit Discipline (`atomic-commits`)

## Core Principles
1. **One Logical Unit Per Commit:** Each commit delivers exactly one cohesive change (a single track milestone, bug fix, refactor, or closeout). Never bundle unrelated refactors, formatting sweeps, docs, or harness edits with feature logic.
2. **Buildable & Revertible at Every Commit:** Every commit leaves the repository compiling and tests passing—with the sole explicit exception of the `T1` Red contract lock (`test(<GOAL-ID>): lock T1 contract ...`) committed immediately before `./scripts/lock-t1.sh`.
3. **Conventional Commit Format:**
   - Subject: `<type>(<scope>): <imperative summary>` (or `<type>: <summary>`), strictly `<= 100` characters.
   - Allowed types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`, `perf`, `style`, `revert`.
   - Body (optional): explain *why* rather than restating *what*.
4. **Zero Scratch History on Merge:** No `WIP`, `fixup!`, `squash!`, `tmp`, or `checkpoint` commits may remain on `goal/GOAL-XXX` prior to `/verify` (`T5`) or PR merge.
5. **Bounded Scope & Separation of Concerns:**
   - Never mix harness control-plane files (`.agents/`, `.antigravity/`, `scripts/`, `.github/`) with application source (`src/`, `app/`, `lib/`, `pkg/`, `cmd/`, `frontend/`, `backend/`) in the same commit.
   - Keep commits within `HARNESS_ATOMIC_MAX_FILES` (default `20` non-lockfile files). For justified mechanical changes (e.g., cross-repo rename or codegen), include a git trailer: `Atomic-Exception: <concise reason>`.

## Stage-to-Commit Mapping (`T1`–`T6`)
| Stage | Expected Atomic Commit(s) | Example Subject |
| :--- | :--- | :--- |
| `T1` (`ARCHITECT`) | Public interfaces + failing `*contract*` tests + `spec.md` | `test(GOAL-001): lock T1 billing contract` |
| `T2` (Domain) | Core domain implementation + unit tests (green) | `feat(billing): implement invoice calculator` |
| `T3` (API/Data) | Persistence/API adapter + integration wiring (green) | `feat(api): add invoice persistence and endpoint` |
| `T3b` (UI) | Client/UI components + UI tests (green) | `feat(ui): add billing summary view` |
| `T4` (Pyramid/Redteam) | Full-pyramid integration/E2E & adversarial tests | `test(billing): add E2E and redteam replay probes` |
| `T6` (`CURATOR`) | In-place Tier-1 doc sync, ADR promotion, `git rm -r goals/GOAL-XXX/` | `docs(GOAL-001): curate Tier-1 docs and close goal` |

## Procedure
1. **Stage Selectively:** Review `git status` and `git diff`. Stage only files belonging to the current logical unit (use `git add -p` when a file contains separable changes).
2. **Verify Before Committing:** Confirm scoped tests pass via `./scripts/tdd-loop.sh "<scoped_cmd>"` (or confirm expected Red failure for `T1`).
3. **Commit Cleanly:** Write a Conventional Commit message (`<= 100` chars) matching the stage scope.
4. **Run Mechanical Gate:** Execute `./scripts/check-atomic-commits.sh` and confirm `exit 0`. If `exit 4` is returned, split or clean up history before proceeding to `T5`.
