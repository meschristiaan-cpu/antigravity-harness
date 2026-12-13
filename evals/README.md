# Antigravity Harness Evals (`evals/`)

Evaluation suite verifying the mechanical guardrails, orchestration judgment, independent verification recall, and context hygiene of the Antigravity Agentic Engineering Harness.

## Evaluation Tracks
| Track | Scope | Runner / Reference | Mode |
| :--- | :--- | :--- | :--- |
| **`E1` Mechanical Guardrails** | 12 offline fault-injection checks (`harness.env` fail-closed, goal-scoped `lock-t1.sh`, committed/staged/unstaged/untracked tamper detection `exit 2`, `tdd-loop.sh` circuit breaker `exit 3` + `--reset`, `pre-merge-check.sh`, `check-atomic-commits.sh` `exit 4`, concurrent `GOAL-001`/`GOAL-002` locks, `install-hooks.sh`) | `./scripts/test-harness.sh` | Offline / CI |
| **`E2` Decomposition & Mode Routing** | `T0a`–`T0c` Non-Goal enforcement, multi-epic slicing, `AC-1..N` specificity, `SINGLE_AGENT` vs `TEAMWORK` vs `ORCHESTRATED_PARALLEL` routing | `evals/scenarios/harness_eval_cases.md` | Agent-in-the-loop |
| **`E3` `T5` Verifier Recall** | Fresh read-only `[ROLE: VERIFIER]` defect detection on seeded bugs, invariant violations, weakened tests, and missing `[MANUAL]` Browser Subagent QA | `evals/scenarios/harness_eval_cases.md` | Agent-in-the-loop |
| **`E4` Tier-1 Context Hygiene** | `docs/ACTIVE_STATE.md <= 40` lines, total Tier-1 `docs/ <= 6,000` tokens, required harness files & script executability | `./evals/run-evals.sh --track e4` | Offline / CI |

## Quick Usage
```bash
# Run offline CI/hygiene gate (E1 + E4)
./evals/run-evals.sh --track hygiene

# Run individual offline tracks
./evals/run-evals.sh --track e1
./evals/run-evals.sh --track e4
```
