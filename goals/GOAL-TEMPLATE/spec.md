# Goal Specification: `GOAL-XXX` — `<Short Title>`

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-XXX --verify-red "<contract_test_cmd>"` pins `harness-t1/GOAL-XXX` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-XXX`
- **Execution Mode:** `[MODE: TEAMWORK]` *(default; change to `SINGLE_AGENT`, `LITE`, or `ORCHESTRATED_PARALLEL` only if criteria met)*
- **Risk Tier:** `[STANDARD]` *(or `[HIGH_RISK_ZERO_TRUST]` to trigger `T4` `[ROLE: REDTEAM]`)*
- **Branch:** `goal/GOAL-XXX`
- **Depends on:** None *(prefer independent goals; list `GOAL-` IDs only when this goal cannot start until they are merged. `lock-t1.sh` refuses to lock until then, `exit 6`)*

## 2. Problem Statement & Non-Goals
- **Problem:** _(Clear 2–3 sentence problem statement.)_
- **Non-Goals:**
  - _(Explicitly excluded scope to prevent creep.)_
- **Assumptions Made:**
  - _(Explicitly list any defaults inferred without asking during `T0a`, or write `None — all 5 Ambiguity Gate dimensions explicitly confirmed`.)_

## 3. Acceptance Criteria (`AC-1..N`)
- **AC-1:** _(Testable, observable behavior.)_
- **AC-2:** _(Testable, observable behavior.)_
- **AC-3:** _(Edge case / error handling requirement.)_

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas:** _(Functions, endpoints, CLI flags, or payloads locked in `T1`.)_
- **Contract Test File(s):** `tests/*contract*`
- **Invariants Preserved:** _(Reference items from `docs/INVARIANTS.md`.)_
- **Target Diagram (optional):** _(When the goal adds or changes a state machine, request flow, or topology, add the target Mermaid diagram here. It is locked with this spec at `T1`, and `T6` moves it into `docs/system/`. Delete this line otherwise.)_

## 5. Track Ownership & Write Scope
| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | Interfaces + `*contract*` tests | `<contract_test_cmd>` |
| `T2` | `DOMAIN_IMPL` | `<core_paths>` | `<unit_test_cmd>` |
| `T3` | `INTEGRATION_IMPL` | `<api_or_storage_paths>` | `<integration_test_cmd>` |
| `T3b` | `UI_IMPL` | `<ui_paths>` | `<ui_test_cmd>` |
| `T4` | `TEST_PYRAMID` | Integration + E2E test suites | `<full_pyramid_cmd>` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** Scoped runs via `./scripts/tdd-loop.sh "<cmd>"`.
- **Integration (`T4`):** `HARNESS_INTEGRATION_CMD`
- **End-to-End (`T4`):** `HARNESS_E2E_CMD`
- **Manual / Browser Subagent QA (`T5`):** See `[MANUAL]` items in `goals/GOAL-XXX/progress.md`.
