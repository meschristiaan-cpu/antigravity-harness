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
4. For UI goals, invoke Antigravity's Browser Subagent (plus demo video capture) to execute every `[MANUAL]` item in `goals/GOAL-XXX/progress.md`, capture numbered screenshots (`01_*.png`, …) and a short walkthrough video (`.mp4`/`.webm`), visually inspect **every** screenshot and video with `view_file`, and attach them to the Walkthrough artifact (or verify `N/A (headless)` CLI evidence for headless goals).
5. Record the final verdict (`PASS` or numbered `BLOCKING` findings) in `goals/GOAL-XXX/progress.md`:
   - On **`BLOCKING`**: return control to `[ROLE: ORCHESTRATOR]` to remediate before re-running `/verify`.
   - On **`PASS`**: if `HARNESS_COMMIT_DEMO_MEDIA=true` and the goal has UI media, `[ROLE: ORCHESTRATOR]` copies verified media into `${HARNESS_T5_DEMO_MEDIA_DIR:-docs/media}/goal-xxx/`, runs `./scripts/check-t5-media.sh` (`exit 0`), and commits atomically (`docs(GOAL-XXX): add T5 verification screenshots and demo video`), then proceeds to `/close-goal` (`T6`).
