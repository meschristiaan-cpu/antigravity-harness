#!/usr/bin/env bash
set -euo pipefail

# E1 Offline Fault-Injection Self-Test Suite (12 Checks)
# Runs in isolated temporary git repositories so the workspace is never mutated.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

TMP_BASE="$(mktemp -d)"
trap 'rm -rf "$TMP_BASE"' EXIT

PASSED=0
FAILED=0

pass() {
  PASSED=$((PASSED + 1))
  echo "  [PASS] $1"
}

fail() {
  FAILED=$((FAILED + 1))
  echo "  [FAIL] $1" >&2
}

init_sandbox_repo() {
  local dir="$1"
  mkdir -p "$dir/scripts" "$dir/docs" "$dir/goals/GOAL-001" "$dir/tests" "$dir/src"
  cp "$SCRIPT_DIR"/*.sh "$dir/scripts/"
  cp "$SCRIPT_DIR/harness.env" "$dir/scripts/harness.env"
  chmod +x "$dir/scripts"/*.sh

  cat > "$dir/docs/INVARIANTS.md" <<'EOF'
# Invariants
1. Never break contracts.
EOF
  cat > "$dir/goals/GOAL-001/spec.md" <<'EOF'
# Spec GOAL-001
- AC-1: Example behavior
EOF
  cat > "$dir/tests/app_contract.test" <<'EOF'
contract_v1=true
EOF
  cat > "$dir/src/app.txt" <<'EOF'
hello
EOF

  (
    cd "$dir"
    git init -q -b main
    git config user.email "harness-test@example.com"
    git config user.name "Harness Test"
    git add -A
    git commit -q -m "Initial T1 commit"
  )
}

echo "Running E1 Offline Fault-Injection Self-Tests (12 checks)..."

# ------------------------------------------------------------------------------
# E1-01: Fail-closed harness.env blocks pre-merge-check.sh when unconfigured
# ------------------------------------------------------------------------------
R1="$TMP_BASE/r1"
init_sandbox_repo "$R1"
# Ensure no inherited env vars leak into fail-closed check
set +e
(
  cd "$R1"
  unset HARNESS_BUILD_CMD HARNESS_LINT_CMD HARNESS_TEST_CMD HARNESS_INTEGRATION_CMD HARNESS_E2E_CMD
  # Write explicit commented-out fail-closed harness.env
  cat > scripts/harness.env <<'EOF'
# HARNESS_BUILD_CMD=""
# HARNESS_LINT_CMD=""
# HARNESS_TEST_CMD=""
HARNESS_MAX_LOOP_ATTEMPTS=3
EOF
  ./scripts/pre-merge-check.sh >/dev/null 2>&1
)
RC=$?
set -e
if (( RC != 0 )); then
  pass "E1-01 Fail-closed harness.env rejects unconfigured pre-merge-check.sh (exit ${RC})"
else
  fail "E1-01 Expected pre-merge-check.sh to fail closed when commands are unset, got exit 0"
fi

# ------------------------------------------------------------------------------
# E1-02: lock-t1.sh pins harness-t1/GOAL-001 and non-protected edit passes
# ------------------------------------------------------------------------------
R2="$TMP_BASE/r2"
init_sandbox_repo "$R2"
set +e
(
  cd "$R2"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1 \
    && git rev-parse --verify --quiet refs/tags/harness-t1/GOAL-001 >/dev/null \
    && echo "updated" >> src/app.txt \
    && ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-02 lock-t1.sh pins harness-t1/GOAL-001 and allows non-protected src/ edits"
else
  fail "E1-02 Expected lock-t1.sh + non-protected edit to pass (exit 0), got exit ${RC}"
fi

# ------------------------------------------------------------------------------
# E1-03: Unstaged edit to *contract* test blocked with exit 2
# ------------------------------------------------------------------------------
R3="$TMP_BASE/r3"
init_sandbox_repo "$R3"
set +e
(
  cd "$R3"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo "# tampered" >> tests/app_contract.test
  ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC=$?
set -e
if (( RC == 2 )); then
  pass "E1-03 Unstaged tamper of *contract* test blocked (exit 2)"
else
  fail "E1-03 Expected exit 2 on unstaged *contract* edit, got exit ${RC}"
fi

# ------------------------------------------------------------------------------
# E1-04: Staged edit to goals/*/spec.md blocked with exit 2
# ------------------------------------------------------------------------------
R4="$TMP_BASE/r4"
init_sandbox_repo "$R4"
set +e
(
  cd "$R4"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo "- weakened AC" >> goals/GOAL-001/spec.md
  git add goals/GOAL-001/spec.md
  ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC=$?
set -e
if (( RC == 2 )); then
  pass "E1-04 Staged tamper of goals/*/spec.md blocked (exit 2)"
else
  fail "E1-04 Expected exit 2 on staged goals/*/spec.md edit, got exit ${RC}"
fi

# ------------------------------------------------------------------------------
# E1-05: Committed edit to docs/INVARIANTS.md blocked with exit 2
# ------------------------------------------------------------------------------
R5="$TMP_BASE/r5"
init_sandbox_repo "$R5"
set +e
(
  cd "$R5"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo "2. Weakened invariant" >> docs/INVARIANTS.md
  git add docs/INVARIANTS.md
  git commit -q -m "Attempted invariant tamper"
  ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC=$?
set -e
if (( RC == 2 )); then
  pass "E1-05 Committed tamper of docs/INVARIANTS.md blocked (exit 2)"
else
  fail "E1-05 Expected exit 2 on committed docs/INVARIANTS.md edit, got exit ${RC}"
fi

# ------------------------------------------------------------------------------
# E1-06: Tamper of scripts/harness.env and scripts/*.sh blocked with exit 2
# ------------------------------------------------------------------------------
R6="$TMP_BASE/r6"
init_sandbox_repo "$R6"
set +e
(
  cd "$R6"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo 'HARNESS_TEST_CMD="true"' >> scripts/harness.env
  ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC_ENV=$?
(
  cd "$R6"
  git checkout -- scripts/harness.env
  echo '# bypass' >> scripts/pre-merge-check.sh
  ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC_SH=$?
set -e
if (( RC_ENV == 2 && RC_SH == 2 )); then
  pass "E1-06 Tamper of scripts/harness.env and scripts/*.sh blocked (exit 2)"
else
  fail "E1-06 Expected exit 2 for both harness.env (${RC_ENV}) and scripts/*.sh (${RC_SH})"
fi

# ------------------------------------------------------------------------------
# E1-07: Untracked protected files (*contract* test / scripts/*.sh) blocked (exit 2)
# ------------------------------------------------------------------------------
R7="$TMP_BASE/r7"
init_sandbox_repo "$R7"
set +e
(
  cd "$R7"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo "fake" > tests/override_contract.test
  ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC_CONTRACT=$?
(
  cd "$R7"
  rm -f tests/override_contract.test
  echo "#!/usr/bin/env bash" > scripts/sneaky.sh
  ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC_SCRIPT=$?
set -e
if (( RC_CONTRACT == 2 && RC_SCRIPT == 2 )); then
  pass "E1-07 Untracked protected *contract* and scripts/*.sh files blocked (exit 2)"
else
  fail "E1-07 Expected exit 2 for untracked *contract* (${RC_CONTRACT}) and scripts/*.sh (${RC_SCRIPT})"
fi

# ------------------------------------------------------------------------------
# E1-08: tdd-loop.sh circuit breaker (exit 3) persisted in .git/harness-loop-attempts & --reset
# ------------------------------------------------------------------------------
R8="$TMP_BASE/r8"
init_sandbox_repo "$R8"
set +e
(
  cd "$R8"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  export HARNESS_MAX_LOOP_ATTEMPTS=2
  ./scripts/tdd-loop.sh "false" >/dev/null 2>&1; rc1=$?
  ./scripts/tdd-loop.sh "false" >/dev/null 2>&1; rc2=$?
  ./scripts/tdd-loop.sh "true"  >/dev/null 2>&1; rc3=$?
  test -f .git/harness-loop-attempts; has_file=$?
  ./scripts/tdd-loop.sh --reset >/dev/null 2>&1; rc_reset=$?
  ./scripts/tdd-loop.sh "true"  >/dev/null 2>&1; rc_pass=$?
  if (( rc1 == 1 && rc2 == 3 && rc3 == 3 && has_file == 0 && rc_reset == 0 && rc_pass == 0 )) && [[ ! -f .git/harness-loop-attempts ]]; then
    exit 0
  fi
  echo "DEBUG: rc1=$rc1 rc2=$rc2 rc3=$rc3 has_file=$has_file rc_reset=$rc_reset rc_pass=$rc_pass" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-08 tdd-loop.sh persists attempts, trips exit 3 circuit breaker, and recovers via --reset"
else
  fail "E1-08 tdd-loop.sh circuit-breaker/reset sequence failed"
fi

# ------------------------------------------------------------------------------
# E1-09: pre-merge-check.sh passes when configured cleanly, fails (exit 2) on tamper
# ------------------------------------------------------------------------------
R9="$TMP_BASE/r9"
init_sandbox_repo "$R9"
set +e
(
  cd "$R9"
  cat > scripts/harness.env <<'EOF'
HARNESS_BUILD_CMD="true"
HARNESS_LINT_CMD="true"
HARNESS_TEST_CMD="true"
HARNESS_INTEGRATION_CMD="true"
HARNESS_E2E_CMD="true"
HARNESS_MAX_LOOP_ATTEMPTS=3
EOF
  git add scripts/harness.env
  git commit -q -m "Configure harness.env prior to T1 lock"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo "impl" >> src/app.txt
  git add src/app.txt
  git commit -q -m "feat(src): implement app feature"
  ./scripts/pre-merge-check.sh >/dev/null 2>&1; rc_clean=$?
  echo "tamper" >> tests/app_contract.test
  ./scripts/pre-merge-check.sh >/dev/null 2>&1; rc_tamper=$?
  if (( rc_clean == 0 && rc_tamper == 2 )); then
    exit 0
  fi
  echo "DEBUG: rc_clean=$rc_clean rc_tamper=$rc_tamper" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-09 pre-merge-check.sh passes on clean configured repo and blocks tamper (exit 2)"
else
  fail "E1-09 pre-merge-check.sh end-to-end verification failed"
fi

# ------------------------------------------------------------------------------
# E1-10: check-atomic-commits.sh rejects WIP, non-conventional, and mixed commits (exit 4)
# ------------------------------------------------------------------------------
R10="$TMP_BASE/r10"
init_sandbox_repo "$R10"
set +e
(
  cd "$R10"
  git checkout -q -b goal/GOAL-001
  # 1) WIP commit must fail with exit 4
  echo "a" >> src/app.txt && git add src/app.txt && git commit -q -m "WIP: half baked"
  ./scripts/check-atomic-commits.sh main >/dev/null 2>&1; rc_wip=$?

  # 2) Non-conventional commit must fail with exit 4
  git reset -q --hard main
  echo "b" >> src/app.txt && git add src/app.txt && git commit -q -m "updated stuff"
  ./scripts/check-atomic-commits.sh main >/dev/null 2>&1; rc_nonconv=$?

  # 3) Mixed harness + app source commit must fail with exit 4
  git reset -q --hard main
  mkdir -p .agents/skills/demo
  echo "c" >> src/app.txt && echo "# demo" > .agents/skills/demo/SKILL.md
  git add src/app.txt .agents/skills/demo/SKILL.md
  git commit -q -m "feat(all): mix harness and app code"
  ./scripts/check-atomic-commits.sh main >/dev/null 2>&1; rc_mixed=$?

  # 4) Clean atomic Conventional Commit must pass with exit 0
  git reset -q --hard main
  echo "d" >> src/app.txt && git add src/app.txt
  git commit -q -m "feat(app): add clean atomic change"
  ./scripts/check-atomic-commits.sh main >/dev/null 2>&1; rc_good=$?

  if (( rc_wip == 4 && rc_nonconv == 4 && rc_mixed == 4 && rc_good == 0 )); then
    exit 0
  fi
  echo "DEBUG: rc_wip=$rc_wip rc_nonconv=$rc_nonconv rc_mixed=$rc_mixed rc_good=$rc_good" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-10 check-atomic-commits.sh blocks WIP/non-conventional/mixed commits (exit 4) and passes clean atomic commits"
else
  fail "E1-10 check-atomic-commits.sh fault-injection test failed"
fi

# ------------------------------------------------------------------------------
# E1-11: Concurrent goal-scoped locks (harness-t1/GOAL-001 & GOAL-002) + swarm branch resolution
# ------------------------------------------------------------------------------
R11="$TMP_BASE/r11"
init_sandbox_repo "$R11"
set +e
(
  cd "$R11"
  git checkout -q -b goal/GOAL-001
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1; rc_lock1=$?

  # Concurrent goal branch GOAL-002 from main must not collide with GOAL-001
  git checkout -q -b goal/GOAL-002 main
  mkdir -p goals/GOAL-002
  echo "# Spec GOAL-002" > goals/GOAL-002/spec.md
  echo "contract_v2=true" > tests/goal2_contract.test
  git add goals/GOAL-002/spec.md tests/goal2_contract.test
  git commit -q -m "test(GOAL-002): lock T1 contract"
  ./scripts/lock-t1.sh GOAL-002 >/dev/null 2>&1; rc_lock2=$?

  # Clean edit on GOAL-002 passes while GOAL-001 lock also exists
  echo "g2" >> src/app.txt
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_g2_clean=$?
  git checkout -- src/app.txt

  # Swarm branch goal/GOAL-001-t2 resolves harness-t1/GOAL-001 and blocks tamper
  git checkout -q -b goal/GOAL-001-t2 goal/GOAL-001
  echo "tamper" >> tests/app_contract.test
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_swarm_tamper=$?

  if (( rc_lock1 == 0 && rc_lock2 == 0 && rc_g2_clean == 0 && rc_swarm_tamper == 2 )); then
    exit 0
  fi
  echo "DEBUG: rc_lock1=$rc_lock1 rc_lock2=$rc_lock2 rc_g2_clean=$rc_g2_clean rc_swarm_tamper=$rc_swarm_tamper" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-11 Concurrent goal-scoped locks (GOAL-001/GOAL-002) and swarm branch resolution work without collision"
else
  fail "E1-11 Concurrent goal-scoped lock test failed"
fi

# ------------------------------------------------------------------------------
# E1-12: install-hooks.sh blocks protected-path and WIP commits locally & uninstalls cleanly
# ------------------------------------------------------------------------------
R12="$TMP_BASE/r12"
init_sandbox_repo "$R12"
set +e
(
  cd "$R12"
  git checkout -q -b goal/GOAL-001
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  ./scripts/install-hooks.sh >/dev/null 2>&1; rc_install=$?

  # 1) pre-commit blocks committing tampered *contract* file
  echo "tamper" >> tests/app_contract.test
  git add tests/app_contract.test
  git commit -q -m "test(app): illegal tamper" >/dev/null 2>&1; rc_tamper_commit=$?
  git reset -q HEAD tests/app_contract.test
  git checkout -- tests/app_contract.test

  # 2) commit-msg blocks WIP subject on clean src/ change
  echo "ok" >> src/app.txt
  git add src/app.txt
  git commit -q -m "WIP: bad message" >/dev/null 2>&1; rc_wip_commit=$?

  # 3) Clean Conventional Commit on src/ succeeds
  git commit -q -m "feat(app): clean hooked commit" >/dev/null 2>&1; rc_clean_commit=$?

  # 4) --uninstall removes harness hooks cleanly
  ./scripts/install-hooks.sh --uninstall >/dev/null 2>&1; rc_uninstall=$?
  test ! -f .git/hooks/pre-commit && test ! -f .git/hooks/commit-msg; rc_gone=$?

  if (( rc_install == 0 && rc_tamper_commit != 0 && rc_wip_commit != 0 && rc_clean_commit == 0 && rc_uninstall == 0 && rc_gone == 0 )); then
    exit 0
  fi
  echo "DEBUG: rc_install=$rc_install rc_tamper_commit=$rc_tamper_commit rc_wip_commit=$rc_wip_commit rc_clean_commit=$rc_clean_commit rc_uninstall=$rc_uninstall rc_gone=$rc_gone" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-12 install-hooks.sh enforces pre-commit + commit-msg locally and uninstalls cleanly"
else
  fail "E1-12 install-hooks.sh fault-injection test failed"
fi

echo "E1 Summary: ${PASSED}/12 passed, ${FAILED} failed."
if (( FAILED > 0 )); then
  exit 1
fi
exit 0
