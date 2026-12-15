---
name: debugger-escalation
description: Conditional [ROLE: DEBUGGER] skill invoked when ./scripts/tdd-loop.sh hits its retry cap (exit 3). Diagnoses root cause, applies a minimal patch strictly within the worker's Write scope, resets the loop counter via --reset, and logs the incident in progress.md.
---

# Debugger Escalation (`[ROLE: DEBUGGER]`)

## Trigger
Invoked **only** by `[ROLE: ORCHESTRATOR]` when a worker hits `./scripts/tdd-loop.sh` circuit breaker (`exit 3`).

## Hard Constraints
1. **Respect Protected Paths:** Never modify frozen `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, or `docs/INVARIANTS.md`. If a locked contract genuinely contradicts reality, halt and escalate to the human user via `[ROLE: ORCHESTRATOR]` instead of editing protected files.
2. **Stay Inside `Write` Scope:** Patch only files permitted for the failing track in `goals/GOAL-XXX/spec.md`.
3. **Minimal Surgical Fix:** Avoid broad refactors; eliminate the exact root cause blocking the scoped test.

## Procedure
1. **Inspect Failure Evidence:**
   - Read the last test output, `git diff`, `goals/GOAL-XXX/spec.md`, and `goals/GOAL-XXX/progress.md`.
   - Distinguish between: (a) logic bug in implementation, (b) missing dependency/fixture/env setup, (c) cross-track interface mismatch, or (d) genuinely flawed `T1` contract.
2. **Attack the Premise Before Editing:**
   - Because `exit 3` means multiple attempts already failed, explicitly write down the shared premise behind the failed attempts and test/falsify that premise directly before writing another patch that assumes it.
   - Trace the symptom back to the first place the system went wrong and state a single clear root-cause hypothesis backed by file paths and line numbers (avoid slapping defensive downstream guards onto illegitimate states).
3. **Apply Minimal Patch, Prove It Works & Reset Counter:**
   - Apply the minimal fix inside the allowed `Write` scope (delete broken/dead workarounds rather than layering more code on top).
   - Run `./scripts/check-protected-paths.sh` to verify zero protected-path violations (`exit 0`).
   - Run `./scripts/tdd-loop.sh --reset` to clear `.git/harness-loop-attempts`.
   - Re-run `./scripts/tdd-loop.sh "<scoped_test_cmd>"` and prove the fix on the **real failing surface** (actual runtime/test output, never a mocked proxy or "it compiles").
   - Keep the patch cleanly scoped (no `WIP`/debug leftovers) so the failing track lands as a single atomic commit (or commit a standalone `fix(<scope>): ...` if fixing an already-committed track).
4. **Log Incident:**
   - Append a concise bullet (track, failure symptom, root cause, fix applied) under `Escalation & Debugger Log` in `goals/GOAL-XXX/progress.md`.
   - Return control to `[ROLE: ORCHESTRATOR]`.
