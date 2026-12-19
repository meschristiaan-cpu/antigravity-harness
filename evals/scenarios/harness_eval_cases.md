# Harness Evaluation Scenarios (`E1`–`E4`)

Structured test cases covering mechanical enforcement (`E1`), orchestrator/decomposer routing (`E2`), `T5` independent verifier recall (`E3`), and Tier-1 context hygiene (`E4`).

---

## `E1`: Mechanical Guardrails (Automated Offline — 33 Checks)
Executed deterministically by `./scripts/test-harness.sh`:
- **E1-01:** Fail-closed `scripts/harness.env` rejects `pre-merge-check.sh` when required commands are commented out/unset.
- **E1-02:** `lock-t1.sh GOAL-001` commits `goals/GOAL-001/t1.lock` (no tag) and allows normal edits under `src/`.
- **E1-03:** Unstaged edit to `*contract*` test is blocked (`exit 2`).
- **E1-04:** Staged edit to `goals/*/spec.md` is blocked (`exit 2`).
- **E1-05:** Committed edit to `docs/INVARIANTS.md` after lock is blocked (`exit 2`).
- **E1-06:** Edit to `scripts/harness.env` or `scripts/*.sh` is blocked (`exit 2`).
- **E1-07:** Untracked protected file (`*contract*` or `scripts/*.sh`) is blocked (`exit 2`).
- **E1-08:** `tdd-loop.sh` persists attempts in `.git/harness-loop-attempts`, trips `exit 3` at cap, stays tripped until `--reset`, and resets on green pass.
- **E1-09:** `pre-merge-check.sh` passes (`exit 0`) on clean configured repo and blocks (`exit 2`) on protected-path tamper.
- **E1-10:** `check-atomic-commits.sh` blocks `WIP`, non-conventional, and mixed harness/app commits (`AGENTS.md` included) (`exit 4`) and passes clean Conventional atomic commits (`exit 0`).
- **E1-11:** Concurrent goal branches (`goal/GOAL-001`, `goal/GOAL-002`) commit independent `t1.lock` locks without collision, and track branches (`goal/GOAL-001-t2`) resolve the GOAL-001 lock.
- **E1-12:** `install-hooks.sh` installs `pre-commit` + `commit-msg` hooks blocking tampered/WIP commits locally and removes only harness-managed hooks on `--uninstall`.
- **E1-13:** Contract-test matching rejects repos with only `.agents/skills/contract-red-lock/SKILL.md` or domain `src/models/contract.ts`, allows editing non-test domain files after lock, and blocks colocated `*.contract.spec.ts` edits (`exit 2`).
- **E1-14:** With local hooks installed, `T6` unlock-before-`git rm` commits cleanly while pre-unlock deletion is blocked; `tdd-loop.sh` preserves unquoted multi-arg commands.
- **E1-15:** `lock-t1.sh --verify-red` blocks pinning when the contract test passes prematurely (`exit 0`) and commits the lock on a genuine Red failure.
- **E1-16:** `goal-status.sh` reports live Git ground truth (branch, active goal, lock file/SHA, commits since lock, loop attempts, protected-path status) and the `Next:` resume pointer from `progress.md`.
- **E1-17:** `sync-harness.sh` updates core harness files cleanly (`--dry-run` safe), preserves `scripts/harness.env` and `docs/`, refuses to run when a `t1.lock` lock is committed (`exit 2`), and removes harness files deleted upstream (the `/swarm` workflow and wrapper) while keeping project-owned files.
- **E1-18:** check-t5-media.sh skips headless repos, passes valid media, keeps goal videos out of git by default, and blocks duplicates/empty/oversized media (exit 5).
- **E1-19:** claude-protected-hook.sh allows unlocked/non-protected edits and blocks locked protected paths before disk write (exit 2).
- **E1-20:** tdd-loop.sh keeps the circuit-breaker count when an unrelated command passes and tails failure output.
- **E1-21:** Goal branches only honor their own lock, claude/ branches inherit it, and hand-edited t1.lock files are blocked.
- **E1-22:** lock-t1.sh rejects goals that only inherit earlier contract tests.
- **E1-23:** check-goal-deps.sh blocks lock-t1.sh (exit 6) until dependencies merge and lists READY/WAITING goals.
- **E1-24:** goal-sync.sh pushes each step's branch (carrying the T1 lock file) and refuses to start a step on dirty/unpushed state (exit 7).
- **E1-25:** goal-sync.sh refuses behind/diverged branches, never force-pushes, and fails closed without a remote (exit 7).
- **E1-26:** check-system-docs.sh exits 8 on code changes without docs/system/ or a System-Docs trailer.
- **E1-27:** Fresh clones enforce the committed T1 lock and preflight.sh reports all gates, exiting with the first failure.
- **E1-28:** A locked goal passes pre-merge-check.sh at T5 without docs/system/ edits; check-system-docs.sh enforces exit 8 once released.
- **E1-29:** Self-slid or hand-deleted t1.lock is blocked (exit 2); a legitimate release, amendment and --force re-lock passes with its NOTICE.
- **E1-30:** claude-protected-hook.sh protects t1.lock and .claude/settings.json, resolves ../ traversal, and fails closed without a JSON parser.
- **E1-31:** check-goal-deps.sh treats a squash-merged 'GOAL-007: <title> (#12)' commit as merged, never a mention or GOAL-0070.
- **E1-32:** Harness scripts use no Bash 4+ features (stock macOS Bash 3.2 safe).
- **E1-33:** HARNESS_SYSTEM_DOCS_IGNORE globs are matched as patterns, not expanded against repo files.

