---
name: project-configuration
description: Configures the Antigravity Agentic Engineering Harness for a specific repository on a dedicated branch (keeping main clean). Inspects project manifests and tooling, configures fail-closed build/lint/test/integration/E2E commands in scripts/harness.env, hydrates Tier-1 docs/ within token and line budgets, checks CI toolchain alignment, and verifies pre-merge-check.sh and hygiene evals pass.
---

# Project Configuration (`[ROLE: CONFIGURATOR]`)

## Objective
Adapt the stack-agnostic **Antigravity Agentic Engineering Harness** to a concrete repository on a dedicated configuration branch (never directly on `main`) by wiring real build, lint, test, and full-pyramid commands in `scripts/harness.env`, hydrating Tier-1 `docs/` with verified codebase facts, and proving all gates pass cleanly.

## Hard Constraints
1. **Keep `main` Clean (Dedicated Configuration Branch):** Never modify files or commit directly on `main` (or the repository's default branch). Always branch off the default branch onto `chore/configure-harness` (or another user-specified `chore/*`/`setup/*` branch) before making edits, leaving `main` clean for PR review and merge.
2. **Never Configure While Locked:** Before editing any protected file (`scripts/harness.env`, `docs/INVARIANTS.md`), run `./scripts/goal-status.sh` and confirm no active `harness-t1` lock tag (`harness-t1/*` or `harness-t1`) is pinned on the current branch. If locked, **halt** and escalate to `[ROLE: ORCHESTRATOR]`.
3. **No Fake or Weakened Gates:** Never configure no-op placeholders (`true`, `echo ok`, `exit 0`) for `HARNESS_BUILD_CMD`, `HARNESS_LINT_CMD`, or `HARNESS_TEST_CMD`. If a toolchain component is genuinely missing (e.g., no linter installed yet), ask the user whether to install/add one or leave that command commented out (fail-closed).
4. **Preserve Harness Invariants & Budgets:** Keep all 6 harness invariants in `docs/INVARIANTS.md` intact, keep `docs/ACTIVE_STATE.md <= 40` lines, and keep total Tier-1 `docs/ <= 6,000` tokens.
5. **Verify by Execution:** Configuration is not complete until `./scripts/check-atomic-commits.sh`, `./scripts/pre-merge-check.sh` (when configured), and `./evals/run-evals.sh --track hygiene` all exit `0`.

## Procedure

### 1. Pre-Flight Branching & Stack Discovery (Read-Only)
1. Check live harness & lock status:
   - Run `./scripts/goal-status.sh` and confirm `T1 Lock Tag: unlocked` (no active `harness-t1/*` or `harness-t1` lock).
   - Confirm working tree is clean (`git status --short`). If currently on `main` (or default branch `master`/`trunk`), create and switch to a dedicated branch before editing anything:
     ```bash
     git checkout -b chore/configure-harness
     ```
2. Inspect repository root and subdirectories for project manifests and tooling configs:
   - **Node / TypeScript:** `package.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock*`, `tsconfig.json`, `eslint*`, `biome.json`, `vitest.config.*`, `jest.config.*`, `playwright.config.*`, `cypress.config.*`
   - **Rust:** `Cargo.toml`, `rust-toolchain.toml`, `clippy.toml`
   - **Python:** `pyproject.toml`, `requirements*.txt`, `setup.cfg`, `ruff.toml`, `mypy.ini`, `pytest.ini`, `tox.ini`
   - **Go:** `go.mod`, `.golangci.yml`
   - **Java / Kotlin:** `pom.xml`, `build.gradle`, `build.gradle.kts`, `gradlew`
   - **Task Runners / Monorepos:** `Makefile`, `Justfile`, `turbo.json`, `nx.json`, `Taskfile.yml`
3. Check installed CLI versions in the environment (`node`, `npm`/`pnpm`/`yarn`, `cargo`, `python3`/`pytest`/`ruff`, `go`, `java`, etc.) and read existing scripts inside `package.json`, `Makefile`, or CI workflows so commands match what the project already uses.
4. **Stack Overlays:** If `stacks/<name>/` matches the detected stack, offer to apply it (`cp -r stacks/<name>/. .`). Either way, remove `stacks/` from the adopting repo before committing.
5. If critical choices are ambiguous (e.g., multiple packages in a monorepo, missing linter, or external DB needed for `HARNESS_INTEGRATION_CMD`), ask **at most 3** concise clarifying questions before writing.

### 2. Configure `scripts/harness.env`
Select accurate, deterministic, non-interactive commands for the detected stack:

| Stack | `HARNESS_BUILD_CMD` | `HARNESS_LINT_CMD` | `HARNESS_TEST_CMD` |
| :--- | :--- | :--- | :--- |
| **Node / TS** | `<pm> run build` (or `tsc --noEmit`) | `<pm> run lint` | `<pm> test` (non-watch / `--run`) |
| **Rust** | `cargo check --workspace` | `cargo clippy --workspace --all-targets -- -D warnings` | `cargo test --workspace` |
| **Python** | `python3 -m compileall -q .` (or `mypy .`) | `ruff check .` | `pytest` |
| **Go** | `go build ./...` | `go vet ./...` (or `golangci-lint run`) | `go test ./...` |
| **Gradle** | `./gradlew compileJava testClasses` | `./gradlew check -x test` | `./gradlew test` |
| **Maven** | `mvn -B test-compile` | `mvn -B checkstyle:check` | `mvn -B test` |

- Set `HARNESS_INTEGRATION_CMD` and `HARNESS_E2E_CMD` only if real integration or E2E suites exist (e.g., `npx playwright test`, `pytest tests/integration`); otherwise leave them commented out.
- Preserve `HARNESS_MAX_LOOP_ATTEMPTS` (default `3`), `HARNESS_T1_TAG` (`harness-t1`), `HARNESS_T5_DEMO_MEDIA_DIR` (`docs/media`), `HARNESS_COMMIT_DEMO_MEDIA` (`true`; set `false` for artifact-only repos), `HARNESS_T5_MAX_VIDEO_MB` (`15`), `HARNESS_DEFAULT_MODEL` (`inherit`), and per-agent `HARNESS_MODEL_*` defaults (`inherit` for all coding/control roles, `flash` for `HARNESS_MODEL_BROWSER`).
- **Recommended Tiered Tuning (Optional):** Keep `inherit` by default, and recommend overriding `HARNESS_MODEL_ARCHITECT="pro"` (`T1` contract depth) and `HARNESS_MODEL_VERIFIER="pro"` (`T5` bypass + visual audits) when the user primarily runs medium/fast models on `T2`–`T4`/`T6`.

### 3. Hydrate Tier-1 `docs/` In Place
Replace template placeholders in `docs/` with concise, factual project details (never copy raw directory listings or verbose prose):
- **`docs/PRODUCT.md`:** Mission, core capabilities, explicit Non-Goals, and critical user journeys.
- **`docs/ARCHITECTURE.md`:** Actual runtime/stack, directory-to-track ownership (`T2` domain, `T3` API/persistence, `T3b` UI/client), and dependency rules.
- **`docs/INVARIANTS.md`:** Append concrete domain/security/data invariants below the 6 harness invariants.
- **`docs/CONTRACTS.md`:** Document the repo's `*contract*` test naming/location convention (e.g., `tests/*contract*`) and register existing public interfaces/APIs.
- **`docs/ACTIVE_STATE.md`:** Set `Build/Lint/Test Config` to `scripts/harness.env (configured)` and remove the unconfigured blocker; verify `<= 40` lines.
- **`docs/design/UI_UX.md` (Optional Tier-2, UI repos only):** If the repo has a UI, hydrate it in place (`<= 100` lines, linking real theme token files rather than duplicating CSS); if the repo is headless/CLI, remove it (`git rm -r docs/design/`).
- **`docs/system/{FUNCTIONAL,TECHNICAL}.md` (Tier-2, home of all diagrams):** Hydrate Mermaid flowcharts/state machines/sequence diagrams (`<= 150` lines per file) so `T1` has deep context before contract lock. Never remove `docs/system/` (`E4-08` requires it); for a tiny repo, replace the placeholders with a short overview and draw only what exists.
- **Diagram rules (all docs, `E4-11`):** Diagrams are Mermaid only (fenced ```` ```mermaid ```` blocks; no exported PNG/SVG). Tier-1 `docs/*.md` stay prose only and link to `docs/system/` instead of drawing.

### 4. Check CI Gate Alignment & Opt-In Local Git Hooks
- Inspect `.github/workflows/harness-gate.yml`.
- If `scripts/harness.env` uses a runtime or package installation step not preinstalled on `ubuntu-latest` (e.g., `actions/setup-node` + `npm ci`, `actions/setup-python` + `pip install`, `dtolnay/rust-toolchain`, `actions/setup-go`), add the minimal setup and dependency-install steps before `./scripts/pre-merge-check.sh`.
- Offer to install opt-in local git hooks via `./scripts/install-hooks.sh` (enforces `pre-commit` protected paths and `commit-msg` Conventional Commits locally; skips cleanly if the repo already uses Husky/Lefthook/pre-commit).

### 5. Commit Atomically, Verify & Report Readiness
1. Commit configuration changes atomically on `chore/configure-harness` per `.agents/skills/atomic-commits/SKILL.md` (e.g., `chore(harness): configure <stack> gates and Tier-1 docs`), leaving `main` untouched.
2. Run `./scripts/check-atomic-commits.sh` and confirm `exit 0`.
3. Run `./scripts/pre-merge-check.sh` and confirm `exit 0` (if all three required commands were configured).
4. Run `./evals/run-evals.sh --track hygiene` and confirm `exit 0` (`E1` mechanical checks + `E4` Tier-1 line/token budgets).
5. Report a concise summary:
   - Configuration branch created (`chore/configure-harness`) and commit SHA (ready for PR / merge into `main`)
   - Detected stack & toolchain versions
   - Configured `scripts/harness.env` commands & model defaults
   - Updated Tier-1 `docs/` + current `ACTIVE_STATE.md` line count and `docs/` token count
   - CI workflow / local hook updates (if any) and verification gate results
   - Next step: merge the configuration PR into `main`, then run `/draft-goal "<your idea>"` to start `GOAL-001`.
