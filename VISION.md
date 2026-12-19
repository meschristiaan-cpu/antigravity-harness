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
5. **It runs anywhere.** It works the same in Antigravity, Claude Code and Claude Projects threads, with the same gates and the same results, and is stack-agnostic.
6. **It is cheap to run.** Always-loaded instructions stay within fixed byte budgets, gates are quiet on success, and `LITE` is the default for standard-risk work.

## Principles
How the harness meets those objectives.

1. **Contract first.** Behaviour is frozen as Red `*contract*` tests before any implementation, so workers cannot weaken the target to go green.
2. **Mechanical over prose.** Every rule that matters is a script with an exit code. Prose explains; gates enforce. Each gate prints its own fix.
3. **Lean memory.** `docs/` is updated in place within fixed budgets. Finished goals are deleted, not archived.
4. **Harness-specific only.** The harness carries only rules a capable model would not follow by itself. It drops general coding or orchestration advice.
5. **Verification is independent.** A fresh, read-only verifier audits the work, and looks at every screenshot rather than trusting exit codes.
6. **The human owns the irreversible.** Spec sign-off, contract amendments, merges, releases and destructive commands always need a person.

## Goals (Current)
- Goal runs complete end to end in a cloud thread.
- A drafted goal reaches an open PR with no prompts after sign-off.
- Downstream repos stay in step with the template through `sync-harness.sh`, with no leftover files.
- Instruction size stays within the `E4-12` caps.

## Non-Goals
- Teaching models how to code or orchestrate in general.
- Parallel swarm execution (cut in v1.6; revisit only with a real multi-track need).
- Stack-specific skills in the template. They belong in the downstream project.
- Merging or releasing without a human.
