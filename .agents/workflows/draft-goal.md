---
description: Decompose a raw idea into a signed-off goal specification (T0a Decomposer -> T0b Explorer -> T0c Planner).
---

# `/draft-goal` — Requirements Decomposition (`T0a`–`T0c`)

1. Enter via **`[ROLE: ORCHESTRATOR]`** (`.agents/skills/orchestrator-control/SKILL.md`) and read `docs/ACTIVE_STATE.md`, `docs/PRODUCT.md`, and `docs/INVARIANTS.md`.
2. Execute `.agents/skills/goal-authoring/SKILL.md` sequentially:
   - **`T0a` `[ROLE: DECOMPOSER]`:** Non-Goal check, multi-epic slicing, `AC-1..N`, risk classification (`[STANDARD]` vs `[HIGH_RISK_ZERO_TRUST]`), and the **mandatory 5-point Ambiguity Gate**—if any dimension (scope, auth/risk, data/state, interface/UX, error/edge cases) is unstated in the prompt and codebase, **pause and ask 1–3 clarifying questions with recommended defaults** before proceeding to `T0c`.
   - **`T0b` `[ROLE: EXPLORER]`:** Strictly read-only codebase inspection, track `Write` scope mapping, and execution mode selection (`TEAMWORK` default, `SINGLE_AGENT`, or `ORCHESTRATED_PARALLEL`).
   - **`T0c` `[ROLE: PLANNER]`:** Instantiate `goals/GOAL-XXX/{spec.md, progress.md, decisions.md}` from `goals/GOAL-TEMPLATE/`.
3. Present the 30-second human sign-off summary (Goal ID, mode, risk tier, `AC-1..N`, `T1` `*contract*` test paths, `[MANUAL]` QA items, and explicit **`Assumptions Made`**) and **pause** before writing any code. Wait for the user to approve or run `/goal GOAL-XXX`.
