# Antigravity Harness Evals (`evals/`)

Evaluation suite verifying the mechanical guardrails, orchestration judgment, independent verification recall, and context hygiene of the Antigravity Agentic Engineering Harness.

## Evaluation Tracks
| Track | Scope | Runner / Reference | Mode |
| :--- | :--- | :--- | :--- |
| **`E1` Mechanical Guardrails** | 33 offline fault-injection checks (`harness.env` fail-closed, goal-scoped `lock-t1.sh` + `--verify-red`, contract-test precision, tamper detection and `t1.lock` history `exit 2`, `tdd-loop.sh` `exit 3`, `pre-merge-check.sh`, `check-atomic-commits.sh` `exit 4`, concurrent locks, `install-hooks.sh`, `goal-status.sh`, `goal-sync.sh`, `check-goal-deps.sh`, `check-system-docs.sh`, `sync-harness.sh`, Bash 3.2 safety) | `./scripts/test-harness.sh` | Offline / CI |
| **`E2` Decomposition & Mode Routing** | `T0a`–`T0c` Non-Goal enforcement, multi-epic slicing, `AC-1..N` specificity, `SINGLE_AGENT` vs `TEAMWORK` vs `LITE` routing | `evals/scenarios/harness_eval_cases.md` | Agent-in-the-loop |
| **`E3` `T5` Verifier Recall** | Fresh read-only `[ROLE: VERIFIER]` defect detection on seeded bugs, invariant violations, weakened tests, and missing `[MANUAL]` Browser Subagent QA | `evals/scenarios/harness_eval_cases.md` | Agent-in-the-loop |
| **`E4` Tier-1 Context Hygiene** | `docs/ACTIVE_STATE.md <= 40` lines, total Tier-1 `docs/ <= 6,000` tokens, required harness files & script executability, valid workflow YAML (`E4-10`) | `./evals/run-evals.sh --track e4` | Offline / CI |

## Quick Usage
```bash
# Run offline CI/hygiene gate (E1 + E4)
./evals/run-evals.sh --track hygiene

# Run individual offline tracks
./evals/run-evals.sh --track e1
./evals/run-evals.sh --track e4
```
