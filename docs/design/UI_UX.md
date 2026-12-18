# UI / UX Design Contract (`docs/design/UI_UX.md`)

> **Optional Tier-2 Context Document** (`<= 100` lines, enforced by `E4-07`). Delete `docs/design/` if this repository is headless/CLI. Loaded **only** by `T0b` (Explorer), `T3b` (UI), `T5` (Verifier + Browser QA), and `T6` (Curator)—never by `T2` domain or `T3` backend workers.

## 1. Visual System & Theme Tokens
- **Token Source of Truth:** _(Point to actual CSS/Tailwind/theme file, e.g., `src/client/styles.css` or `tailwind.config.ts`—do not duplicate raw CSS dumps here.)_
- **Semantic Palette:** _(Primary accent, neutral surfaces, semantic status tones: success/active, warning/superseded, danger/error/voided.)_
- **Typography & Spacing:** _(Font stack, heading/body hierarchy, spacing & border-radius scale.)_

## 2. Layout & Navigation Shell
- **App Chrome:** _(Header/sidebar structure, primary navigation items, active-route indicator, max content width.)_
- **Responsive Breakpoints:** _(Target desktop & mobile breakpoints, e.g., `1280×800` desktop primary, `390×844` mobile if applicable.)_

## 3. Component & Interaction Patterns
- **Modals vs. Drawers vs. Inline:** _(When to use a modal dialog, side drawer, or inline edit.)_
- **Forms & Validation:** _(Label placement, inline field errors, submit button loading/disabled state, keyboard submit.)_
- **Data Views:** _(Table/card density, filter/search placement, status badges, pagination/sorting conventions.)_
- **Destructive Actions:** _(Require explicit confirmation modal + clear reason/consequence wording; never silent delete.)_

## 4. Required UI States
Every interactive view must explicitly handle:
- **Loading:** _(Skeleton or scoped spinner—never blank white screen.)_
- **Empty:** _(Clear explanation + primary CTA when no records exist or filters match zero rows.)_
- **Error / Unauthorized (`403`/`401`):** _(User-safe inline alert with zero sensitive/internal stack leakage and clear recovery action.)_

## 5. Accessibility & Browser QA Bar (`T5`)
- **Keyboard & Focus:** Logical tab order, visible focus rings, `Escape` closes modals, focus trapped/restored on modal close.
- **Semantics & Contrast:** Semantic landmarks (`main`, `nav`, `button`, `label`), accessible names on icon buttons, WCAG AA contrast.
- **Browser Subagent Verification:** `[MANUAL]` items in `goals/GOAL-XXX/progress.md` must verify both functional `AC-1..N` and visual/state compliance with this contract, producing numbered screenshots + a short walkthrough demo video (`.mp4`/`.webm`) inspected via `view_file` before `T5` `PASS`.
