---
name: grill-me
description: Claude Code stand-in for Antigravity's native /grill-me. Decision-tree design interview that answers from the codebase first, then asks only what is still open via AskUserQuestion, and returns resolved decisions for goals/GOAL-XXX/decisions.md.
disable-model-invocation: true
---

# `/grill-me` — Design Interview (Claude Code)

Antigravity uses its native `/grill-me`; this skill is the Claude Code equivalent for the `goal-authoring` Grill-Me Gate. Typed on its own (`/grill-me <idea>`), it interviews any idea outside a goal.

## Rules
- **Main session only.** Subagents cannot ask the user questions. Never run this skill inside a subagent; only read-only code exploration may be delegated.
- **Codebase first.** Answer every branch that code, schemas, `docs/`, or `docs/INVARIANTS.md` already settle. Never ask the user what the repository answers.
- **No invented requirements.** An open branch is either asked or listed under `Assumptions Made`; never silently guessed.

## Procedure
1. **Map open branches** across the 5 dimensions: scope & non-goals, auth/roles/risk, data & state rules, interface/UX flow, error & edge cases. Drop any whose answer would not change an acceptance criterion.
2. **Ask in dependency order.** Each `AskUserQuestion` call carries up to 4 **independent** questions (2–4 options each, recommended option first and labelled `(Recommended)`, grounded in code facts). A question that depends on an earlier answer goes in the next call. The built-in "Other" choice covers free-text answers.
3. **Re-check after each answer.** New answers can close or open branches; re-map before the next call.
4. **Stop** when no remaining open point would change any acceptance criterion (zero questions is valid when the prompt and code settle all 5 dimensions).
5. **Headless fallback.** If `AskUserQuestion` is unavailable (`claude -p`, CI), print the open questions as numbered options with the recommended answer and stop for a reply. Only when the user passed `--assume-defaults`, take each recommended answer and list it under `Assumptions Made`.

## Output
Return, for the caller to write into `goals/GOAL-XXX/decisions.md` and `spec.md`:
- **Decisions:** one entry per answered branch (`Context` · `Decision` · `Consequences`), matching the `ADR-Draft-N` format.
- **Settled by code:** branches answered from the repository, with the file that settles each.
- **Assumptions Made:** anything defaulted without asking (or `None`).
