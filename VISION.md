# Harness Vision (`VISION.md`)

Why this harness exists and what every change to it is judged against. For how it works, see `AGENTS.md`, `.antigravity/rules.md` and `README.md`.

## North Star
**A user can easily specify a goal, then let it run to a reviewable pull request in a proper, standardised way.**

Every change to the harness should move it closer to this. A change that adds safety but makes goals harder to specify or more likely to stall has to earn its place.

## Objectives
What the North Star means in practice. Each one should stay true at every release.

1. **Specifying is easy.** One sentence starts a goal (`/draft-goal`). The harness reads the code first and asks only what the code can't answer. The user approves a fixed-shape spec once.
2. **Running is hands-off.** After sign-off, `T1`–`T6` run without prompts and end with an open PR. The run halts only on a few named conditions: the contract contradicts reality, debugging is exhausted, the verifier still blocks, or sync fails.
3. **Every run is standardised.** Every goal follows the same path: a locked Red contract, implementation, an independent read-only verifier, curated docs, and a PR. The mode (`LITE` or `TEAMWORK`) is picked from the spec, not by the user.
4. **Runs survive interruption.** Every step is pushed. The `T1` lock and the `Next:` resume pointer travel with the goal branch, so a run can resume on any machine or in any thread.
5. **It runs anywhere.** One canonical core (`AGENTS.md`, `.agents/`, `scripts/`) with thin adapters for Antigravity, Claude Code and Claude Projects threads, and no stack assumptions. The Git and CLI gates behave the same everywhere. Host features such as pre-edit hooks and live browser QA are used where the host has them, and their absence is stated, never silently skipped.
6. **Context is engineered, not accumulated.** An agent at any stage sees exactly what that stage needs and nothing more, so it stays sharp and cheap to run. Token cost is a design constraint on every change, not an afterthought.

## Principles
How the harness meets those objectives.

1. **Context engineering comes first.** The context window is the scarcest resource, and every byte loaded competes for the model's attention. Concretely:
   - **Small always-loaded core.** `AGENTS.md`, `CLAUDE.md` and `rules.md` stay under 6,000 bytes together.
   - **Load on demand.** The orchestrator is a small core plus one stage card read only when that stage starts. Skills, Tier-2 docs and the backlog load only for the roles that need them.
   - **Hard caps, enforced.** Every instruction file and Tier-1 doc has a byte, line or token budget checked by the `E4` evals, so context can't creep back.
   - **Fresh context where it matters.** The `T5` verifier starts clean, and workers get only their track's scope.
   - **Quiet tools.** Gates print one line on success and the tail of the output on failure.
   - **State over history.** Resume from `progress.md`'s `Next:` line and live git state, not from transcripts.
2. **Contract first.** Behaviour is frozen as Red `*contract*` tests before any implementation, so workers cannot weaken the target to go green.
3. **Mechanical over prose.** Every rule that matters is a script with an exit code. Prose explains; gates enforce. Each gate prints its own fix.
4. **Lean memory.** `docs/` is updated in place within fixed budgets. Finished goals are deleted, not archived.
5. **Harness-specific only.** The harness carries only rules a capable model would not follow by itself. It drops general coding or orchestration advice.
6. **Verification is independent.** A fresh, read-only verifier audits the work, and looks at every screenshot rather than trusting exit codes.
7. **The human owns the irreversible.** Spec sign-off, contract amendments, merges, releases and destructive commands always need a person.

## Goals (Current)
- Goal runs complete end to end in a cloud thread.
- A drafted goal reaches an open PR with no prompts after sign-off.
- Downstream repos stay in step with the template through `sync-harness.sh`, with no leftover files.
- Instruction size stays within the `E4-12` caps, and each release reads less per run than the one before it.

## Non-Goals
- Teaching models how to code or orchestrate in general.
- Parallel swarm execution (cut in v1.6; revisit only with a real multi-track need).
- Stack-specific skills in the template. They belong in the downstream project.
- Merging or releasing without a human.
