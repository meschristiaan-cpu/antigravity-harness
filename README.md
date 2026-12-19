# Antigravity Agentic Engineering Harness

A stack-agnostic operating manual, skill suite, mechanical guardrail system, and evaluation harness for **Google Antigravity** (with a thin native **Claude Code** adapter).

Built around a top-level **`[ROLE: ORCHESTRATOR]`** control plane, contract-first TDD (`T1` lock), right-sized execution modes (`TEAMWORK` default, `SINGLE_AGENT` for small fixes, `LITE` for one-track goals), script-owned bounded self-healing loops, independent read-only verification + Browser Subagent QA, and anti-bloat Tier-1 memory curation.

---

## Quick Start

Why it exists and what it optimises for: [`VISION.md`](VISION.md).

Four steps from idea to a PR waiting for your review. You never need the stage names below.

1. **Set up once:** `/project-configuration` (fills `scripts/harness.env`, merges a setup branch).
2. **Describe the goal:** `/draft-goal "what you want, in a sentence or two"`. It reads the code, asks you only what the code can't answer, and writes the spec.
3. **Say yes:** approve the spec when it asks. From here it runs on its own: it locks the tests, builds, verifies (with screenshots for UI work) and curates the docs. It picks the right mode itself; say "using goal-lite" (or `/goal-lite GOAL-XXX`) to force the short path.
4. **Review the PR** it opens. Merging is your call.

Stopped halfway (closed laptop, new thread, spent credits)? Say "continue GOAL-XXX" anywhere: every step is pushed, and the lock and resume point travel with the branch. In a Claude Code thread, plain words work the same as the slash commands.

On a long run, a fresh context after `T4` is the cheapest token saving: every request resends the whole conversation, so `T5`–`T6` otherwise pay again for all of `T2`–`T4`. Start a new session (`/clear` in Claude Code, New Conversation or `/clear` in Antigravity) and say "continue GOAL-XXX"; the `Next:` line picks up at `T5`. Optional, because hands-off runs keep going in one session, where auto-compaction keeps the goal (`E4-14`).

---

## Usage Guide

Working with the harness follows a simple **3-step flow** (and when no goal is active, you can still do normal ad-hoc work without goal ceremony):

### 1. Configure the Project (Once per Repo)
Start by running the [`project-configuration`](.agents/skills/project-configuration/SKILL.md) skill in Antigravity:
```text
/project-configuration
```
This branches off `main` onto `chore/configure-harness` (keeping `main` clean for PR review), detects your stack, configures fail-closed gates in `scripts/harness.env`, hydrates Tier-1 `docs/` and Tier-2 `docs/system/*.md` (plus optional `UI_UX.md`), aligns `.github/workflows/harness-gate.yml`, and verifies `./evals/run-evals.sh --track hygiene` + `./scripts/pre-merge-check.sh`. Merge the setup branch into `main` when ready.

<details>
<summary>Key settings configured in <code>scripts/harness.env</code></summary>

```bash
HARNESS_BUILD_CMD="..."
HARNESS_LINT_CMD="..."
HARNESS_TEST_CMD="..."
# Optional T4 full-pyramid commands:
# HARNESS_INTEGRATION_CMD="..."
# HARNESS_E2E_CMD="..."
# T5 visual QA media (screenshots committed, demo video in the PR; skipped on headless goals):
HARNESS_T5_DEMO_MEDIA_DIR="docs/media"
HARNESS_COMMIT_DEMO_MEDIA="true"   # set false to keep media in Walkthrough artifacts only
HARNESS_COMMIT_DEMO_VIDEO="false"  # screenshots are committed; videos go in the PR (true commits them too)
HARNESS_T5_MAX_VIDEO_MB="15"
# Per-agent model routing (defaults to inherit; browser defaults to flash):
HARNESS_DEFAULT_MODEL="inherit"
# Recommended override when running medium/fast models on T2–T4/T6:
# HARNESS_MODEL_ARCHITECT="pro"       # T1 behavioral contract depth
# HARNESS_MODEL_VERIFIER="pro"        # T5 bypass, blast-radius & visual audit
# HARNESS_T5_SECOND_OPINION_MODEL="pro"  # optional 2nd independent T5 reviewer for high-risk diffs
# HARNESS_MODEL_EXPLORER="flash"
```

