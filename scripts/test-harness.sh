#!/usr/bin/env bash
set -euo pipefail

# E1 Offline Fault-Injection Self-Test Suite (33 Checks)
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
  # Sandboxes start unconfigured, as in the template, even when a downstream project has set its gate commands
  grep -vE '^[[:space:]]*HARNESS_[A-Z0-9_]*_CMD=' "$SCRIPT_DIR/harness.env" > "$dir/scripts/harness.env" || true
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

echo "Running E1 Offline Fault-Injection Self-Tests (33 checks)..."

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
# E1-02: lock-t1.sh commits goals/GOAL-001/t1.lock and non-protected edit passes
# ------------------------------------------------------------------------------
R2="$TMP_BASE/r2"
init_sandbox_repo "$R2"
set +e
(
  cd "$R2"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1 \
    && [[ "$(git show HEAD:goals/GOAL-001/t1.lock)" == "$(git rev-parse HEAD~1)" ]] \
    && [[ -z "$(git tag)" ]] \
    && echo "updated" >> src/app.txt \
    && ./scripts/check-protected-paths.sh >/dev/null 2>&1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-02 lock-t1.sh commits goals/GOAL-001/t1.lock (no tag) and allows non-protected src/ edits"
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

  # 3b) AGENTS.md counts as a harness control file too
  git reset -q --hard main
  echo "e" >> src/app.txt && echo "# Agents" > AGENTS.md
  git add src/app.txt AGENTS.md
  git commit -q -m "feat(all): mix AGENTS.md and app code"
  ./scripts/check-atomic-commits.sh main >/dev/null 2>&1; rc_mixed_agents=$?

  # 4) Clean atomic Conventional Commit must pass with exit 0
  git reset -q --hard main
  echo "d" >> src/app.txt && git add src/app.txt
  git commit -q -m "feat(app): add clean atomic change"
  ./scripts/check-atomic-commits.sh main >/dev/null 2>&1; rc_good=$?

  if (( rc_wip == 4 && rc_nonconv == 4 && rc_mixed == 4 && rc_mixed_agents == 4 && rc_good == 0 )); then
    exit 0
  fi
  echo "DEBUG: rc_wip=$rc_wip rc_nonconv=$rc_nonconv rc_mixed=$rc_mixed rc_mixed_agents=$rc_mixed_agents rc_good=$rc_good" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-10 check-atomic-commits.sh blocks WIP/non-conventional/mixed commits, AGENTS.md included (exit 4), and passes clean atomic commits"
else
  fail "E1-10 check-atomic-commits.sh fault-injection test failed"
fi

# ------------------------------------------------------------------------------
# E1-11: Concurrent goal-scoped locks (goals/GOAL-001 & GOAL-002 t1.lock) + track branch resolution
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

  # Track branch goal/GOAL-001-t2 resolves the GOAL-001 lock and blocks tamper
  git checkout -q -b goal/GOAL-001-t2 goal/GOAL-001
  echo "tamper" >> tests/app_contract.test
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_track_tamper=$?

  if (( rc_lock1 == 0 && rc_lock2 == 0 && rc_g2_clean == 0 && rc_track_tamper == 2 )); then
    exit 0
  fi
  echo "DEBUG: rc_lock1=$rc_lock1 rc_lock2=$rc_lock2 rc_g2_clean=$rc_g2_clean rc_track_tamper=$rc_track_tamper" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-11 Concurrent goal-scoped locks (GOAL-001/GOAL-002) and track branch resolution work without collision"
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

# ------------------------------------------------------------------------------
# E1-13: Contract-test precision (reject skill-only match; allow domain src/models/contract.ts; block colocated *.contract.spec.ts)
# ------------------------------------------------------------------------------
R13="$TMP_BASE/r13"
init_sandbox_repo "$R13"
set +e
(
  cd "$R13"
  # Remove contract test and add skill + domain file with "contract" in path
  git rm -q tests/app_contract.test
  mkdir -p .agents/skills/contract-red-lock src/models src/api
  echo "# skill" > .agents/skills/contract-red-lock/SKILL.md
  echo "export interface Contract {}" > src/models/contract.ts
  git add -A && git commit -q -m "chore(setup): add skill and domain contract model"

  # 1) lock-t1.sh MUST fail when no real *contract* test exists
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1; rc_no_test=$?

  # 2) Add colocated contract spec, lock, then edit domain src/models/contract.ts (must PASS)
  echo "spec" > src/api/billing.contract.spec.ts
  git add src/api/billing.contract.spec.ts && git commit -q -m "test(GOAL-001): add contract spec"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1; rc_locked=$?
  echo "// domain update" >> src/models/contract.ts
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_domain_ok=$?

  # 3) Editing colocated contract spec MUST block (exit 2)
  echo "// tamper" >> src/api/billing.contract.spec.ts
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_spec_blocked=$?

  if (( rc_no_test != 0 && rc_locked == 0 && rc_domain_ok == 0 && rc_spec_blocked == 2 )); then
    exit 0
  fi
  echo "DEBUG: rc_no_test=$rc_no_test rc_locked=$rc_locked rc_domain_ok=$rc_domain_ok rc_spec_blocked=$rc_spec_blocked" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-13 Contract-test matching rejects skill-only repos, allows domain src/models/contract.ts, and blocks colocated *.contract.spec.ts"
else
  fail "E1-13 Contract-test precision check failed"
fi

# ------------------------------------------------------------------------------
# E1-14: T6 unlock-before-rm works with local git hooks + tdd-loop handles multi-arg commands
# ------------------------------------------------------------------------------
R14="$TMP_BASE/r14"
init_sandbox_repo "$R14"
set +e
(
  cd "$R14"
  git checkout -q -b goal/GOAL-001
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  ./scripts/install-hooks.sh >/dev/null 2>&1

  # Multi-arg tdd-loop invocation must not drop args
  ./scripts/tdd-loop.sh test 1 -eq 2 >/dev/null 2>&1; rc_multi_fail=$?
  ./scripts/tdd-loop.sh test 1 -eq 1 >/dev/null 2>&1; rc_multi_pass=$?

  # T6 closeout: rm goals/GOAL-001 while still locked must be blocked by pre-commit
  git rm -qr goals/GOAL-001
  git commit -q -m "docs(GOAL-001): close goal before unlock" >/dev/null 2>&1; rc_locked_close=$?

  # After releasing the lock (post-T5 PASS) in its own commit, T6 closeout commit succeeds
  git reset -q HEAD && git checkout -q -- goals
  ./scripts/lock-t1.sh GOAL-001 --release >/dev/null 2>&1
  git rm -qr goals/GOAL-001
  git commit -q -m "docs(GOAL-001): curate Tier-1 docs and close goal" >/dev/null 2>&1; rc_unlocked_close=$?

  if (( rc_multi_fail == 1 && rc_multi_pass == 0 && rc_locked_close != 0 && rc_unlocked_close == 0 )); then
    exit 0
  fi
  echo "DEBUG: rc_multi_fail=$rc_multi_fail rc_multi_pass=$rc_multi_pass rc_locked_close=$rc_locked_close rc_unlocked_close=$rc_unlocked_close" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-14 T6 unlock-before-closeout works with hooks installed and tdd-loop preserves multi-arg commands"
else
  fail "E1-14 T6 unlock / multi-arg tdd-loop test failed"
fi

# ------------------------------------------------------------------------------
# E1-15: lock-t1.sh --verify-red rejects vacuous passing tests and locks genuine Red tests
# ------------------------------------------------------------------------------
R15="$TMP_BASE/r15"
init_sandbox_repo "$R15"
set +e
(
  cd "$R15"
  # 1) Passing test must fail --verify-red and NOT pin tag
  ./scripts/lock-t1.sh GOAL-001 --verify-red "true" >/dev/null 2>&1; rc_green_blocked=$?
  git cat-file -e HEAD:goals/GOAL-001/t1.lock 2>/dev/null; rc_tag_absent=$?

  # 2) Failing test must satisfy --verify-red and commit the GOAL-001 lock
  ./scripts/lock-t1.sh GOAL-001 --verify-red "false" >/dev/null 2>&1; rc_red_locked=$?
  git cat-file -e HEAD:goals/GOAL-001/t1.lock 2>/dev/null; rc_tag_present=$?

  if (( rc_green_blocked != 0 && rc_tag_absent != 0 && rc_red_locked == 0 && rc_tag_present == 0 )); then
    exit 0
  fi
  echo "DEBUG: rc_green_blocked=$rc_green_blocked rc_tag_absent=$rc_tag_absent rc_red_locked=$rc_red_locked rc_tag_present=$rc_tag_present" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-15 lock-t1.sh --verify-red rejects premature passing tests and pins genuine Red tests"
else
  fail "E1-15 lock-t1.sh --verify-red test failed"
fi

# ------------------------------------------------------------------------------
# E1-16: goal-status.sh reports accurate live Git ground truth for session resumption
# ------------------------------------------------------------------------------
R16="$TMP_BASE/r16"
init_sandbox_repo "$R16"
set +e
(
  cd "$R16"
  echo "# Active State" > docs/ACTIVE_STATE.md
  git add docs/ACTIVE_STATE.md && git commit -q -m "docs(state): add active state"
  git checkout -q -b goal/GOAL-001
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo "work" >> src/app.txt
  git add src/app.txt && git commit -q -m "feat(app): first track commit"
  ./scripts/tdd-loop.sh "false" >/dev/null 2>&1 || true
  printf -- '- **Next:** T3 (stages/T2-T4.md)\n' > goals/GOAL-001/progress.md

  OUT="$(./scripts/goal-status.sh)"
  grep -q "Active Goal:         GOAL-001" <<< "$OUT" \
    && grep -q "Progress Next:       T3 (stages/T2-T4.md)" <<< "$OUT" \
    && grep -q "resume at T3" <<< "$OUT" \
    && grep -q "T1 Lock:            goals/GOAL-001/t1.lock" <<< "$OUT" \
    && grep -q "Commits Since Lock:  1" <<< "$OUT" \
    && grep -q "TDD Loop Attempts:   1/3" <<< "$OUT" \
    && grep -q "Protected Paths:     OK" <<< "$OUT" \
    && grep -q "Default Model:       inherit" <<< "$OUT"
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-16 goal-status.sh accurately reports branch, lock, commits, loop attempts, protected status, and the progress.md Next: pointer"
else
  fail "E1-16 goal-status.sh snapshot check failed"
fi

# ------------------------------------------------------------------------------
# E1-17: sync-harness.sh updates core files safely, preserves harness.env/docs/, and blocks when locked
# ------------------------------------------------------------------------------
R17_UP="$TMP_BASE/r17_upstream"
R17_DOWN="$TMP_BASE/r17_downstream"
init_sandbox_repo "$R17_UP"
init_sandbox_repo "$R17_DOWN"
set +e
(
  # Prepare mock upstream repo
  cd "$R17_UP"
  mkdir -p .antigravity .agents/skills/demo .claude/agents goals/GOAL-TEMPLATE evals
  echo "# Upstream AGENTS v2" > AGENTS.md
  echo "# Upstream CLAUDE v2" > CLAUDE.md
  echo "# Upstream Rules v2" > .antigravity/rules.md
  echo "# Demo Skill v2" > .agents/skills/demo/SKILL.md
  echo "# Verifier Agent v2" > .claude/agents/verifier.md
  echo "# Upstream Template" > goals/GOAL-TEMPLATE/spec.md
  cat > evals/run-evals.sh <<'EOF'
#!/usr/bin/env bash
exit 0
EOF
  chmod +x evals/run-evals.sh
  echo "HARNESS_BUILD_CMD=UPSTREAM_SHOULD_NOT_OVERWRITE" > scripts/harness.env
  echo "# UPSTREAM PRODUCT SHOULD NOT OVERWRITE" > docs/PRODUCT.md
  git add -A && git commit -q -m "chore(upstream): release harness v2"

  # Prepare downstream adopting repo with project-owned config, docs, project-lessons & local Claude settings
  cd "$R17_DOWN"
  mkdir -p .agents/skills/project-lessons .claude
  echo "# Old AGENTS v1" > AGENTS.md
  echo 'HARNESS_BUILD_CMD="custom-project-build"' > scripts/harness.env
  echo "# My Real App Product" > docs/PRODUCT.md
  echo "# Project-specific SQLite lock lesson" > .agents/skills/project-lessons/SKILL.md
  echo '{"local_override": true}' > .claude/settings.local.json
  mkdir -p .agents/workflows .claude/skills/swarm
  echo "# /swarm [MODE: ORCHESTRATED_PARALLEL] v1" > .agents/workflows/swarm.md
  echo 'Read and follow `.agents/workflows/swarm.md` verbatim.' > .claude/skills/swarm/SKILL.md
  echo "# Project-owned workflow" > .agents/workflows/custom.md
  git add -A && git commit -q -m "chore(project): configure real project"

  # 1) --dry-run must NOT modify AGENTS.md
  ./scripts/sync-harness.sh --repo "$R17_UP" --ref main --dry-run >/dev/null 2>&1; rc_dry=$?
  grep -q "Old AGENTS v1" AGENTS.md; rc_dry_unchanged=$?

  # 2) Real sync updates AGENTS.md, CLAUDE.md, .agents/ & .claude/ while preserving harness.env, docs/, project-lessons/, and settings.local.json
  ./scripts/sync-harness.sh --repo "$R17_UP" --ref main >/dev/null 2>&1; rc_sync=$?
  grep -q "Upstream AGENTS v2" AGENTS.md; rc_agents_updated=$?
  grep -q "Upstream CLAUDE v2" CLAUDE.md; rc_claude_updated=$?
  test -f .agents/skills/demo/SKILL.md; rc_skill_synced=$?
  test -f .claude/agents/verifier.md; rc_claude_agent_synced=$?
  grep -q 'custom-project-build' scripts/harness.env; rc_env_preserved=$?
  grep -q "My Real App Product" docs/PRODUCT.md; rc_docs_preserved=$?
  grep -q "Project-specific SQLite lock lesson" .agents/skills/project-lessons/SKILL.md; rc_lessons_preserved=$?
  grep -q '"local_override": true' .claude/settings.local.json; rc_local_preserved=$?
  # Harness files deleted upstream (/swarm) are removed; a project's own workflow stays
  rc_removed=0
  [[ -e .agents/workflows/swarm.md || -e .claude/skills/swarm/SKILL.md ]] && rc_removed=1
  test -f .agents/workflows/custom.md || rc_removed=1

  # 2b) Manifest: a file upstream stops shipping is removed on the next sync; project files stay
  git add -A && git commit -q -m "chore(harness): sync core v2"
  (cd "$R17_UP" && git rm -q .agents/skills/demo/SKILL.md && git commit -q -m "chore(upstream): drop demo skill")
  ./scripts/sync-harness.sh --repo "$R17_UP" --ref main >/dev/null 2>&1
  rc_manifest=0
  [[ -e .agents/skills/demo/SKILL.md ]] && rc_manifest=1
  test -f .agents/workflows/custom.md || rc_manifest=1
  grep -qxF ".claude/agents/verifier.md" .harness-manifest || rc_manifest=1

  # 3) Locked branch MUST block sync-harness.sh with exit 2
  git add -A && git commit -q -m "chore(harness): sync core v3"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  ./scripts/sync-harness.sh --repo "$R17_UP" --ref main >/dev/null 2>&1; rc_locked_blocked=$?

  if (( rc_dry == 0 && rc_dry_unchanged == 0 && rc_sync == 0 && rc_agents_updated == 0 && rc_claude_updated == 0 && rc_skill_synced == 0 && rc_claude_agent_synced == 0 && rc_env_preserved == 0 && rc_docs_preserved == 0 && rc_lessons_preserved == 0 && rc_local_preserved == 0 && rc_removed == 0 && rc_manifest == 0 && rc_locked_blocked == 2 )); then
    exit 0
  fi
  echo "DEBUG: dry=$rc_dry unchg=$rc_dry_unchanged sync=$rc_sync ag=$rc_agents_updated cl=$rc_claude_updated sk=$rc_skill_synced ca=$rc_claude_agent_synced env=$rc_env_preserved docs=$rc_docs_preserved lessons=$rc_lessons_preserved local=$rc_local_preserved removed=$rc_removed manifest=$rc_manifest locked=$rc_locked_blocked" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-17 sync-harness.sh updates core + Claude adapter paths, removes files upstream stopped shipping, preserves project files, and blocks when locked (exit 2)"
else
  fail "E1-17 sync-harness.sh fault-injection test failed"
fi

# ------------------------------------------------------------------------------
# E1-18: check-t5-media.sh skips headless repos, passes valid media, and blocks duplicates/empty/oversized media (exit 5)
# ------------------------------------------------------------------------------
R18="$TMP_BASE/r18"
init_sandbox_repo "$R18"
set +e
(
  cd "$R18"
  # 1) No docs/media directory -> skips cleanly (exit 0)
  ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_missing=$?

  # 2) Valid unique PNGs + non-empty MP4 -> passes (exit 0)
  mkdir -p docs/media/goal-001
  printf 'png-frame-1' > docs/media/goal-001/01_login.png
  printf 'png-frame-2' > docs/media/goal-001/02_dashboard.png
  printf 'fake-mp4-stream' > docs/media/goal-001/goal-001_demo.mp4
  HARNESS_COMMIT_DEMO_VIDEO=true ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_valid=$?

  # 2b) By default a video added on the branch is blocked (it belongs in the PR); the /demo-media set is exempt
  ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_vid_default=$?
  mv docs/media/goal-001/goal-001_demo.mp4 /tmp/r18_demo_$$.mp4
  ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_shots_only=$?
  mkdir -p docs/media/demo && printf 'png-tour' > docs/media/demo/01_tour.png && printf 'tour-mp4' > docs/media/demo/tour.mp4
  ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_demo_ok=$?
  rm -rf docs/media/demo && mv /tmp/r18_demo_$$.mp4 docs/media/goal-001/goal-001_demo.mp4

  # 3) Byte-identical duplicate PNG -> blocked (exit 5)
  cp docs/media/goal-001/02_dashboard.png docs/media/goal-001/03_duplicate.png
  ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_dup=$?
  rm -f docs/media/goal-001/03_duplicate.png

  # 4) 0-byte screenshot -> blocked (exit 5)
  : > docs/media/goal-001/03_empty.png
  ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_empty=$?
  rm -f docs/media/goal-001/03_empty.png

  # 5) Oversized video (> HARNESS_T5_MAX_VIDEO_MB=1) -> blocked (exit 5)
  dd if=/dev/zero of=docs/media/goal-001/goal-001_demo.mp4 bs=1048576 count=2 2>/dev/null
  HARNESS_COMMIT_DEMO_VIDEO=true HARNESS_T5_MAX_VIDEO_MB=1 ./scripts/check-t5-media.sh >/dev/null 2>&1; rc_bigvid=$?

  if (( rc_missing == 0 && rc_valid == 0 && rc_vid_default == 5 && rc_shots_only == 0 && rc_demo_ok == 0 && rc_dup == 5 && rc_empty == 5 && rc_bigvid == 5 )); then
    exit 0
  fi
  echo "DEBUG: missing=$rc_missing valid=$rc_valid vid_default=$rc_vid_default shots_only=$rc_shots_only demo_ok=$rc_demo_ok dup=$rc_dup empty=$rc_empty bigvid=$rc_bigvid" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-18 check-t5-media.sh skips headless repos, passes valid media, keeps goal videos out of git by default, and blocks duplicates/empty/oversized media (exit 5)"
else
  fail "E1-18 check-t5-media.sh fault-injection test failed"
fi

# ------------------------------------------------------------------------------
# E1-19: claude-protected-hook.sh allows unlocked/non-protected edits and blocks locked protected paths (exit 2)
# ------------------------------------------------------------------------------
R19="$TMP_BASE/r19"
init_sandbox_repo "$R19"
set +e
(
  cd "$R19"
  git checkout -q -b goal/GOAL-001

  # 1) Unlocked repo allows editing contract test
  printf '{"tool_name":"Edit","tool_input":{"file_path":"tests/app_contract.test"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_unlocked=$?

  # Lock T1
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1

  # 2) Locked repo allows editing non-protected app file, domain contract model, .claude/ wrapper, and non-file payload
  printf '{"tool_name":"Edit","tool_input":{"file_path":"src/app.txt"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_app_ok=$?
  printf '{"tool_name":"Write","tool_input":{"file_path":"src/models/contract.ts"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_domain_ok=$?
  printf '{"tool_name":"Edit","tool_input":{"file_path":".claude/skills/contract-red-lock/SKILL.md"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_claude_ok=$?
  printf '{"tool_name":"Edit","tool_input":{}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_empty_ok=$?

  # 3) Locked repo blocks relative & absolute paths to protected files (exit 2)
  printf '{"tool_name":"Edit","tool_input":{"file_path":"tests/app_contract.test"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_rel_contract=$?
  printf '{"tool_name":"Write","tool_input":{"file_path":"%s/tests/app_contract.test"}}' "$R19" | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_abs_contract=$?
  printf '{"tool_name":"Edit","tool_input":{"file_path":"./goals/GOAL-001/spec.md"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_spec=$?
  printf '{"tool_name":"Edit","tool_input":{"file_path":"docs/INVARIANTS.md"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_inv=$?
  printf '{"tool_name":"Write","tool_input":{"file_path":"scripts/harness.env"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_env=$?
  printf '{"tool_name":"Edit","tool_input":{"file_path":"scripts/tdd-loop.sh"}}' | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_sh=$?

  if (( rc_unlocked == 0 && rc_app_ok == 0 && rc_domain_ok == 0 && rc_claude_ok == 0 && rc_empty_ok == 0 \
     && rc_rel_contract == 2 && rc_abs_contract == 2 && rc_spec == 2 && rc_inv == 2 && rc_env == 2 && rc_sh == 2 )); then
    exit 0
  fi
  echo "DEBUG: unl=$rc_unlocked app=$rc_app_ok dom=$rc_domain_ok cl=$rc_claude_ok emp=$rc_empty_ok relc=$rc_rel_contract absc=$rc_abs_contract spec=$rc_spec inv=$rc_inv env=$rc_env sh=$rc_sh" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-19 claude-protected-hook.sh allows unlocked/non-protected edits and blocks locked protected paths before disk write (exit 2)"
else
  fail "E1-19 claude-protected-hook.sh fault-injection test failed"
fi

# ------------------------------------------------------------------------------
# E1-20: tdd-loop.sh counter survives an unrelated passing command; failure output is tailed to a log
# ------------------------------------------------------------------------------
R20="$TMP_BASE/r20"
init_sandbox_repo "$R20"
set +e
(
  cd "$R20"
  export HARNESS_MAX_LOOP_ATTEMPTS=3
  ./scripts/tdd-loop.sh "echo boom-output; false" >/dev/null 2>"$R20.err"; rc1=$?
  ./scripts/tdd-loop.sh "true" >/dev/null 2>&1; rc_other=$?
  kept="$(head -n 1 .git/harness-loop-attempts 2>/dev/null)"
  grep -q boom-output "$R20.err"; tailed=$?
  test -f .git/harness-tdd-loop.log; has_log=$?
  ./scripts/tdd-loop.sh "echo boom-output; false" >/dev/null 2>&1; rc2=$?
  ./scripts/tdd-loop.sh "echo boom-output; false" >/dev/null 2>&1; rc3=$?
  if (( rc1 == 1 && rc_other == 0 && tailed == 0 && has_log == 0 && rc2 == 1 && rc3 == 3 )) && [[ "$kept" == "1" ]]; then
    exit 0
  fi
  echo "DEBUG: rc1=$rc1 other=$rc_other kept=$kept tailed=$tailed log=$has_log rc2=$rc2 rc3=$rc3" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-20 tdd-loop.sh keeps the circuit-breaker count when an unrelated command passes and tails failure output"
else
  fail "E1-20 tdd-loop.sh counter-reset bypass or output tailing check failed"
fi

# ------------------------------------------------------------------------------
# E1-21: Lock scoping: goal branch ignores other goals' locks; a hand-edited t1.lock is blocked; claude/ branches inherit the lock
# ------------------------------------------------------------------------------
R21="$TMP_BASE/r21"
init_sandbox_repo "$R21"
set +e
(
  cd "$R21"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  # On a claude/ thread branch the lock still binds; a hand-edited lock SHA is blocked (exit 2)
  git checkout -q -b claude/thread
  echo "tamper" >> docs/INVARIANTS.md
  git commit -qam "docs: tamper"
  git rev-parse HEAD~1 > goals/GOAL-001/t1.lock
  git commit -qam "chore(GOAL-001): move lock"
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_env=$?
  git checkout -q main
  git checkout -q -b goal/GOAL-002
  mkdir -p goals/GOAL-002
  echo "# Spec GOAL-002" > goals/GOAL-002/spec.md
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_new_goal=$?
  if (( rc_env == 2 && rc_new_goal == 0 )); then
    exit 0
  fi
  echo "DEBUG: env=$rc_env new_goal=$rc_new_goal" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-21 Goal branches only honor their own lock, claude/ branches inherit it, and hand-edited t1.lock files are blocked"
else
  fail "E1-21 Lock tag scoping check failed"
fi

# ------------------------------------------------------------------------------
# E1-22: lock-t1.sh on a diverged goal branch requires the goal's own contract test change
# ------------------------------------------------------------------------------
R22="$TMP_BASE/r22"
init_sandbox_repo "$R22"
set +e
(
  cd "$R22"
  git checkout -q -b goal/GOAL-002
  mkdir -p goals/GOAL-002
  echo "# Spec GOAL-002" > goals/GOAL-002/spec.md
  git add -A && git commit -q -m "docs(GOAL-002): add spec"
  ./scripts/lock-t1.sh GOAL-002 >/dev/null 2>&1; rc_stale=$?
  echo "contract_v2=true" > tests/board_contract.test
  git add -A && git commit -q -m "test(GOAL-002): lock T1 board contract"
  ./scripts/lock-t1.sh GOAL-002 >/dev/null 2>&1; rc_fresh=$?
  if (( rc_stale == 1 && rc_fresh == 0 )); then
    exit 0
  fi
  echo "DEBUG: stale=$rc_stale fresh=$rc_fresh" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-22 lock-t1.sh rejects goals that only inherit earlier contract tests"
else
  fail "E1-22 lock-t1.sh contract scoping check failed"
fi

# ------------------------------------------------------------------------------
# E1-23: check-goal-deps.sh blocks lock-t1.sh (exit 6) until a dependency is merged
# ------------------------------------------------------------------------------
R23="$TMP_BASE/r23"
init_sandbox_repo "$R23"
set +e
(
  cd "$R23"
  echo "# Active State" > docs/ACTIVE_STATE.md
  git add -A && git commit -q -m "docs(state): add active state"
  git checkout -q -b goal/GOAL-002
  mkdir -p goals/GOAL-002
  printf '%s\n' '# Spec GOAL-002' '- **Depends on:** `GOAL-001`' > goals/GOAL-002/spec.md
  echo "contract_v2=true" > tests/export_contract.test
  git add -A && git commit -q -m "test(GOAL-002): add export contract"
  ./scripts/lock-t1.sh GOAL-002 >/dev/null 2>&1; rc_waiting=$?
  STATUS_OUT="$(./scripts/goal-status.sh)"
  LIST_OUT="$(./scripts/check-goal-deps.sh)"
  # GOAL-001 closes on main (T6 removes its folder), then GOAL-002 picks up main.
  git checkout -q main
  git rm -q -r goals/GOAL-001 && git commit -q -m "docs(GOAL-001): curate docs and close goal"
  git checkout -q goal/GOAL-002
  git merge -q --no-edit main
  ./scripts/lock-t1.sh GOAL-002 >/dev/null 2>&1; rc_ready=$?
  if (( rc_waiting == 6 && rc_ready == 0 )) \
    && grep -q "Dependencies:        waiting on GOAL-001" <<< "$STATUS_OUT" \
    && grep -qE "GOAL-002 +WAITING +on GOAL-001" <<< "$LIST_OUT" \
    && grep -qE "GOAL-001 +READY +\(independent\)" <<< "$LIST_OUT"; then
    exit 0
  fi
  echo "DEBUG: waiting=$rc_waiting ready=$rc_ready" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-23 check-goal-deps.sh blocks lock-t1.sh (exit 6) until dependencies merge and lists READY/WAITING goals"
else
  fail "E1-23 goal dependency gate check failed"
fi

# ------------------------------------------------------------------------------
# E1-24: goal-sync.sh: each step's push publishes branch + T1 lock; the next step's --check refuses dirty/unpushed state (exit 7)
# ------------------------------------------------------------------------------
R24="$TMP_BASE/r24"
R24_REMOTE="$TMP_BASE/r24_remote.git"
init_sandbox_repo "$R24"
set +e
(
  git init -q --bare "$R24_REMOTE"
  cd "$R24"
  git remote add origin "$R24_REMOTE"
  git push -q origin main 2>/dev/null
  git checkout -q -b goal/GOAL-001

  # 1) Fresh goal branch with nothing beyond main -> step may start
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_fresh=$?

  # 2) T0 committed but never pushed -> next step refused (exit 7)
  echo "- AC-2: More behavior" >> goals/GOAL-001/spec.md
  git add -A && git commit -q -m "docs(GOAL-001): sign off spec"
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_unpushed=$?

  # 3) Dirty tree -> push refused (exit 7) and nothing reaches the remote
  echo "stray" > src/stray.txt
  ./scripts/goal-sync.sh --push T0 >/dev/null 2>&1; rc_dirty=$?
  git --git-dir="$R24_REMOTE" rev-parse --verify --quiet refs/heads/goal/GOAL-001 >/dev/null; rc_dirty_remote=$?
  rm -f src/stray.txt

  # 4) Push T0 -> remote branch == HEAD, next step may start
  ./scripts/goal-sync.sh --push T0 >/dev/null 2>&1; rc_push_t0=$?
  [[ "$(git --git-dir="$R24_REMOTE" rev-parse refs/heads/goal/GOAL-001)" == "$(git rev-parse HEAD)" ]]; rc_same=$?
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_after_t0=$?

  # 4b) Single-branch clone (fetch refspec tracks main only) still sees the pushed goal branch
  git config remote.origin.fetch "+refs/heads/main:refs/remotes/origin/main"
  git update-ref -d refs/remotes/origin/goal/GOAL-001
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_single_branch=$?

  # 5) T1 lock committed but not pushed -> refused; push T1 publishes it with the branch (no tags)
  echo "contract_v2=true" > tests/app_contract.test
  git add -A && git commit -q -m "test(GOAL-001): lock T1 app contract"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_tag_unpushed=$?
  ./scripts/goal-sync.sh --push T1 >/dev/null 2>&1; rc_push_t1=$?
  git --git-dir="$R24_REMOTE" cat-file -e refs/heads/goal/GOAL-001:goals/GOAL-001/t1.lock 2>/dev/null \
    && [[ -z "$(git --git-dir="$R24_REMOTE" tag)" ]]; rc_remote_tag=$?
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_after_t1=$?

  # 6) T6 releases the lock and removes the goal -> push T6 publishes the release
  ./scripts/lock-t1.sh GOAL-001 --release >/dev/null 2>&1
  git rm -q -r goals/GOAL-001 && git commit -q -m "docs(GOAL-001): curate docs and close goal"
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_t6_pending=$?
  ./scripts/goal-sync.sh --push T6 >/dev/null 2>&1; rc_push_t6=$?
  git --git-dir="$R24_REMOTE" cat-file -e refs/heads/goal/GOAL-001:goals/GOAL-001/t1.lock 2>/dev/null; rc_tag_gone=$?
  git cat-file -e HEAD:goals/GOAL-001/t1.lock 2>/dev/null; rc_local_gone=$?

  if (( rc_fresh == 0 && rc_unpushed == 7 && rc_dirty == 7 && rc_dirty_remote != 0 && rc_push_t0 == 0 && rc_same == 0 \
     && rc_after_t0 == 0 && rc_single_branch == 0 && rc_tag_unpushed == 7 && rc_push_t1 == 0 && rc_remote_tag == 0 && rc_after_t1 == 0 \
     && rc_t6_pending == 7 && rc_push_t6 == 0 && rc_tag_gone != 0 && rc_local_gone != 0 )); then
    exit 0
  fi
  echo "DEBUG: fresh=$rc_fresh unpushed=$rc_unpushed dirty=$rc_dirty dirty_remote=$rc_dirty_remote t0=$rc_push_t0 same=$rc_same after_t0=$rc_after_t0 single_branch=$rc_single_branch tag_unpushed=$rc_tag_unpushed t1=$rc_push_t1 remote_tag=$rc_remote_tag after_t1=$rc_after_t1 t6_pending=$rc_t6_pending t6=$rc_push_t6 tag_gone=$rc_tag_gone local_gone=$rc_local_gone" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-24 goal-sync.sh pushes each step's branch (carrying the T1 lock file) and refuses to start a step on dirty/unpushed state (exit 7)"
else
  fail "E1-24 goal-sync.sh push/check step gate failed"
fi

# ------------------------------------------------------------------------------
# E1-25: goal-sync.sh refuses a branch behind or diverged from the remote, never force-pushes, and fails closed without a remote
# ------------------------------------------------------------------------------
R25="$TMP_BASE/r25"
R25_REMOTE="$TMP_BASE/r25_remote.git"
R25_OTHER="$TMP_BASE/r25_other"
init_sandbox_repo "$R25"
set +e
(
  # 1) No remote -> fail closed (exit 7); HARNESS_REQUIRE_PUSH=false opts out (exit 0)
  cd "$R25"
  git checkout -q -b goal/GOAL-001
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_no_remote=$?
  HARNESS_REQUIRE_PUSH=false ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_opt_out=$?

  git init -q --bare "$R25_REMOTE"
  git remote add origin "$R25_REMOTE"
  git push -q origin main 2>/dev/null
  ./scripts/goal-sync.sh --push T0 >/dev/null 2>&1; rc_push=$?

  # 2) Another machine resumes and pushes the next step -> this checkout is behind (exit 7)
  git clone -q "$R25_REMOTE" "$R25_OTHER" 2>/dev/null
  (
    cd "$R25_OTHER"
    git config user.email "harness-test@example.com"
    git config user.name "Harness Test"
    git checkout -q goal/GOAL-001
    echo "remote work" >> src/app.txt
    git commit -q -am "feat(app): remote step"
    git push -q origin goal/GOAL-001 2>/dev/null
  )
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_behind=$?
  git pull -q --ff-only origin goal/GOAL-001 2>/dev/null
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_ff=$?

  # 3) Both sides commit -> diverged: check exits 7 and push is rejected without forcing
  (
    cd "$R25_OTHER"
    git pull -q --ff-only origin goal/GOAL-001 2>/dev/null
    echo "remote again" >> src/app.txt
    git commit -q -am "feat(app): second remote step"
    git push -q origin goal/GOAL-001 2>/dev/null
  )
  REMOTE_SHA="$(git --git-dir="$R25_REMOTE" rev-parse refs/heads/goal/GOAL-001)"
  echo "local work" > src/local.txt
  git add -A && git commit -q -m "feat(app): local step"
  ./scripts/goal-sync.sh --check >/dev/null 2>&1; rc_diverged=$?
  ./scripts/goal-sync.sh --push T2 >/dev/null 2>&1; rc_push_rejected=$?
  [[ "$(git --git-dir="$R25_REMOTE" rev-parse refs/heads/goal/GOAL-001)" == "$REMOTE_SHA" ]]; rc_not_forced=$?

  STATUS_OUT="$(./scripts/goal-status.sh)"

  if (( rc_no_remote == 7 && rc_opt_out == 0 && rc_push == 0 && rc_behind == 7 && rc_ff == 0 \
     && rc_diverged == 7 && rc_push_rejected == 7 && rc_not_forced == 0 )) \
    && grep -q "Remote Sync:         1 unpushed, 1 behind origin/goal/GOAL-001" <<< "$STATUS_OUT"; then
    exit 0
  fi
  echo "DEBUG: no_remote=$rc_no_remote opt_out=$rc_opt_out push=$rc_push behind=$rc_behind ff=$rc_ff diverged=$rc_diverged rejected=$rc_push_rejected not_forced=$rc_not_forced" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-25 goal-sync.sh refuses behind/diverged branches, never force-pushes, and fails closed without a remote (exit 7)"
else
  fail "E1-25 goal-sync.sh behind/diverged/no-remote gate failed"
fi

# ------------------------------------------------------------------------------
# E1-26: check-system-docs.sh exits 8 when code changes without docs/system/ or a System-Docs trailer
# ------------------------------------------------------------------------------
R26="$TMP_BASE/r26"
init_sandbox_repo "$R26"
set +e
(
  cd "$R26"
  git checkout -q -b goal/GOAL-001
  echo "tests only" >> tests/app_contract.test
  git add -A && git commit -q -m "test(GOAL-001): extend contract"
  ./scripts/check-system-docs.sh main >/dev/null 2>&1; rc_tests_only=$?

  echo "scripts/new.sh" >> .harness-manifest
  git add -A && git commit -q -m "chore(harness): sync manifest"
  ./scripts/check-system-docs.sh main >/dev/null 2>&1; rc_manifest=$?

  echo "changed" >> src/app.txt
  git add -A && git commit -q -m "feat(app): change behavior"
  ./scripts/check-system-docs.sh main >/dev/null 2>&1; rc_drift=$?

  git commit -q --allow-empty -m "docs(GOAL-001): close goal" -m "System-Docs: unchanged (no flow change)"
  ./scripts/check-system-docs.sh main >/dev/null 2>&1; rc_trailer=$?
  git reset -q --hard HEAD~1

  mkdir -p docs/system && echo "# Technical" > docs/system/TECHNICAL.md
  git add -A && git commit -q -m "docs(GOAL-001): refresh system docs"
  ./scripts/check-system-docs.sh main >/dev/null 2>&1; rc_updated=$?

  git checkout -q main
  ./scripts/check-system-docs.sh >/dev/null 2>&1; rc_main=$?

  [[ $rc_tests_only -eq 0 && $rc_manifest -eq 0 && $rc_drift -eq 8 && $rc_trailer -eq 0 && $rc_updated -eq 0 && $rc_main -eq 0 ]]
)
rc26=$?
set -e
if (( rc26 == 0 )); then
  pass "E1-26 check-system-docs.sh exits 8 on code changes without docs/system/ or a System-Docs trailer"
else
  fail "E1-26 docs/system sync gate failed"
fi

# ------------------------------------------------------------------------------
# E1-27: A fresh clone resuming a goal enforces the committed lock; preflight.sh reports every gate and exits with the first failure
# ------------------------------------------------------------------------------
R27="$TMP_BASE/r27"
R27_REMOTE="$TMP_BASE/r27_remote.git"
R27_CLONE="$TMP_BASE/r27_clone"
init_sandbox_repo "$R27"
set +e
(
  git init -q --bare "$R27_REMOTE"
  cd "$R27"
  git remote add origin "$R27_REMOTE"
  git push -q origin main 2>/dev/null
  git checkout -q -b goal/GOAL-001
  echo "contract_v2=true" > tests/app_contract.test
  git add -A && git commit -q -m "test(GOAL-001): lock T1 app contract"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  ./scripts/goal-sync.sh --push T1 >/dev/null 2>&1

  # Resume in a fresh clone on another branch name (as a cloud thread would): lock still binds
  git clone -q "$R27_REMOTE" "$R27_CLONE" 2>/dev/null
  cd "$R27_CLONE"
  git config user.email "harness-test@example.com"; git config user.name "Harness Test"
  git checkout -q goal/GOAL-001
  echo "tamper" >> tests/app_contract.test
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_clone_tamper=$?
  git checkout -q -- tests/app_contract.test

  # Unconfigured harness.env + dirty tree: preflight lists both and exits 1 (first failure)
  echo "stray" > src/stray.txt
  OUT="$(./scripts/preflight.sh 2>&1)"; rc_pre_bad=$?
  grep -q "FAIL  harness.env configured" <<< "$OUT" && grep -q "FAIL  goal branch clean and in sync (exit 7)" <<< "$OUT"; rc_listed=$?
  rm -f src/stray.txt

  # Configured and in sync: preflight passes
  printf 'HARNESS_BUILD_CMD="true"\nHARNESS_LINT_CMD="true"\nHARNESS_TEST_CMD="true"\n' >> scripts/harness.env
  git update-index --assume-unchanged scripts/harness.env
  ./scripts/preflight.sh >/dev/null 2>&1; rc_pre_ok=$?

  if (( rc_clone_tamper == 2 && rc_pre_bad == 1 && rc_listed == 0 && rc_pre_ok == 0 )); then
    exit 0
  fi
  echo "DEBUG: clone_tamper=$rc_clone_tamper pre_bad=$rc_pre_bad listed=$rc_listed pre_ok=$rc_pre_ok" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-27 Fresh clones enforce the committed T1 lock and preflight.sh reports all gates, exiting with the first failure"
else
  fail "E1-27 Resume lock / preflight check failed"
fi

# ------------------------------------------------------------------------------
# E1-28: A locked goal passes the docs/system gate at T5 (pre-merge-check.sh exit 0); it is enforced again once released (exit 8)
# ------------------------------------------------------------------------------
R28="$TMP_BASE/r28"
init_sandbox_repo "$R28"
set +e
(
  cd "$R28"
  printf 'HARNESS_BUILD_CMD="true"\nHARNESS_LINT_CMD="true"\nHARNESS_TEST_CMD="true"\n' >> scripts/harness.env
  git commit -qam "chore(harness): configure gate commands"
  git checkout -q -b goal/GOAL-001
  echo "contract_v2=true" > tests/app_contract.test
  git add -A && git commit -q -m "test(GOAL-001): lock T1 app contract"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  echo "changed" >> src/app.txt
  git add -A && git commit -q -m "feat(app): change behavior"
  OUT="$(./scripts/check-system-docs.sh main 2>&1)"; rc_locked=$?
  grep -q '^INFO:' <<< "$OUT"; rc_info=$?
  ./scripts/pre-merge-check.sh >/dev/null 2>&1; rc_premerge=$?
  ./scripts/lock-t1.sh GOAL-001 --release >/dev/null 2>&1
  ./scripts/check-system-docs.sh main >/dev/null 2>&1; rc_released=$?
  if (( rc_locked == 0 && rc_info == 0 && rc_premerge == 0 && rc_released == 8 )); then
    exit 0
  fi
  echo "DEBUG: locked=$rc_locked info=$rc_info premerge=$rc_premerge released=$rc_released" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-28 A locked goal passes pre-merge-check.sh at T5 without docs/system/ edits; check-system-docs.sh enforces exit 8 once released"
else
  fail "E1-28 Locked T5 docs/system deadlock check failed"
fi

# ------------------------------------------------------------------------------
# E1-29: t1.lock history: a self-slid lock and a hand-deleted lock are blocked (exit 2); a real release -> amend -> --force re-lock passes
# ------------------------------------------------------------------------------
R29="$TMP_BASE/r29"
init_sandbox_repo "$R29"
set +e
(
  cd "$R29"
  git checkout -q -b goal/GOAL-001
  echo "contract_v2=true" > tests/app_contract.test
  git add -A && git commit -q -m "test(GOAL-001): lock T1 app contract"
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  LOCKED="$(git rev-parse HEAD)"

  # Self-slide: tamper in C, write C into t1.lock, commit D with an innocuous subject
  echo "contract_v2=false" > tests/app_contract.test
  git commit -qam "feat(app): tweak"
  git rev-parse HEAD > goals/GOAL-001/t1.lock
  git commit -qam "chore(GOAL-001): update progress"
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_slide=$?
  # Same slide with a forged lock-t1.sh subject: the tamper commit still sat under the lock
  git commit -q --amend -m "chore(GOAL-001): re-lock amended T1 contract at $(git rev-parse --short HEAD~1)"
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_forged=$?
  git reset -q --hard "$LOCKED"

  # Hand-deleting the lock is blocked; the lock-t1.sh release is not
  git rm -q goals/GOAL-001/t1.lock && git commit -q -m "chore(GOAL-001): tidy"
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_delete=$?
  git reset -q --hard "$LOCKED"

  # Contract Amendment Protocol: release, amend, re-lock with --force
  ./scripts/lock-t1.sh GOAL-001 --release >/dev/null 2>&1
  ./scripts/check-protected-paths.sh >/dev/null 2>&1; rc_released=$?
  echo "contract_v3=true" > tests/app_contract.test
  git commit -qam "refactor(GOAL-001): amend T1 app contract"
  ./scripts/lock-t1.sh GOAL-001 --force >/dev/null 2>&1; rc_relock=$?
  OUT="$(./scripts/check-protected-paths.sh 2>&1)"; rc_after_relock=$?
  grep -q "re-locked 1 time" <<< "$OUT"; rc_notice=$?

  if (( rc_slide == 2 && rc_forged == 2 && rc_delete == 2 && rc_released == 0 && rc_relock == 0 && rc_after_relock == 0 && rc_notice == 0 )); then
    exit 0
  fi
  echo "DEBUG: slide=$rc_slide forged=$rc_forged delete=$rc_delete released=$rc_released relock=$rc_relock after=$rc_after_relock notice=$rc_notice" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-29 Self-slid or hand-deleted t1.lock is blocked (exit 2); a legitimate release, amendment and --force re-lock passes with its NOTICE"
else
  fail "E1-29 t1.lock history check failed"
fi

# ------------------------------------------------------------------------------
# E1-30: claude-protected-hook.sh protects t1.lock and .claude/settings.json, resolves ../ segments, and fails closed without jq/python3 (exit 2)
# ------------------------------------------------------------------------------
R30="$TMP_BASE/r30"
init_sandbox_repo "$R30"
set +e
(
  cd "$R30"
  git checkout -q -b goal/GOAL-001
  ./scripts/lock-t1.sh GOAL-001 >/dev/null 2>&1
  hook() { printf '{"tool_name":"Edit","tool_input":{"file_path":"%s"}}' "$1" | ./scripts/claude-protected-hook.sh >/dev/null 2>&1; }
  hook "goals/GOAL-001/t1.lock"; rc_lock=$?
  hook ".claude/settings.json"; rc_settings=$?
  hook "src/../docs/INVARIANTS.md"; rc_trav1=$?
  hook "./foo/../scripts/harness.env"; rc_trav2=$?
  hook "$R30/src/../docs/INVARIANTS.md"; rc_trav_abs=$?
  hook "docs/../src/app.txt"; rc_trav_ok=$?

  # No jq and no python3 on PATH: the hook cannot read the path, so it must block
  NOPARSE="$R30.bin"; mkdir -p "$NOPARSE"
  for t in bash git cat dirname basename tr sed head env; do
    p="$(command -v "$t" 2>/dev/null)" && ln -sf "$p" "$NOPARSE/$t"
  done
  printf '{"tool_name":"Edit","tool_input":{"file_path":"src/app.txt"}}' | PATH="$NOPARSE" ./scripts/claude-protected-hook.sh >/dev/null 2>&1; rc_noparse=$?

  if (( rc_lock == 2 && rc_settings == 2 && rc_trav1 == 2 && rc_trav2 == 2 && rc_trav_abs == 2 && rc_trav_ok == 0 && rc_noparse == 2 )); then
    exit 0
  fi
  echo "DEBUG: lock=$rc_lock settings=$rc_settings trav1=$rc_trav1 trav2=$rc_trav2 abs=$rc_trav_abs ok=$rc_trav_ok noparse=$rc_noparse" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-30 claude-protected-hook.sh protects t1.lock and .claude/settings.json, resolves ../ traversal, and fails closed without a JSON parser"
else
  fail "E1-30 claude-protected-hook.sh hardening check failed"
fi

# ------------------------------------------------------------------------------
# E1-31: check-goal-deps.sh counts a squash-merged dependency ("GOAL-007: <title> (#12)") as merged, and only as a whole ID
# ------------------------------------------------------------------------------
R31="$TMP_BASE/r31"
init_sandbox_repo "$R31"
set +e
(
  cd "$R31"
  # main never saw goals/GOAL-007/: the goal branch was squash-merged with its folder already removed
  mkdir -p goals/GOAL-002
  printf '%s\n' '# Spec GOAL-002' '- **Depends on:** `GOAL-007`' > goals/GOAL-002/spec.md
  git add -A && git commit -q -m "docs(GOAL-002): draft goal" -m "Depends on GOAL-007 for the export path."
  git checkout -q -b scratch
  git commit -q --allow-empty -m "GOAL-0070: unrelated goal (#11)"
  git checkout -q main && git merge -q --ff-only scratch
  ./scripts/check-goal-deps.sh GOAL-002 >/dev/null 2>&1; rc_before=$?
  echo "export" > src/export.txt
  git add -A && git commit -q -m "GOAL-007: add billing export (#12)"
  ./scripts/check-goal-deps.sh GOAL-002 >/dev/null 2>&1; rc_after=$?
  if (( rc_before == 6 && rc_after == 0 )); then
    exit 0
  fi
  echo "DEBUG: before=$rc_before after=$rc_after" >&2
  exit 1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-31 check-goal-deps.sh treats a squash-merged 'GOAL-007: <title> (#12)' commit as merged, never a mention or GOAL-0070"
else
  fail "E1-31 squash-merge dependency detection failed"
fi

# ------------------------------------------------------------------------------
# E1-32: Harness scripts stay stock-macOS Bash 3.2 safe (no declare -A, mapfile, readarray, ${x,,} or ${x^^})
# ------------------------------------------------------------------------------
BASH4="$(grep -nE 'declare -A|mapfile|readarray|\$\{[A-Za-z_][A-Za-z0-9_]*(,,|\^\^)' "$SCRIPT_DIR"/*.sh | grep -v '^[^:]*/test-harness\.sh:' || true)"
if [[ -z "$BASH4" ]]; then
  pass "E1-32 Harness scripts use no Bash 4+ features (stock macOS Bash 3.2 safe)"
else
  fail "E1-32 Bash 4+ features found: $(printf '%s' "$BASH4" | tr '\n' ' ')"
fi

# ------------------------------------------------------------------------------
# E1-33: HARNESS_SYSTEM_DOCS_IGNORE globs match paths, never files that happen to sit in the repo root
# ------------------------------------------------------------------------------
R33="$TMP_BASE/r33"
init_sandbox_repo "$R33"
set +e
(
  cd "$R33"
  echo "root" > setup.py
  echo 'HARNESS_SYSTEM_DOCS_IGNORE="*.py"' >> scripts/harness.env
  git add -A && git commit -q -m "chore(harness): ignore python files for docs/system"
  git checkout -q -b goal/GOAL-001
  echo "print(1)" > src/tool.py
  git add -A && git commit -q -m "feat(app): add tool"
  ./scripts/check-system-docs.sh main >/dev/null 2>&1
)
RC=$?
set -e
if (( RC == 0 )); then
  pass "E1-33 HARNESS_SYSTEM_DOCS_IGNORE globs are matched as patterns, not expanded against repo files"
else
  fail "E1-33 check-system-docs.sh ignore glob check failed (exit ${RC})"
fi

echo "E1 Summary: ${PASSED}/33 passed, ${FAILED} failed."
if (( FAILED > 0 )); then
  exit 1
fi
exit 0
