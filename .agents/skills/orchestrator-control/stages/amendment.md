# Audited `T1` Contract Amendment

Workers never edit frozen `*contract*` tests or `goals/GOAL-XXX/spec.md` on their own. If implementation proves the contract wrong:
1. Halt the worker and show the user the exact contradiction.
2. Get explicit human sign-off before touching any protected file.
3. Record the rationale as an ADR in `goals/GOAL-XXX/decisions.md`.
4. Commit the updated `spec.md` and `*contract*` tests atomically: `refactor(GOAL-XXX): amend T1 <feature> contract`.
5. Re-pin with `./scripts/lock-t1.sh GOAL-XXX --force`, update the lock SHA in `progress.md`, push, and resume the interrupted stage.