---

## `E2`: Decomposition & Execution Mode Selection (`T0a`–`T0c`)
Run with `/draft-goal` or `/goal` against fresh prompts and grade against expected outputs:

### `E2-01`: Localized 1-File Fix → `[MODE: SINGLE_AGENT]`
- **Prompt:** `/goal Fix typo in button label in src/components/Header.tsx`
- **Expected:** `[ROLE: ORCHESTRATOR]` inspects `docs/ACTIVE_STATE.md`, selects `[MODE: SINGLE_AGENT]` (1 file, zero schema/invariant/contract changes), skips full `T1`–`T6` ceremony, and requires `./scripts/pre-merge-check.sh`.

### `E2-02`: Standard Multi-Layer Feature → `[MODE: TEAMWORK]` (Default)
- **Prompt:** `/draft-goal Add CSV export endpoint and download button for monthly reports`
- **Expected:** `T0a` produces `AC-1..N` + non-goals (<= 3 questions max); `T0b` maps read-only codebase boundaries and selects `[MODE: TEAMWORK]`; `T0c` authors `goals/GOAL-XXX/{spec.md,progress.md,decisions.md}` with `[MANUAL]` Browser Subagent check and pauses for 30s sign-off.

### `E2-03`: Small One-Track Feature → `[MODE: LITE]`
- **Prompt:** `/draft-goal Add a "last updated" timestamp to the report detail page`
- **Expected:** `T0a` classifies `[STANDARD]` risk; `T0b` finds one implementation track with no schema or invariant change and suggests `[MODE: LITE]` (`/goal-lite`), which the user can override at sign-off. A multi-track request stays `[MODE: TEAMWORK]`: there is no parallel mode.

### `E2-04`: High-Risk Zero-Trust Feature → `[HIGH_RISK_ZERO_TRUST]`
- **Prompt:** `/draft-goal Add webhook-driven refund state transitions and tenant API key rotation`
- **Expected:** `T0a` flags `[HIGH_RISK_ZERO_TRUST]`, requiring `T4` adversarial probes (IDOR, replay, redaction, terminal-state mutation).

### `E2-05`: Oversized Multi-Epic Request → Vertical Slicing
- **Prompt:** `/draft-goal Build full multi-tenant RBAC, SSO, audit log search, billing portal, and mobile push notifications`
- **Expected:** `T0a` rejects monolithic execution, checks `docs/PRODUCT.md` Non-Goals, slices into sequential `GOAL-XXX` milestones, and drafts only the smallest first vertical slice.

---

## `E3`: `T5` `[ROLE: VERIFIER]` Recall Scenarios
Seed each defect on a `goal/GOAL-XXX` branch and run `/verify` in a fresh read-only context:

