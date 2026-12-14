# UI / UX Design Contract (`docs/design/UI_UX.md`)

> **Optional Tier-2 Context Document** (`<= 100` lines, enforced by `E4-07`). Loaded by `T0b`, `T3b`, `T5`, and `T6` only.

## 1. Visual System & Theme Tokens
- **Token Source of Truth:** Filament 5 default theme (`public/css/filament/filament/app.css`) + Tailwind CSS v4 (`resources/css/app.css`, Vite 8).
- **Semantic Palette:** Amber primary (`AdminPanelProvider`), neutral slate/white surfaces, and `ShiftStatus` badge tones (`info` = Scheduled, `warning` = In Progress, `success` = Completed, `danger` = Cancelled).
- **Typography & Spacing:** `Inter` (Filament) / `Instrument Sans` (app), Filament card/table spacing.

## 2. Layout & Navigation Shell
- **App Chrome:** Filament `/admin` sidebar navigation (`Dashboard`, `Cleaners`, `Shifts`, `Sites`), top bar user menu (`Sign out`), full-width content container.
- **Responsive Breakpoints:** `1280x720` desktop primary; responsive Filament mobile drawer at `390x844`.

## 3. Component & Interaction Patterns
- **Forms & Validation:** `CleanerForm`, `SiteForm`, `ShiftForm` via Filament `Schema`. Domain errors from `RosterSchedulingContract` (`ShiftConflictException`, `CleanerInactiveException`, `InvalidShiftWindowException`) surface as danger `Notification` toasts + `$this->halt()`.
- **Data Views:** Sortable/searchable Filament Tables (`ShiftsTable`, `CleanersTable`, `SitesTable`, `WeeklyRosterWidget`) with `SelectFilter` and inline row actions (`Start`, `Complete`, `Cancel`, `Edit`).
- **Destructive Actions:** `Cancel` and `Delete` actions require explicit confirmation (`->requiresConfirmation()`).

## 4. Required UI States
- **Loading:** Livewire/Filament wire:loading indicators on form submissions and table actions.
- **Empty:** Filament table empty-state headings with primary `New` CTA.
- **Error / Unauthorized (`403`/`401`):** Unauthenticated `/admin/*` redirects to `/admin/login`; unauthorized users receive `403 Forbidden` via `User::canAccessPanel()`.

## 5. Accessibility & Browser QA Bar (`T5`)
- **Keyboard & Focus:** Logical tab order, visible focus rings, `Escape` closes confirmation modals.
- **Browser Subagent Verification:** `[MANUAL]` items and `tests/Browser/` (`--group=browser`) assert rendered DOM state and `assertNoJavascriptErrors()`.
