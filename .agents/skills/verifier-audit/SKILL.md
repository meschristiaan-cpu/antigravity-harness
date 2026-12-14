---
name: verifier-audit
description: T5 [ROLE: VERIFIER] fresh clean-context, strictly read-only audit of git diff origin/main...HEAD combined with Browser Subagent live verification of [MANUAL] items in progress.md. Outputs PASS or blocking findings.
---

# `T5` Independent Verification (`[ROLE: VERIFIER]`)

## Hard Constraints
1. **Fresh Clean Context:** Run with no prior implementation bias; evaluate only repository state, `goals/GOAL-XXX/spec.md`, `goals/GOAL-XXX/progress.md`, `docs/INVARIANTS.md`, and `git diff origin/main...HEAD`.
2. **Strictly Read-Only:** Never edit source files, tests, docs, or scripts. If a defect is found, issue a **BLOCKING** verdict and return control to `[ROLE: ORCHESTRATOR]`.
3. **No Rubber-Stamping:** Every `AC-1..N` and every `[MANUAL]` item must be backed by concrete command output, diff inspection, or Browser Subagent screenshot evidence.

## Audit Checklist
1. **Mechanical Gates:**
   - Run `./scripts/check-protected-paths.sh` (must exit `0`).
   - Run `./scripts/check-atomic-commits.sh` (must exit `0`; flags `WIP`/`fixup!`, non-conventional subjects, oversized mega-commits, or mixed harness/app commits with `exit 4`).
   - Run `./scripts/pre-merge-check.sh` (must exit `0`, including build, lint, unit, contract, and configured integration/E2E commands).
2. **Diff & Commit History Audit (`git diff origin/main...HEAD` & `git log --stat origin/main..HEAD`):**
   - Verify every acceptance criterion `AC-1..N` in `goals/GOAL-XXX/spec.md` is genuinely satisfied (no dead code, skipped tests, mocked-out assertions, or scope creep).
   - Verify each commit in `origin/main..HEAD` is logically atomic (one coherent concern per commit, clean Conventional Commit subject, no unrelated formatting or mixed-layer bundles).
   - Verify all invariants in `docs/INVARIANTS.md` hold.
   - **Entry-Point Bypass & Derived-State Audit:** Check every secondary CRUD/API entry point (Edit pages, Delete / Bulk Delete actions, relation/sub-resource managers, direct URLs) to confirm none bypass service-layer invariants or terminal-state immutability. For any persisted derived/computed field, verify out-of-order creation, updates, and cancellations/deletions do not leave sibling records stale.
   - If `[HIGH_RISK_ZERO_TRUST]`, confirm `T4` `[ROLE: REDTEAM]` probes ran and passed.
   - If `docs/system/*.md` exists and the diff changed a core functional flow, state machine, or technical topology, note which `docs/system/<file>.md` `T6` must refresh (read-only flag only—never edit at `T5`).
3. **Browser Subagent Live QA (`[MANUAL]` Items):**
   - For every `[MANUAL]` item in `goals/GOAL-XXX/progress.md`, invoke Antigravity's Browser Subagent against the running app/preview to exercise the real UI flow.
   - **Mandatory Visual Read-Back (`view_file`):** Never trust a Playwright/browser script exit code alone. Open and visually inspect **every** captured screenshot (and video/keyframe if recorded) with `view_file` before marking any `[MANUAL]` row `PASS`.
   - **Negative Visual & UX Checks (Blocking on Failure):** Issue `VERDICT: BLOCKING` if any screenshot/flow shows: (a) unintended form validation errors when a domain error or successful mutation was claimed, (b) identical before/after screenshots when a state change was claimed, (c) clipped primary controls/table actions at the primary viewport (`docs/design/UI_UX.md`, e.g., `1280x720`), (d) unreplaced framework/scaffold boilerplate (e.g., default brand name or info widgets) or raw unformatted DB values/enum slugs, or (e) missing `UI_UX.md` loading/empty/error states or console/network errors. Attach verified screenshots to the Walkthrough artifact.
   - If the goal is strictly headless/CLI with no UI, verify that `progress.md` explicitly marks `[MANUAL]` browser items as `N/A (headless)` with CLI verification evidence.

## Output Format
Emit a mandatory **Evidence Matrix** before the verdict (do **not** issue `VERDICT: PASS` if any `AC-1..N` or `[MANUAL]` row lacks concrete evidence):

| Item | Verification Evidence (`file:line`, test output, or screenshot path) | Status |
| :--- | :--- | :--- |
| `AC-1` | `<concrete diff/test citation>` | `PASS` / `FAIL` |
| `[MANUAL]-1` | `<Browser Subagent screenshot path or N/A (headless) CLI proof>` | `PASS` / `FAIL` |

Then emit a crisp verdict:
- **`VERDICT: PASS`** — All mechanical gates exited `0` and every matrix row is `PASS` (optionally include a `Tier-2 Doc Drift (for T6):` list if any `docs/system/*.md` needs refreshing at `T6`).
- **`VERDICT: BLOCKING`** — List numbered blocking findings with file paths, line numbers, violated AC/invariant, and reproduction steps.
