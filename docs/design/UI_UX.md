# UI / UX Design Contract (`docs/design/UI_UX.md`)

> **Optional Tier-2 Context Document** (`<= 100` lines, enforced by `E4-07`). Loaded **only** by `T0b`, `T3b`, `T5`, and `T6`.

## 1. Visual System & Theme Tokens
- **Token Source of Truth:** `resources/css/app.css` (`@import 'tailwindcss';` and `@theme` tokens; Tailwind CSS v4—never create `tailwind.config.js`).
- **Semantic Palette:** Neutral light (`#FDFDFC` / `#FFFFFF` / `#1b1b18`) and dark (`#0a0a0a` / `#161615` / `#EDEDEC`) surfaces with Laravel accent `#F53003` (progress bar in `resources/js/app.tsx`) and semantic Tailwind status tones for success, warning, and destructive states.
- **Typography & Spacing:** `Instrument Sans` (`--font-sans`) and `Instrument Serif` (`--font-serif`) loaded via `resources/views/app.html`; prefer Tailwind v4 `gap-*` over sibling margins.

## 2. Layout & Navigation Shell
- **App Chrome:** Inertia v3 client shell (`resources/js/app.tsx`) rendering pages under `resources/js/pages/*.tsx` inside `resources/views/app.html`; shared layouts go in `resources/js/layouts/`.
- **Responsive Breakpoints:** Desktop primary (`1280×800`) and mobile (`390×844`) responsive Tailwind layouts.

## 3. Component & Interaction Patterns
- **Navigation & Forms:** Always use `@inertiajs/react` `<Link>` for internal navigation and `<Form>` (or `useForm` for programmatic control) for mutations—never raw HTML `<form>` or `<a>` for in-app routes.
- **Typed Props:** Explicitly type every page component's props to match Rust `props! { ... }` payloads; mark optionally loaded relationships as optional (`foo?: Foo[]`).
- **Destructive Actions:** Require explicit confirmation UI and user-safe feedback via `inertia::flash` (`usePage().flash`).

## 4. Required UI States
- **Loading:** Render skeletons or disabled/processing states (`processing` on `<Form>`/`useForm`, `undefined` guards on deferred props).
- **Empty:** Clear empty-state copy and primary CTA when collections return zero records.
- **Error / Unauthorized (`401`/`403`/`404`/`500`):** Handled via `resources/js/pages/Error.tsx` and user-safe inline validation messages with zero sensitive stack leakage.

## 5. Accessibility & Browser QA Bar (`T5`)
- **Keyboard & Semantics:** Semantic landmarks (`main`, `nav`, `button`, `label`), visible focus rings, `Escape` closes dialogs, WCAG AA contrast.
- **Verification:** Playwright E2E tests in `e2e/` plus `T5` Browser Subagent live verification with numbered screenshots and walkthrough demo video inspected via `view_file`.
