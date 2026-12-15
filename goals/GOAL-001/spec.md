# Goal Specification: `GOAL-001` — Authenticated Kanban MVP (Boards, Columns, and Task Cards)

> **Protected after `T1` lock** — Do not edit after `./scripts/lock-t1.sh GOAL-001 --verify-red "<contract_test_cmd>"` pins `harness-t1/GOAL-001` (`exit 2`).

## 1. Metadata
- **Goal ID:** `GOAL-001`
- **Execution Mode:** `[MODE: TEAMWORK]`
- **Risk Tier:** `[HIGH_RISK_ZERO_TRUST]`
- **Branch:** `goal/GOAL-001`

## 2. Problem Statement & Non-Goals
- **Problem:** Signed-in users need a fast, local-first SQLite Kanban workspace in Laravel Rust + Inertia React where they can register/sign in, manage personal boards (auto-seeded with `To Do`, `In Progress`, and `Done` columns), manage columns, and create, edit, move/reorder, and delete task cards with strict per-user isolation.
- **Non-Goals:**
  - Column left/right reordering, card priority/due-date metadata & filtering, and pointer drag-and-drop (deferred to `GOAL-002` in `docs/BACKLOG.md`).
  - Multi-user shared boards, org RBAC, email verification, password reset emails, or OAuth social login.
- **Assumptions Made:**
  - Auth routes use `GET/POST /register`, `GET/POST /login` (marked `#[laravel::auth::page(login)]`, throttled at `Limit::per_minute(5)` per lowercase `email|ip`), and `POST /logout`, using `laravel::hash::Password` and lowercase email normalization (`#[transform(lowercase)]`).
  - Field length bounds: Board `name` required (`1..=100` chars); Column `name` required (`1..=80` chars); Card `title` required (`1..=200` chars) and `description` optional (`Option<String>`, `<= 2000` chars).
  - Positions (`position: i64`) for columns within a board and cards within a column are contiguous `0`-based integers (`0..N-1`), appended at the tail on create and re-compacted atomically inside a SQLite transaction on move or delete.
  - `GET /boards` lists the signed-in user's boards (showing an empty-state `Create your first board` CTA when none exist, or linking/navigating into `GET /boards/{board}` which eager-loads ordered columns and ordered cards).

## 3. Acceptance Criteria (`AC-1..AC-7`)
- **AC-1 (Session Auth & Guest Protection):** Guests can register (`POST /register`), log in (`POST /login`), and log out (`POST /logout`); invalid credentials or duplicate emails fail validation (`422` / session errors), `> 5` failed logins per minute are rate-limited, `GET /` remains `200` public Welcome (with Login/Register or Boards links), and unauthenticated requests to `/boards*`, `/columns*`, or `/cards*` redirect to `/login` (`401` for JSON).
- **AC-2 (Board CRUD & Auto-Seeded Columns):** Authenticated users can create (`POST /boards`), view/switch (`GET /boards`, `GET /boards/{board}`), rename (`PATCH /boards/{board}`), and delete (`DELETE /boards/{board}`) their own boards; board creation atomically seeds `To Do` (`0`), `In Progress` (`1`), and `Done` (`2`) columns, while blank or `> 100`-char names are rejected (`422` / session validation errors).
- **AC-3 (Column Create, Rename & Transactional Cascade Delete):** Board owners can add a column (`POST /boards/{board}/columns`, appended at the next `0`-based `position`), rename a column (`PATCH /columns/{column}`), and delete a column (`DELETE /columns/{column}`), which transactionally cascade-deletes its cards and re-compacts sibling column positions (`0..N-1`); deleting a board cascade-deletes all its columns and cards.
- **AC-4 (Task Card CRUD & Position Compaction):** Board owners can create a card in a column (`POST /columns/{column}/cards` with required `title` `1..=200` chars and optional `description` `<= 2000` chars, appended at the column tail), update `title`/`description` (`PATCH /cards/{card}`), and delete a card (`DELETE /cards/{card}`), re-compacting remaining cards in that column to `0..N-1`; blank or over-length fields fail validation (`422` / session errors).
- **AC-5 (Atomic Card Move & Reorder Within and Across Columns):** `PATCH /cards/{card}/move` (`card_moves::update` accepting target `column_id` on the same board and `0`-based `position`) atomically moves/reorders the card and re-indexes source and destination columns in a SQLite transaction with zero duplicate or skipped positions; moving a card to a column on a different board (even owned by the same user) or a negative/out-of-bounds position is rejected (`422` / `404`) without mutating persisted ranks.
- **AC-6 (Cross-User Stealth `404` Isolation & Secret Redaction — `[HIGH_RISK_ZERO_TRUST]`):** Any read, update, move, or delete targeting another user's board, column, or card—or referencing another user's `column_id`—returns `404 Not Found` with zero database mutation, and no Inertia prop or HTTP response exposes `password` hashes or `remember_token` values.
- **AC-7 (Inertia React Kanban UI & Required States):** `resources/js/pages/` renders `Auth/Login.tsx`, `Auth/Register.tsx`, and the Kanban workspace (`Boards/Index.tsx` & `Boards/Show.tsx`) per `docs/design/UI_UX.md`: board switcher + create/rename/delete controls, horizontally scrollable column lanes with card count badges, inline quick-add card + modal/drawer card editor, accessible move controls (previous/next column & up/down position), confirmation modals before deleting cards/columns/boards, disabled `processing` states, empty states, and inline validation errors.