</details>

### 2. Draft the Goal (`/goal-authoring` or `/draft-goal`)
Next, invoke the [`goal-authoring`](.agents/skills/goal-authoring/SKILL.md) skill. Your prompt can range from a few words to pointing at a specific file, folder, or full specification:
- **A few words:** `/goal-authoring Add same-day travel time validation between sites`
- **A specific file:** `/goal-authoring Implement the spec in docs/specs/invoicing.md`
- **A folder of notes/designs:** `/goal-authoring Build the client portal from specs/client-portal/`
- **A detailed prompt:** `/goal-authoring <paste requirements, constraints, or user stories>`

The skill runs **`T0a` (Decomposer)** → **`T0b` (read-only Explorer)** → an iterative **`/grill-me` design interview** (resolving any remaining open decisions one question at a time via `ask_question` with `(Recommended)` options) → **`T0c` (Planner)**, which writes `goals/GOAL-XXX/{spec.md,progress.md,decisions.md}` and pauses **once** for your 30-second sign-off.

### 3. Run the Goal Hands-Off (`/goal GOAL-XXX`)
Once the goal files are written out and you're happy with the `T0c` summary, launch execution:
```text
/goal GOAL-001
```
The orchestrator executes **`T1` → `T6` completely hands-off** in one uninterrupted run (`T1` behavioral contract lock → `T2`–`T3b` implementation under `tdd-loop.sh` → `T4` full pyramid + conditional `REDTEAM` → fresh `T5` read-only Verifier + Browser Subagent QA with visually inspected screenshots & demo video → `T6` automatic `retrospective-learn` + Curator closeout), halting only on a `T1` contract amendment, unresolved Debugger escalation, or exhausted `T5` remediation cap.

### 4. Optional: Full App Demo (`/demo-media`)
Run `/demo-media` only when you want a thorough tour of the whole app: every screen, many cases (happy paths, errors, empty/loading states, desktop and mobile), numbered screenshots, a full walkthrough video and per-flow clips. It is never part of a goal. It first shows the case plan with a screenshot/video/token estimate and starts only after your explicit yes; by default the media stays out of git.

*(To verify the harness offline at any time, run `./evals/run-evals.sh --track hygiene`.)*

---

## Control Plane & Execution Modes

Every `/draft-goal` or `/goal` invocation enters through **`[ROLE: ORCHESTRATOR]`** (`.agents/skills/orchestrator-control/SKILL.md`), which **never** writes application or test code directly. It inspects `docs/ACTIVE_STATE.md` and `goals/GOAL-XXX/progress.md`, enforces mechanical gates, and routes work into one of three modes. The orchestrator file is a small core; each stage has its own card in `orchestrator-control/stages/`, read only when that stage starts, and the `Next:` line in `progress.md` tells a resumed run which card to load.

| Mode | Typical Share | When Used | Pipeline |
| :--- | :---: | :--- | :--- |
| **`[MODE: SINGLE_AGENT]`** | ~15% | Localized 1–2 file fix; zero schema, invariant, or contract changes | Direct edit → `./scripts/pre-merge-check.sh` → auto `retrospective-learn` |
| **`[MODE: TEAMWORK]`** *(default)* | ~75–80% | Standard multi-layer features & refactors | `/draft-goal` (`T0a`–`T0c`) → `goal/GOAL-XXX` → `T1` lock → sequential `T2` → `T3` → `T3b` → `T4` → `/verify` (`T5`) → `T6` (`retrospective-learn` + `/close-goal`) |
| **`[MODE: LITE]`** | — | `[STANDARD]` risk, one implementation track, no schema/invariant change | `/draft-goal` → `/goal-lite GOAL-XXX` → `T1` lock → one `T2`–`T4` track → `T5` Verifier (screenshots, no video) → short `T6` |

---

## Lifecycle & Specialist Roles (`T0`–`T6`)

