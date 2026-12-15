# Goal Backlog & Tech Debt (`docs/BACKLOG.md`)

> **Optional Tier-2 Context Document** (`<= 60` lines, enforced by `E4-09`). Loaded **only** by `ORCHESTRATOR` (when picking next work), `T0a`/`T0c` (`goal-authoring`), and `T6` (`CURATOR`)—**never** by `T1`–`T4` workers. Delete if you track roadmaps and tech debt exclusively in GitHub Issues.

## Queued Goals & Multi-Epic Slices
| Goal ID | Title / Vertical Slice | Source | Status |
| :--- | :--- | :--- | :--- |
| `GOAL-002` | Kanban Polish: Column left/right reordering, card priority/due-date badges & filtering, and pointer drag-and-drop | Sliced from `GOAL-001` (`T0a`) | Queued |

## Non-Blocking Tech Debt & Follow-Ups
| Priority | Item | Origin | Suggested Goal |
| :--- | :--- | :--- | :--- |
| Low | Add inline error toast/alert on `Boards/Show.tsx` for stale-tab `router.patch`/`router.delete` `422` failures | `T5` Verifier (`GOAL-001`) | `GOAL-002` |
| Low | Add explicit empty-columns helper banner on `Boards/Show.tsx` when all columns are deleted | `T5` Verifier (`GOAL-001`) | `GOAL-002` |