## 4. Public Contract & Invariants (`T1`)
- **Interfaces / Schemas:**
  - Forward-only SQLite tables: `boards` (`id`, `user_id` FK -> `users.id`, `name`, `created_at`, `updated_at`), `columns` (`id`, `board_id` FK -> `boards.id`, `name`, `position`, `created_at`, `updated_at`), `cards` (`id`, `column_id` FK -> `columns.id`, `title`, `description`, `position`, `created_at`, `updated_at`).
  - Web/Inertia routes in `src/routes/web.rs`:
    - Public/Guest: `GET /` (`welcome::show`), `GET /register` & `POST /register`, `GET /login` (`#[laravel::auth::page(login)]`) & `POST /login`
    - Authenticated: `POST /logout`, `GET /boards`, `POST /boards`, `GET /boards/{board}`, `PATCH /boards/{board}`, `DELETE /boards/{board}`, `POST /boards/{board}/columns`, `PATCH /columns/{column}`, `DELETE /columns/{column}`, `POST /columns/{column}/cards`, `PATCH /cards/{card}`, `DELETE /cards/{card}`, `PATCH /cards/{card}/move`
- **Contract Test File(s):** `tests/kanban_contract.rs`
- **Invariants Preserved:** Harness Invariants `1`–`6` and Domain Invariants `1`–`4` in `docs/INVARIANTS.md`.

## 5. Track Ownership & Write Scope
| Track | Role | Allowed `Write` Paths | Scoped Test Command |
| :--- | :--- | :--- | :--- |
| `T1` | `ARCHITECT` | `goals/GOAL-001/spec.md`, `tests/kanban_contract.rs`, `resources/js/pages/{Auth,Boards}/*.tsx` | `./scripts/lock-t1.sh GOAL-001 --verify-red "cargo test --test kanban_contract"` |
| `T2` | `DOMAIN_IMPL` | `database/migrations/`, `src/models/`, `src/actions/`, `src/lib.rs`, `tests/kanban_domain.rs` | `cargo test --test kanban_domain && cargo clippy --all-targets -- -D warnings` |
| `T3` | `INTEGRATION_IMPL` | `src/routes/web.rs`, `src/http/handlers/`, `src/http/middleware/handle_inertia_requests.rs`, `src/app.rs` | `cargo test --test kanban_contract && cargo test && cargo fmt --check && cargo clippy --all-targets -- -D warnings` |
| `T3b` | `UI_IMPL` | `resources/js/`, `resources/css/app.css` | `npm run types:check && npm run check && npm run build && cargo test` |
| `T4` | `TEST_PYRAMID` | `tests/kanban_redteam.rs` | `./scripts/pre-merge-check.sh` |

## 6. Full Testing Pyramid Plan
- **Unit & Contract (`T1`–`T3b`):** Scoped runs via `./scripts/tdd-loop.sh "<cmd>"`.
- **Integration & Red-Team (`T4`):** `cargo test` (`#[laravel::test]` HTTP + isolated SQLite `refresh_database()`) + `tests/kanban_redteam.rs` adversarial IDOR/throttling/redaction/cross-board probes + `./scripts/pre-merge-check.sh`.
- **Manual / Browser Subagent QA (`T5`):** See `[MANUAL]` items in `goals/GOAL-001/progress.md`.