| Stage | Role / Skill | Purpose |
| :--- | :--- | :--- |
| *Setup* | [`project-configuration`](.agents/skills/project-configuration/SKILL.md) (`CONFIGURATOR`) | Branches onto `chore/configure-harness` (keeps `main` clean), detects stack, configures `scripts/harness.env`, hydrates Tier-1 `docs/`, aligns CI, and verifies all gates |
| *Commit Hygiene* | [`atomic-commits`](.agents/skills/atomic-commits/SKILL.md) (`T1`–`T6`) | Enforces one cohesive, buildable Conventional Commit per stage (`<= 100` chars, zero `WIP`/`fixup!`, no mixed harness/app commits) |
| `T0a`–`T0c` | [`goal-authoring`](.agents/skills/goal-authoring/SKILL.md) (`DECOMPOSER` → `EXPLORER` → `Grill-Me` → `PLANNER`) | Non-Goal check, vertical slicing, read-only codebase mapping, one-at-a-time `/grill-me` design interview via `ask_question` with `(Recommended)` answers, goal scaffolding, and 30s sign-off pause |
| `T1` | [`contract-red-lock`](.agents/skills/contract-red-lock/SKILL.md) (`ARCHITECT`) | Defines public interfaces + behavioral failing (Red) `*contract*` tests (no hollow type/constructor-only shells) and runs `./scripts/lock-t1.sh GOAL-XXX` to commit `goals/GOAL-XXX/t1.lock` |
| `T2`–`T3b` | Domain / API / UI Workers | Implement strictly within `Write` scopes via `./scripts/tdd-loop.sh "<scoped_test_cmd>"`, landing an atomic commit per track |
| *Escalation* | [`debugger-escalation`](.agents/skills/debugger-escalation/SKILL.md) (`DEBUGGER`) | Triggered on `tdd-loop.sh` circuit breaker (`exit 3`); **attacks the shared premise** before editing, applies minimal in-scope fix, proves on the real surface, runs `--reset`, logs root cause |
| `T4` | Full Pyramid + [`redteam-adversary`](.agents/skills/redteam-adversary/SKILL.md) (`REDTEAM`) | Runs `HARNESS_INTEGRATION_CMD` + `HARNESS_E2E_CMD`; runs adversarial probes (IDOR, replay, redaction, terminal-state mutation) on `[HIGH_RISK_ZERO_TRUST]` goals |
| `T5` | [`verifier-audit`](.agents/skills/verifier-audit/SKILL.md) (`VERIFIER`) | Fresh clean-context, strictly read-only audit of `git diff origin/main...HEAD`, secondary CRUD/API invariant bypasses, proof-based blast-radius & minimalism check (plus optional `HARNESS_T5_SECOND_OPINION_MODEL`), commit atomicity, and Browser Subagent live verification with numbered screenshots + demo video visually read back via `view_file` (persisted to `docs/media/goal-xxx/` on `PASS`) |
| `T6` | `LEARNER` + `CURATOR` ([`/close-goal`](.agents/workflows/close-goal.md)) | Automatically runs `retrospective-learn`, updates Tier-1 `docs/` in place, promotes durable ADRs (`<= 3` bullets), prunes `ACTIVE_STATE.md` (`<= 40` lines), releases lock & runs `git rm -r goals/GOAL-XXX/` |
| *Reflect (Auto)* | [`retrospective-learn`](.agents/skills/retrospective-learn/SKILL.md) (`/learn`) | Runs automatically at every `T6` (and `SINGLE_AGENT`); requires a concrete friction signal to write (else instant no-op), escalates lessons up the **Enforcement Ladder** (architecture/types → lint/script/CI → test → docs last), updates project-owned `docs/` & `project-lessons/SKILL.md` (`<= 80` lines), and proposes structural/rule changes |

---

## Mechanical Guardrails (`scripts/`)

