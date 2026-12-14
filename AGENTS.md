# Antigravity Agentic Engineering Harness (`AGENTS.md`)

> **Stack-Agnostic Operating Manual** for **Google Antigravity** featuring a **Top-Level `[ROLE: ORCHESTRATOR]` Control Plane (`/goal`)**, 3-stage requirements decomposition (`T0a`–`T0c` via `/draft-goal`), contract-first TDD (`T1`), right-sized execution modes (`TEAMWORK` default, `SINGLE_AGENT` for small fixes, `ORCHESTRATED_PARALLEL` `/swarm` for 3+ disjoint tracks), bounded self-healing loops, full-pyramid testing + Browser Subagent QA, anti-bloat curation, and harness evals.

## 1. Control-Plane Architecture (`[ROLE: ORCHESTRATOR]` at the Top)
Every `/draft-goal` or `/goal` invocation enters through **`[ROLE: ORCHESTRATOR]`** (`.agents/skills/orchestrator-control/SKILL.md`), which **never** writes application or test code—it inspects `docs/ACTIVE_STATE.md` + `goals/GOAL-XXX/progress.md`, selects or enforces the right execution mode, checks mechanical gates, and dispatches specialist roles:
- **`[MODE: SINGLE_AGENT]` (~15%):** Localized 1–2 file fixes with zero schema/invariant/contract changes $\rightarrow$ direct edit + `./scripts/pre-merge-check.sh`.
- **`[MODE: TEAMWORK]` (~75–80% — DEFAULT):** Standard multi-layer features $\rightarrow$ `/draft-goal` (`T0a`–`T0c`) $\rightarrow$ `/goal GOAL-XXX` (`T1` + `lock-t1.sh` $\rightarrow$ sequential `T2` $\rightarrow$ `T3` $\rightarrow$ `T3b` on `goal/GOAL-XXX` $\rightarrow$ `T4` $\rightarrow$ fresh `T5` `Verifier` + Browser Subagent QA $\rightarrow$ `T6` `Curator`).
- **`[MODE: ORCHESTRATED_PARALLEL]` (`/swarm`, ~5–10%):** Only when $\ge 3$ strictly disjoint `Write` tracks exist behind a locked `T1` contract (`../wt-GOAL-XXX-{t2,t3,t3b}`).

## 2. Core Principles
1. **Two-Command Developer Ergonomics:** `/draft-goal "<messy idea>"` decomposes requirements (`T0a`–`T0c`); `/goal GOAL-XXX` drives execution (`T1`–`T6`).
2. **Mechanical Protected-Path Enforcement:** `./scripts/check-protected-paths.sh` blocks edits to frozen `*contract*` tests, `goals/*/spec.md`, `scripts/harness.env`, `scripts/*.sh`, and `docs/INVARIANTS.md` (`exit 2`) after `harness-t1` is pinned.
3. **Script-Owned Bounded Loops (`T2`–`T4`):** Workers iterate via `./scripts/tdd-loop.sh "<scoped_test_cmd>"` (attempts persisted in `.git/harness-loop-attempts`). On `exit 3`, halt and escalate to `[ROLE: DEBUGGER]`.
4. **Full Testing Pyramid + Browser Subagent QA (`T4` -> `T5`):** `T4` wires integration (`HARNESS_INTEGRATION_CMD`) and E2E (`HARNESS_E2E_CMD`) tests; `T5` runs a fresh read-only `Verifier` diff audit + Browser Subagent live verification on `[MANUAL]` items with numbered screenshots and a short walkthrough demo video (`.mp4`/`.webm`) visually inspected via `view_file` (persisted to `docs/media/goal-xxx/` on `PASS` for UI goals).
5. **Curated Anti-Bloat Memory (`T6`):** `Curator` updates `docs/` **in place**, promotes durable ADRs (`<= 3` bullets) to `docs/DECISIONS.md`, keeps `docs/ACTIVE_STATE.md <= 40` lines and Tier-1 `docs/ <= 6,000` tokens, and runs `git rm -r goals/GOAL-XXX/`.
6. **Atomic Commit Discipline (`T1`–`T6`):** Every commit represents one cohesive, buildable unit (except the `T1` Red contract lock) using Conventional Commits (`<type>(<scope>): <summary>`), enforced mechanically by `./scripts/check-atomic-commits.sh` (`exit 4`) and `.agents/skills/atomic-commits/SKILL.md`.
