# Goal Decisions: `GOAL-001`

> Working ADR scratchpad during `T0`–`T5`. At `T6`, `[ROLE: CURATOR]` promotes durable decisions (`<= 3` bullets each) to `docs/DECISIONS.md` and deletes this folder via `git rm -r goals/GOAL-001/`.

## Candidate ADRs
### ADR-Draft-1: Session Authentication & Per-User Board Ownership (`[HIGH_RISK_ZERO_TRUST]`)
- **Context:** Kanban boards and cards must be private to individual users rather than shared in an unauthenticated workspace.
- **Decision:** Wire Laravel Rust session authentication (`/register`, `/login` throttled at `Limit::per_minute(5)`, `/logout`) with `#[validate(authenticated)]`, scope boards by `user_id`, and classify `GOAL-001` as `[HIGH_RISK_ZERO_TRUST]` (`T4` `[ROLE: REDTEAM]`).
- **Consequences:** All Kanban routes enforce auth middleware and policy/ownership checks; `User` secrets stay excluded via `#[serde(skip)]`.

### ADR-Draft-2: Vertical Slicing of Core Kanban MVP vs. Polish Extras
- **Context:** Bundling column reordering, card priority/due-date filters, and pointer drag-and-drop into `GOAL-001` risks bloated contracts and implementation scope.
- **Decision:** Deliver Auth + Boards CRUD + Columns (`create`/`rename`/`delete`) + Cards (`create`/`edit`/`move`/`reorder`/`delete`) in `GOAL-001`, and queue column reordering, card metadata/filters, and drag-and-drop as `GOAL-002` in `docs/BACKLOG.md`.
- **Consequences:** `GOAL-001` lands a cohesive, end-to-end usable Kanban app with accessible button-based card moves while keeping `GOAL-002` cleanly decoupled.

### ADR-Draft-3: Auto-Seeded Default Columns & Transactional Cascade Deletion
- **Context:** Users expect a usable board immediately upon creation and straightforward cleanup when removing obsolete columns or boards.
- **Decision:** Atomically seed `To Do` (`0`), `In Progress` (`1`), and `Done` (`2`) on board creation, and allow deleting non-empty columns/boards behind an explicit UI confirmation modal using transactional cascade deletes plus contiguous `0..N-1` position compaction.
- **Consequences:** Zero orphaned cards or rank gaps on delete; UI confirmation prevents accidental data loss.

### ADR-Draft-4: Public `/` Welcome Compatibility & Stealth `404` Cross-User Isolation
- **Context:** Existing starter test `tests/welcome.rs` asserts `GET /` returns `200`, and unauthorized cross-user requests must not leak whether target board/column/card IDs exist.
- **Decision:** Keep `GET /` public (`200` Welcome with Login/Register or Go to Boards navigation), mount the authenticated workspace at `/boards` (`Authenticate` middleware redirecting guests to `/login`), and return `404 Not Found` on cross-user resource access or cross-board/cross-user `column_id` moves.
- **Consequences:** Preserves starter baseline green while enforcing strict stealth multi-tenant isolation.
