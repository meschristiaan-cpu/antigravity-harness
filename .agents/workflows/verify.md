---
description: Run T5 fresh clean-context read-only diff audit plus Browser Subagent verification of [MANUAL] QA items.
---

# `/verify` — `T5` Independent Verification & Browser Subagent QA

1. Spawn **`[ROLE: VERIFIER]`** in a **fresh, clean, strictly read-only** context following `.agents/skills/verifier-audit/SKILL.md`.
2. Execute mechanical verification gates:
   - `./scripts/check-protected-paths.sh`
   - `./scripts/check-atomic-commits.sh`
   - `./scripts/pre-merge-check.sh`
3. Audit `git diff origin/main...HEAD` and `git log --stat origin/main..HEAD` against `goals/GOAL-XXX/spec.md` (`AC-1..N`), atomic commit discipline, and `docs/INVARIANTS.md`.
4. Invoke Antigravity's Browser Subagent to execute every `[MANUAL]` item listed in `goals/GOAL-XXX/progress.md` against the running app/preview and attach screenshots to the Walkthrough artifact.
5. Record the final verdict (`PASS` or numbered `BLOCKING` findings) in `goals/GOAL-XXX/progress.md`:
   - On **`BLOCKING`**: return control to `[ROLE: ORCHESTRATOR]` to remediate before re-running `/verify`.
   - On **`PASS`**: proceed to `/close-goal` (`T6`).