- **`./scripts/goal-status.sh`** — Read-only live Git ground-truth snapshot (branch, active goal, lock file/SHA, commits since lock, remote sync, loop attempts, protected paths) run first by `[ROLE: ORCHESTRATOR]` for crash-safe resumption.
- **`./scripts/lock-t1.sh <GOAL-ID> [--verify-red "<cmd>"] [--force] | --release`** — Verifies clean working tree, `goals/<GOAL-ID>/spec.md`, tracked `*contract*` tests, merged `Depends on` goals (`exit 6`), and (with `--verify-red`) genuine Red failure, then commits `goals/<GOAL-ID>/t1.lock` with the locked SHA. No tags: the lock travels with the branch, so cloud threads and resumed clones enforce it. `--release` unlocks in its own commit at `T6`; `--force` re-locks after the audited Contract Amendment Protocol.
- **`./scripts/check-protected-paths.sh [GOAL-ID]`** — Resolves the committed `goals/<GOAL-ID>/t1.lock` (the goal branch's own, track branches like `goal/GOAL-001-t2`, or the lock any other branch carries), replays the lock file's history (only `lock-t1.sh` lock, re-lock and release commits may touch it, and nothing may touch a protected path while locked), and exits **`2`** on any violation, including a lock deleted without `--release`. Protected: `*contract*` tests, `goals/*/spec.md`, `goals/*/t1.lock`, `.claude/settings.json`, `scripts/harness.env`, `scripts/*.sh`, and `docs/INVARIANTS.md`.
- **`./scripts/claude-protected-hook.sh`** — Claude Code `PreToolUse` (`Edit|Write`) hook wired in [`.claude/settings.json`](.claude/settings.json); enforces the exact same protected-path rules (`exit 2`) *before* a file write hits disk.
- **`./scripts/check-atomic-commits.sh [base_ref]`** — Exits **`4`** if any unmerged commit uses `WIP`/`fixup!`/`squash!`, violates Conventional Commits (`<= 100` chars), exceeds `HARNESS_ATOMIC_MAX_FILES` (default `20`), or mixes harness control files with application source.
- **`./scripts/check-t5-media.sh [dir]`** — Exits **`5`** if any committed `docs/media/goal-xxx/` folder contains 0-byte media, missing screenshots, byte-identical duplicate PNG hashes, or videos exceeding `HARNESS_T5_MAX_VIDEO_MB` (default `15` MB); skips cleanly (`exit 0`) on headless repos. Unless `HARNESS_COMMIT_DEMO_VIDEO=true`, it also blocks goal videos added on the branch (they belong in the PR; `/demo-media` is exempt).
- **`./scripts/check-goal-deps.sh [GOAL-ID]`** — Goals are independent by default; a goal lists the goals it needs merged first in its spec's `Depends on` field (or the `Depends On` column of `docs/BACKLOG.md`). With a `GOAL-ID` it exits **`6`** while any dependency is still unmerged on the default branch (`/goal`, `/goal-lite`, and `lock-t1.sh` refuse to start); with no argument it lists every drafted or queued goal as `READY` or `WAITING`.
- **`./scripts/check-system-docs.sh [base_ref]`** — Keeps Tier-2 `docs/system/` in step with the code. Exits **`8`** if the branch changed code (anything outside harness, `docs/`, test and Markdown paths; add more with `HARNESS_SYSTEM_DOCS_IGNORE`) but not `docs/system/*.md`, unless a commit carries a `System-Docs: unchanged (<reason>)` trailer. Runs in `pre-merge-check.sh` and at `T6`; while a `T1` lock is active it prints `INFO:` and exits `0`, because `docs/system/` is refreshed after the release.
- **`./scripts/goal-sync.sh --check [GOAL-ID] | --push <STEP> [GOAL-ID]`** — Makes every goal step a remote checkpoint so a stopped run (crash, lost session, spent credits) resumes from the remote on any machine. `--push` ends each step (`T0`–`T6`): it refuses a dirty tree, pushes the current branch (never forced, no tags; the committed `goals/<GOAL-ID>/t1.lock` travels with it), and verifies. `--check` starts the next step: it fetches and exits **`7`** if the branch is dirty, unpushed, behind, or diverged. No remote also exits `7` unless `HARNESS_REQUIRE_PUSH=false` (`HARNESS_REMOTE` defaults to `origin`).
- **`./scripts/install-hooks.sh [--install | --uninstall | --status]`** — Opt-in local git hooks enforcing `check-protected-paths.sh` in `pre-commit` and Conventional Commits in `commit-msg` (refuses to overwrite Husky/Lefthook or custom hooks without `--force`).
- **`./scripts/sync-harness.sh [--ref <ref>] [--dry-run]`** — Pulls core harness updates (`AGENTS.md`, `CLAUDE.md`, `.antigravity/rules.md`, `.agents/`, `.claude/`, `goals/GOAL-TEMPLATE/`, `scripts/*.sh`, `evals/`) into adopting repos while strictly preserving `scripts/harness.env`, `docs/`, `goals/GOAL-XXX/`, `.agents/skills/project-lessons/`, `.claude/settings.local.json`, `.github/workflows/`, `README.md`, and app code (refuses to run while locked; records shipped files in `.harness-manifest` and removes any that upstream stops shipping).
- **`./scripts/tdd-loop.sh "<cmd>" | --reset | --status`** — Persists retry counts in `$(git rev-parse --git-dir)/harness-loop-attempts` (worktree-safe), enforces protected paths before every run, resets on green, and trips a circuit breaker (**`exit 3`**) at `HARNESS_MAX_LOOP_ATTEMPTS`.
- **`./scripts/pre-merge-check.sh`** — Fail-closed gate that requires `HARNESS_BUILD_CMD`, `HARNESS_LINT_CMD`, and `HARNESS_TEST_CMD` in `scripts/harness.env`, enforces `check-protected-paths.sh`, `check-atomic-commits.sh`, and `check-t5-media.sh`, and runs build, lint, test, and optional integration/E2E suites.
- **`./scripts/test-harness.sh`** — Runs 27 isolated offline fault-injection self-tests (`E1-01`–`E1-27`) in temporary git sandboxes without mutating the repository.

---

## Claude Code Support

The harness works out of the box in **Claude Code** via a thin, zero-duplication adapter that keeps `.agents/` as the sole canonical source of truth:

- **[`CLAUDE.md`](CLAUDE.md)** — Automatically inlines `@AGENTS.md` and `@.antigravity/rules.md` at session startup and provides a compact tool/model mapping (`ask_question` → `AskUserQuestion`, `view_file` → `Read`, `Browser Subagent` → Playwright/Chrome MCP, `HARNESS_MODEL_*` → `inherit`/`haiku`/`sonnet`/`opus`).
- **[`.claude/skills/*/SKILL.md`](.claude/skills/)** — Cross-platform thin pointer wrappers exposing `/project-configuration`, `/goal-authoring`, `/draft-goal`, `/run-goal`, `/verify-goal`, `/close-goal`, and all specialist skills (collision-free with Claude Code's built-in `/goal` loop and bundled `/verify` skill; parity and non-shadowing verified by `E4-04`).
- **Native `/goal` pairing** — Because `/goal` is left unshadowed, you can combine Claude Code's built-in evaluator loop with the harness: `/goal Execute GOAL-001 end-to-end (T1-T6) following .agents/workflows/goal.md until T6 closes and ./scripts/pre-merge-check.sh passes`.
- **[`.claude/agents/verifier.md`](.claude/agents/verifier.md)** — Native read-only `T5` Verifier subagent (`disallowedTools: [Edit, Write, NotebookEdit]`).
- **[`.claude/settings.json`](.claude/settings.json)** — Native `PreToolUse` hook calling `scripts/claude-protected-hook.sh` on `Edit|Write` to block edits to locked `T1` protected paths *before* touching disk (`../` segments are resolved; it fails closed if neither `jq` nor `python3` is installed). A `SessionStart` hook (matcher `compact`) re-prints `./scripts/goal-status.sh` after every auto or manual compaction, and the `## Compact Instructions` section of `CLAUDE.md` says what a summary keeps. Keep personal overrides in `.claude/settings.local.json`.
- **Claude Projects (cloud threads)** — Slash commands are asked for in words, questions arrive as plain text, and releases go through `VERSION` (see below), because threads cannot push tags. Details in [`CLAUDE.md`](CLAUDE.md).

---

## Evals & CI Gate

| Track | Scope | Command |
| :--- | :--- | :--- |
| **`E1`** | 33 offline mechanical fault-injection checks (including `t1.lock` history, Bash 3.2 safety, `--verify-red`, `check-goal-deps`, `check-system-docs`, `goal-sync`, `goal-status`, `sync-harness`, `check-t5-media`, `claude-protected-hook`, concurrent locks, atomic commits, and hooks) | `./evals/run-evals.sh --track e1` |
| **`E2`** | Decomposition & mode-routing scenarios | [`evals/scenarios/harness_eval_cases.md`](evals/scenarios/harness_eval_cases.md) |
| **`E3`** | `T5` read-only verifier defect recall scenarios | [`evals/scenarios/harness_eval_cases.md`](evals/scenarios/harness_eval_cases.md) |
| **`E4`** | Context budgets (`ACTIVE_STATE.md <= 40` lines, 6 Tier-1 `docs/` files `<= 6,000` tokens, `project-lessons/SKILL.md <= 80` lines, `.antigravity/rules.md <= 10` rules, optional Tier-2 `docs/design/UI_UX.md <= 100` lines, `docs/system/*.md <= 150` lines/file, `docs/BACKLOG.md <= 60` lines, harness instruction byte caps `E4-12`, compaction keeps the goal `E4-14`), valid `.github/workflows/*.yml` YAML (`E4-10`) & harness/Claude adapter parity | `./evals/run-evals.sh --track e4` |
| **Hygiene (`E1` + `E4`)** | Combined offline gate run locally and in CI | `./evals/run-evals.sh --track hygiene` |

[`.github/workflows/harness-gate.yml`](.github/workflows/harness-gate.yml) automatically runs `./evals/run-evals.sh --track hygiene` on all PRs and `goal/**` branches, and runs fail-closed `./scripts/pre-merge-check.sh` on every cloned/adopting repository.

**Releases (template repo only):** bump [`VERSION`](VERSION) in a PR and optionally add `.github/release-notes/vX.Y.Z.md`. On merge to `main`, [`.github/workflows/release.yml`](.github/workflows/release.yml) tags and publishes `vX.Y.Z` (generated notes if no file), and skips versions that are already tagged.

---

## Repository Layout

```text
.
├── AGENTS.md                        # Top-level Antigravity operating manual (canonical)
├── CLAUDE.md                        # Thin Claude Code adapter + tool/model mapping
├── .antigravity/rules.md            # Always-on workspace rules (<= 10 rules)
├── .agents/
│   ├── skills/                      # Canonical specialist role skills (orchestrator core + stages/ cards, project-configuration, atomic-commits, goal-authoring, contract-red-lock, debugger, redteam, verifier, retrospective-learn)
│   └── workflows/                   # Canonical slash workflows (/goal, /goal-lite, /draft-goal, /verify, /close-goal, /demo-media)
├── .claude/
│   ├── settings.json                # PreToolUse hook blocking locked T1 protected paths (exit 2)
│   ├── agents/verifier.md           # Native read-only T5 Verifier subagent
│   └── skills/                      # Thin cross-platform pointer wrappers (1:1 parity with .agents/)
├── docs/                            # Curated Tier-1 docs (6 core files <= 6,000 tokens; ACTIVE_STATE.md <= 40 lines)
│   ├── BACKLOG.md                   # Optional Tier-2 backlog for deferred epic slices & non-blocking T5 debt (<= 60 lines; E4-09)
│   ├── design/UI_UX.md              # Optional Tier-2 UI/UX design contract (<= 100 lines; delete if headless)
│   └── system/                      # Required Tier-2 home of all diagrams (Mermaid only): FUNCTIONAL.md & TECHNICAL.md (<= 150 lines/file; E4-08, E4-11)
├── goals/GOAL-TEMPLATE/             # Template for goals/GOAL-XXX/{spec.md,progress.md,decisions.md}
├── scripts/                         # Fail-closed harness.env and mechanical gate scripts
├── evals/                           # Offline hygiene/fault-injection runner and E1–E4 scenario cases
└── .github/workflows/harness-gate.yml
```
