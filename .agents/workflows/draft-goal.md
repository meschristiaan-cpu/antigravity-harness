---
description: Decompose a raw idea into a signed-off goal specification (T0a Decomposer -> T0b Explorer -> Grill-Me Interview Gate -> T0c Planner).
---

# `/draft-goal` — Requirements Decomposition (`T0a`–`T0c`)

1. Enter via **`[ROLE: ORCHESTRATOR]`** (`.agents/skills/orchestrator-control/SKILL.md`) and read `docs/ACTIVE_STATE.md`, `docs/PRODUCT.md`, and `docs/INVARIANTS.md` (plus `docs/BACKLOG.md` if present). If the idea changes the harness itself (`.agents/`, `scripts/`, `evals/`, `AGENTS.md`), also read `VISION.md` and name the objective it serves; reject or reshape ideas that work against the North Star.
2. Execute `.agents/skills/goal-authoring/SKILL.md` sequentially:
   - **`T0a`:** Non-Goal check, multi-epic slicing, candidate `AC-1..N`, risk classification (`[STANDARD]` vs `[HIGH_RISK_ZERO_TRUST]`), and identification of open design branches across the 5 dimensions (scope, auth/risk, data/state, interface/UX, error/edge cases).
   - **`T0b`:** Strictly read-only codebase inspection (answering any codebase-settled questions from facts), track `Write` scope mapping, and execution mode selection (`TEAMWORK` default, `SINGLE_AGENT`, or `LITE`).
   - **Grill-Me Gate (Before `T0c` Handoff):** Walk down each remaining unresolved design branch **one question at a time** via `/grill-me` (native in Antigravity; `.claude/skills/grill-me/SKILL.md` in Claude Code) with a `(Recommended)` answer until shared understanding is reached (0 questions only if all 5 dimensions are explicitly settled by the prompt or codebase).
   - **`T0c`:** Instantiate `goals/GOAL-XXX/{spec.md, progress.md, decisions.md}` from `goals/GOAL-TEMPLATE/`, capturing finalized `AC-1..N` and all resolved Grill-Me decisions; commit them on branch `goal/GOAL-XXX` and run `./scripts/goal-sync.sh --push T0`.
3. Present the 30-second human sign-off summary (Goal ID, mode, risk tier, `Depends on` (or "independent"), `AC-1..N`, `T1` `*contract*` test paths, `[MANUAL]` QA items, resolved Grill-Me decisions, and explicit **`Assumptions Made`**) and **pause** before writing any code. Wait for the user to approve or run `/goal GOAL-XXX`.
