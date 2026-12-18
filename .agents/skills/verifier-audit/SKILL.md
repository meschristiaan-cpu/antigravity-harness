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
   - **Blast-Radius, Live Proof & Code Minimalism:** Trace callers/consumers of changed symbols across the repo so "small changes" don't silently break downstream paths. Back every `BLOCKING` finding with concrete code, test, or read-only runtime repro evidence (no speculative style nits; no asserting "looks safe" without proof). Flag dead code, unnecessary wrappers, or redundant comment slop.
   - **Optional Multi-Model Second Opinion:** If `HARNESS_T5_SECOND_OPINION_MODEL` is configured in `scripts/harness.env` (unset by default; recommended for `[HIGH_RISK_ZERO_TRUST]` goals), reconcile findings from the second independent read-only reviewer before issuing `VERDICT: PASS`.
   - If `[HIGH_RISK_ZERO_TRUST]`, confirm `T4` `[ROLE: REDTEAM]` probes ran and passed.
   - If `docs/system/*.md` exists and the diff changed a core functional flow, state machine, or technical topology, note which `docs/system/<file>.md` `T6` must refresh (read-only flag only—never edit at `T5`). If `spec.md` has a **Target Diagram**, confirm the shipped behavior matches it; a mismatch is a defect, not drift.
3. **Browser Subagent Live QA, Screenshots & Demo Video (`[MANUAL]` Items):**
   - For every `[MANUAL]` item in `goals/GOAL-XXX/progress.md`, invoke Antigravity's Browser Subagent (or headless browser recorder when capturing video) against the running app/preview to exercise the real UI flow end-to-end.
   - **Capture Numbered Screenshots + Short Demo Video:** Produce numbered key-step screenshots (`01_<step>.png`, `02_<step>.png`, …) covering every `[MANUAL]` item (including both happy paths and domain-error rejections) **plus** (except in `[MODE: LITE]`) a short walkthrough demo video (`goal-xxx_demo.mp4`, or `.webm` if `ffmpeg` is unavailable). Keep screenshots to the minimum that proves each item: usually one, plus a "before" shot only where a state change is claimed (each image costs ~1.2k tokens to read back). Stage media in the artifact directory during read-only `T5` verification.
   - **Mandatory Visual Read-Back (`view_file`):** Never trust a Playwright/browser script exit code alone. Open and visually inspect **every** captured screenshot **and** the demo video with `view_file` before marking any `[MANUAL]` row `PASS`.
   - **Negative Visual & UX Checks (Blocking on Failure):** Issue `VERDICT: BLOCKING` if any screenshot or video frame shows: (a) unintended form validation errors when a domain error or successful mutation was claimed, (b) identical before/after screenshots when a state change was claimed, (c) multi-second frozen/stalled video segments from broken selectors, (d) clipped primary controls/table actions at the primary viewport (`docs/design/UI_UX.md`, e.g., `1280x720`), (e) unreplaced framework/scaffold boilerplate (e.g., default brand name or info widgets) or raw unformatted DB values/enum slugs, or (f) missing `UI_UX.md` loading/empty/error states or console/network errors.
   - **Walkthrough & Repo Media Handoff:** Attach verified screenshots and video to the Walkthrough artifact and list their exact staged paths under `Verified T5 Media:` so `[ROLE: ORCHESTRATOR]` persists them to `${HARNESS_T5_DEMO_MEDIA_DIR:-docs/media}/goal-xxx/` upon `VERDICT: PASS` (when `HARNESS_COMMIT_DEMO_MEDIA=true`), preserving `[ROLE: VERIFIER]`'s strict read-only boundary.
   - If `spec.md` declares `[MODE: LITE]`, capture one screenshot per `[MANUAL]` item and skip the demo video and media handoff (all other checks unchanged).
   - If the goal is strictly headless/CLI with no UI, verify that `progress.md` explicitly marks `[MANUAL]` browser items as `N/A (headless)` with CLI verification evidence (skipping screenshots/video).

## Output Format
Emit a mandatory **Evidence Matrix** before the verdict (do **not** issue `VERDICT: PASS` if any `AC-1..N` or `[MANUAL]` row lacks concrete evidence):

| Item | Verification Evidence (`file:line`, test output, or verified screenshot/video path) | Status |
| :--- | :--- | :--- |
| `AC-1` | `<concrete diff/test citation>` | `PASS` / `FAIL` |
| `[MANUAL]-1` | `<view_file-verified screenshot + video timestamp or N/A (headless) CLI proof>` | `PASS` / `FAIL` |

Then emit a crisp verdict:
- Always state `Audited HEAD: <sha>` (lets `T6` skip re-running `pre-merge-check.sh` when only `docs/`/`goals/` changed since).
- **`VERDICT: PASS`** — All mechanical gates exited `0` and every matrix row is `PASS` (include `Verified T5 Media:` paths for UI goals, and optionally `Tier-2 Doc Drift (for T6):` if any `docs/system/*.md` needs refreshing or `Backlog Follow-Ups (for T6):` for non-blocking tech debt to record in `docs/BACKLOG.md`).
- **`VERDICT: BLOCKING`** — List numbered blocking findings with file paths, line numbers, violated AC/invariant, and reproduction steps.
