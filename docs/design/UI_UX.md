# UI / UX Design Contract (`docs/design/UI_UX.md`)

> **Optional Tier-2 Context Document** (`<= 100` lines, enforced by `E4-07`). Delete `docs/design/` if this repository is headless/CLI. Loaded **only** by `T0b` (Explorer), `T3b` (UI), `T5` (Verifier + Browser QA), and `T6` (Curator)—never by `T2` domain or `T3` backend workers.

## 1. Visual System & Theme Tokens
- **Token Source of Truth:** `resources/css/app.css` (Tailwind CSS v4 `@theme` tokens: `--font-sans` `Instrument Sans`, `--font-serif` `Instrument Serif`) and `resources/views/app.html`. Do not duplicate raw CSS here.
- **Semantic Palette:** High-contrast neutral board canvas (`#f8f8f7` / `#ffffff` card surfaces, `#1b1b18` primary ink, `#706f6c` muted text per `resources/js/pages/Error.tsx`), subtle borders, and semantic status tones (neutral/backlog, info/in-progress, success/done, danger/destructive delete).
- **Typography & Spacing:** `Instrument Sans` UI typography, compact card padding (`p-3`–`p-4`), consistent `rounded-lg`/`rounded-xl` radii, and clear visual hierarchy for column headers + card count badges.

## 2. Layout & Navigation Shell
- **App Chrome:** Compact top header bar (board list link, inline board rename, board switcher `<select>`, `+ New Board` modal trigger, `Delete board` confirm trigger, user name, and `Log out`) above a full-height horizontally scrollable column board container.
- **Responsive Breakpoints:** Desktop primary (`1280×800`) displays multi-column side-by-side lanes (`sm:w-80`); mobile (`390×844`) scrolls columns smoothly (`snap-x`) with unclipped primary actions.

## 3. Component & Interaction Patterns
- **Modals vs. Drawers vs. Inline:** Per-column inline quick-add (`+ Notes` / `Add card`) for rapid creation; `CardEditModal` (`title` + optional `description`) for editing; `NewBoardModal` for creating boards from the workspace header; `ConfirmModal` for deletes.
- **Forms & Validation:** Use Inertia `useForm` with `noValidate`, visible `<label>`s, inline `role="alert"` field errors from Laravel `422` responses, and disabled/loading submit buttons while `processing`.
- **Card Movement & Data Views:** Accessible card move controls (`← ↑ ↓ →` buttons with boundary `disabled` states and `aria-label`s; pointer drag-and-drop and priority badges queued in `GOAL-002`), plus column card count badges.
- **Destructive Actions:** Deleting a card, column (including non-empty columns), or board requires an explicit `ConfirmModal` stating the exact consequence; never silent delete.

## 4. Required UI States
Every interactive view must explicitly handle:
- **Loading:** Pending indicator (`processing` state or skeleton placeholders) during Inertia visits/mutations—never a blank white screen.
- **Empty:** Empty board state with primary `Create first board/column` CTA; empty column state with unobtrusive drop-target + `Add card` affordance.
- **Error / Unauthorized (`403`/`404`/`422`):** Render user-safe inline alerts for form errors or `resources/js/pages/Error.tsx` for HTTP errors without leaking stack traces.

## 5. Accessibility & Browser QA Bar (`T5`)
- **Keyboard & Focus:** Logical tab order, visible focus rings, `Escape` closes modals, focus trapped/restored on modal close.
- **Semantics & Contrast:** Semantic landmarks (`main`, `nav`, `button`, `label`), accessible names on icon buttons, WCAG AA contrast.
- **Browser Subagent Verification:** `[MANUAL]` items in `goals/GOAL-XXX/progress.md` must verify both functional `AC-1..N` and visual/state compliance with this contract, producing numbered screenshots + a short walkthrough demo video (`.mp4`/`.webm`) inspected via `view_file` before `T5` `PASS`.
