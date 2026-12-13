---
name: project-configuration
description: Configures the Antigravity Agentic Engineering Harness for a specific repository. Inspects project manifests and tooling, configures fail-closed build/lint/test/integration/E2E commands in scripts/harness.env, hydrates Tier-1 docs/ within token and line budgets, checks CI toolchain alignment, and verifies pre-merge-check.sh and hygiene evals pass.
---

# Project Configuration (`[ROLE: CONFIGURATOR]`)

## Objective
Adapt the stack-agnostic **Antigravity Agentic Engineering Harness** to a concrete repository by wiring real build, lint, test, and full-pyramid commands in `scripts/harness.env`, hydrating Tier-1 `docs/` with verified codebase facts, and proving all gates pass cleanly.

## Hard Constraints
1. **Never Configure While Locked:** Before editing any protected file (`scripts/harness.env`, `docs/INVARIANTS.md`), verify `harness-t1` is **not** pinned (`git rev-parse --verify --quiet refs/tags/harness-t1`). If pinned, **halt** and escalate to `[ROLE: ORCHESTRATOR]`.
2. **No Fake or Weakened Gates:** Never configure no-op placeholders (`true`, `echo ok`, `exit 0`) for `HARNESS_BUILD_CMD`, `HARNESS_LINT_CMD`, or `HARNESS_TEST_CMD`. If a toolchain component is genuinely missing (e.g., no linter installed yet), ask the user whether to install/add one or leave that command commented out (fail-closed).
3. **Preserve Harness Invariants & Budgets:** Keep all 5 harness invariants in `docs/INVARIANTS.md` intact, keep `docs/ACTIVE_STATE.md <= 40` lines, and keep total Tier-1 `docs/ <= 6,000` tokens.
4. **Verify by Execution:** Configuration is not complete until `./scripts/pre-merge-check.sh` (when configured) and `./evals/run-evals.sh --track hygiene` both exit `0`.

## Procedure

### 1. Pre-Flight & Stack Discovery (Read-Only)
1. Check lock status:
   - Run `git rev-parse --verify --quiet refs/tags/harness-t1` (must not exist).
2. Inspect repository root and subdirectories for project manifests and tooling configs:
   - **Node / TypeScript:** `package.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock*`, `tsconfig.json`, `eslint*`, `biome.json`, `vitest.config.*`, `jest.config.*`, `playwright.config.*`, `cypress.config.*`
   - **Rust:** `Cargo.toml`, `rust-toolchain.toml`, `clippy.toml`
   - **Python:** `pyproject.toml`, `requirements*.txt`, `setup.cfg`, `ruff.toml`, `mypy.ini`, `pytest.ini`, `tox.ini`
   - **Go:** `go.mod`, `.golangci.yml`
   - **Java / Kotlin:** `pom.xml`, `build.gradle`, `build.gradle.kts`, `gradlew`
   - **Task Runners / Monorepos:** `Makefile`, `Justfile`, `turbo.json`, `nx.json`, `Taskfile.yml`
3. Check installed CLI versions in the environment (`node`, `npm`/`pnpm`/`yarn`, `cargo`, `python3`/`pytest`/`ruff`, `go`, `java`, etc.) and read existing scripts inside `package.json`, `Makefile`, or CI workflows so commands match what the project already uses.
4. If critical choices are ambiguous (e.g., multiple packages in a monorepo, missing linter, or external DB needed for `HARNESS_INTEGRATION_CMD`), ask **at most 3** concise clarifying questions before writing.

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
- Preserve `HARNESS_MAX_LOOP_ATTEMPTS` (default `3`), `HARNESS_T1_TAG` (`harness-t1`), `HARNESS_DEFAULT_MODEL` (`inherit`), and per-agent `HARNESS_MODEL_*` defaults (`inherit` for all coding/control roles, `flash` for `HARNESS_MODEL_BROWSER`) unless the user explicitly asks to tune per-role tiers.

### 3. Hydrate Tier-1 `docs/` In Place
Replace template placeholders in `docs/` with concise, factual project details (never copy raw directory listings or verbose prose):
- **`docs/PRODUCT.md`:** Mission, core capabilities, explicit Non-Goals, and critical user journeys.
- **`docs/ARCHITECTURE.md`:** Actual runtime/stack, directory-to-track ownership (`T2` domain, `T3` API/persistence, `T3b` UI/client), and dependency rules.
- **`docs/INVARIANTS.md`:** Append concrete domain/security/data invariants below the 5 harness invariants.
- **`docs/CONTRACTS.md`:** Document the repo's `*contract*` test naming/location convention (e.g., `tests/*contract*`) and register existing public interfaces/APIs.
- **`docs/ACTIVE_STATE.md`:** Set `Build/Lint/Test Config` to `scripts/harness.env (configured)` and remove the unconfigured blocker; verify `<= 40` lines.

### 4. Check CI Gate Alignment & Opt-In Local Git Hooks
- Inspect `.github/workflows/harness-gate.yml`.
- If `scripts/harness.env` uses a runtime or package installation step not preinstalled on `ubuntu-latest` (e.g., `actions/setup-node` + `npm ci`, `actions/setup-python` + `pip install`, `dtolnay/rust-toolchain`, `actions/setup-go`), add the minimal setup and dependency-install steps before `./scripts/pre-merge-check.sh`.
- Offer to install opt-in local git hooks via `./scripts/install-hooks.sh` (enforces `pre-commit` protected paths and `commit-msg` Conventional Commits locally; skips cleanly if the repo already uses Husky/Lefthook/pre-commit).

### 5. Verify & Report Readiness
1. Run `./scripts/pre-merge-check.sh` and confirm `exit 0` (if all three required commands were configured).
2. Run `./evals/run-evals.sh --track hygiene` and confirm `exit 0` (`E1` 9/9 mechanical checks + `E4` Tier-1 line/token budgets).
3. Report a concise summary:
   - Detected stack & toolchain versions
   - Configured `scripts/harness.env` commands
   - Updated Tier-1 `docs/` + current `ACTIVE_STATE.md` line count and `docs/` token count
   - CI workflow updates (if any) and verification gate results
   - Next step: run `/draft-goal "<your idea>"` to start `GOAL-001`.
