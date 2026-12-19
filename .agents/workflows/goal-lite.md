---
description: Run a drafted goal (GOAL-XXX) through the shorter [MODE: LITE] pipeline - T1 contract lock, one implementation track, T5 Verifier with screenshots only, short T6.
---

# `/goal-lite`: Lite Execution

Triggered by `/goal-lite GOAL-XXX` or by asking in words ("run GOAL-XXX using goal-lite"); both force `LITE`.

1. Load `.agents/skills/orchestrator-control/SKILL.md` as `[ROLE: ORCHESTRATOR]` and do its state-first entry. No goal yet: redirect to `/draft-goal`.
2. `./scripts/preflight.sh GOAL-XXX` (`exit 6`: refuse, name the unmerged goals, list the `READY` ones).
3. **Eligibility:** `[STANDARD]` risk, one track, no schema or `docs/INVARIANTS.md` change. `[HIGH_RISK_ZERO_TRUST]` or bigger: say so and run `/goal GOAL-XXX`. If eligible but `spec.md` names another mode, record `[MODE: LITE]` in `progress.md` (never edit `spec.md` after `T1`).
4. Follow `.agents/skills/orchestrator-control/stages/lite.md` hands-off.
5. Finish with a short summary: commits, `T5` verdict, and the `Retrospective Learn:` line.
