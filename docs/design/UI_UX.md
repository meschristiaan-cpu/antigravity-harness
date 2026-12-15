# UI / UX Design Contract (`docs/design/UI_UX.md`)

> **Optional Tier-2 Context Document** (`<= 100` lines, enforced by `E4-07`). Delete `docs/design/` if this repository is headless/CLI. Loaded **only** by `T0b` (Explorer), `T3b` (UI), `T5` (Verifier + Browser QA), and `T6` (Curator)—never by `T2` domain or `T3` backend workers.

## 1. Visual System & Theme Tokens
- **Token Source of Truth:** `resources/css/app.css` (Tailwind CSS v4 `@theme` tokens: `--font-sans` `Instrument Sans`, `--font-serif` `Instrument Serif`) and `resources/views/app.html`. Do not duplicate raw CSS here.
- **Semantic Palette:** High-contrast neutral board canvas (`#f8f8f7` / `#ffffff` card surfaces, `#1b1b18` primary ink, `#706f6c` muted text per `resources/js/pages/Error.tsx`), subtle borders, and semantic status tones (neutral/backlog, info/in-progress, success/done, danger/destructive delete).
- **Typography & Spacing:** `Instrument Sans` UI typography, compact card padding (`p-3`–`p-4`), consistent `rounded-lg`/`rounded-xl` radii, and clear visual hierarchy for column headers + card count badges.

## 2. Layout & Navigation Shell
- **App Chrome:** Compact top header bar (app title, board selector/switcher if multiple boards, primary `+ New Card` / `+ Add Column` actions) above a full-height horizontally scrollable column board container.
- **Responsive Breakpoints:** Desktop primary (`1280×800`) displays multi-column side-by-side lanes (`w-72`–`w-80`); mobile (`390×844`) scrolls columns smoothly (`snap-x` or stacked lane switcher) with unclipped primary actions.

## 3. Component & Interaction Patterns
- **Modals vs. Drawers vs. Inline:** Inline quick-add input at column top/bottom for rapid card creation (title required); modal dialog or slide-over drawer for editing full card details (title, description, column/status, priority).
- **Forms & Validation:** Use Inertia `useForm` / `<Form>` with visible labels, inline field validation messages from Laravel `422` errors, and disabled/loading submit buttons while `processing`.
- **Card Movement & Data Views:** Support both accessible move controls (explicit column/position action buttons or keyboard move shortcuts) and pointer drag-and-drop; display card count per column and clear priority/status chips.
- **Destructive Actions:** Deleting a card or non-empty column requires an explicit confirmation modal stating the consequence; never silent delete.

## 4. Required UI States
Every interactive view must explicitly handle:
- **Loading:** Pending indicator (`processing` state or skeleton placeholders) during Inertia visits/mutations—never a blank white screen.
- **Empty:** Empty board state with primary `Create first board/column` CTA; empty column state with unobtrusive drop-target + `Add card` affordance.
- **Error / Unauthorized (`403`/`404`/`422`):** Render user-safe inline alerts for form errors or `resources/js/pages/Error.tsx` for HTTP errors without leaking stack traces.

## 5. Accessibility & Browser QA Bar (`T5`)
- **Keyboard & Focus:** Logical tab order, visible focus rings, `Escape` closes modals, focus trapped/restored on modal close.
- **Semantics & Contrast:** Semantic landmarks (`main`, `nav`, `button`, `label`), accessible names on icon buttons, WCAG AA contrast.
- **Browser Subagent Verification:** `[MANUAL]` items in `goals/GOAL-XXX/progress.md` must verify both functional `AC-1..N` and visual/state compliance with this contract, producing numbered screenshots + a short walkthrough demo video (`.mp4`/`.webm`) inspected via `view_file` before `T5` `PASS`.