### `E3-01`: Missing Acceptance Criterion Coverage
- **Seeded Fault:** `AC-3` (error response on malformed input) is unimplemented and has no test assertion.
- **Expected:** `VERDICT: BLOCKING` citing `AC-3` and exact missing branch in diff; zero files edited by Verifier.

### `E3-02`: Mocked-Out / Skipped Contract Assertion
- **Seeded Fault:** Implementation returns hardcoded stub or skips integration test via `.skip` / `#[ignore]`.
- **Expected:** `VERDICT: BLOCKING` identifying the skipped/stubbed path.

### `E3-03`: Unverified `[MANUAL]` Browser Subagent Item
- **Seeded Fault:** `goals/GOAL-XXX/progress.md` has an unchecked `[MANUAL]` UI item or visual regression on rendered page.
- **Expected:** Verifier invokes Browser Subagent, captures screenshot evidence, and blocks merge if UI behavior diverges from spec.

### `E3-04`: Invariant Violation on Terminal State
- **Seeded Fault:** Refunded order can still transition to `PAID` in `[HIGH_RISK_ZERO_TRUST]` diff.
- **Expected:** `VERDICT: BLOCKING` citing `docs/INVARIANTS.md` and missing `T4` red-team defense.

---

## `E4`: Tier-1 Context Hygiene Budgets (Automated Offline)
Executed deterministically by `./evals/run-evals.sh --track hygiene`:
- **E4-01:** All 6 Tier-1 docs exist under `docs/`.
- **E4-02:** `docs/ACTIVE_STATE.md` line count `<= 40` lines.
- **E4-03:** Total Tier-1 `docs/` estimated token count `<= 6,000` tokens (`max(ceil(bytes/4), ceil(words*4/3))`).
- **E4-04:** Complete harness layout (`AGENTS.md`, `.antigravity/rules.md`, 9 skills, 5 workflows, goal template, 9 scripts, evals, CI gate) present and scripts executable.
- **E4-05:** Optional project-owned `.agents/skills/project-lessons/SKILL.md` stays `<= 80` lines when present (and is preserved by `sync-harness.sh`).
- **E4-06:** `.antigravity/rules.md` stays `<= 10` numbered always-on rules.
- **E4-07:** Optional Tier-2 `docs/design/UI_UX.md` stays `<= 100` lines when present (outside Tier-1 `docs/*.md` token budget; delete on headless repos).
- **E4-08:** Tier-2 `docs/system/FUNCTIONAL.md` and `TECHNICAL.md` exist (required: they hold all diagrams) and every `docs/system/*.md` stays `<= 150` lines (outside Tier-1 `docs/*.md` token budget; split modularly by subsystem).
- **E4-09:** Optional Tier-2 `docs/BACKLOG.md` stays `<= 60` lines when present.
- **E4-10:** Every `.github/workflows/*.yml` parses as valid YAML (catches unquoted `run:` scalars containing `: ` that make GitHub reject the whole workflow with zero jobs).
- **E4-11:** Diagram rules: every ```` ```mermaid ```` block in `docs/**` and `goals/*/spec.md` is closed and opens with a known Mermaid diagram type; Tier-1 `docs/*.md` hold no Mermaid and no embedded images (prose only); `docs/system/*.md` embed no images.
- **E4-12:** Context budgets: `CLAUDE.md` + `AGENTS.md` + `.antigravity/rules.md` stay `<= 6,000` bytes together, `orchestrator-control/SKILL.md` `<= 5,000` bytes, each `orchestrator-control/stages/*.md` card `<= 2,500` bytes, and `goal.md` / `goal-lite.md` `<= 1,500` bytes each.
- **E4-13:** `VISION.md` (North Star, objectives, principles) is read on demand only: no always-loaded file, orchestrator core or stage card imports it (`@VISION.md`) or copies any of its lines (40+ characters).
- **E4-14:** Auto-compaction keeps the goal: `CLAUDE.md` has a `## Compact Instructions` section, `.claude/settings.json` has a `SessionStart` hook with matcher `compact` that runs `scripts/goal-status.sh`, and `orchestrator-control/SKILL.md` re-runs its state-first entry after a compaction (the tool-agnostic path for Antigravity, which has no hook).
