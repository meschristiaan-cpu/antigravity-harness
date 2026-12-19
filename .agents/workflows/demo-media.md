---
description: On-demand only. Capture a thorough screenshot and video tour of the whole app, covering every screen and many cases. Never run as part of /goal, /goal-lite, T5 or any other workflow; only when the human types /demo-media.
---

# `/demo-media`: Full App Demo Media (On Demand)

A deliberate, expensive pass: it reads back every screenshot (~1.2k tokens each) and can add tens of MB to the repo. It is **not** part of any goal stage. Per-goal proof stays with `T5` (`.agents/skills/verifier-audit/ui-media.md`).

## 0. Conscious-Decision Gate (Mandatory, No Defaults)
- **Invocation:** run only when the human typed `/demo-media` (or asked for it by name in words). An orchestrator, Verifier, retrospective or any other workflow never starts it, and never suggests it as a next step.
- **Idle check:** refuse while a `goals/GOAL-XXX/t1.lock` lock is committed or `goals/GOAL-XXX/progress.md` shows an open goal; tell the human to finish or pause that goal first.
- **Plan and confirm:** build the case inventory (step 1) first, then show the human, in one message: number of flows and cases, viewports, estimated screenshot count, estimated video length and size, estimated read-back tokens (screenshots × 1.2k), and the output choice:
  1. Keep it out of git: stage in `${TMPDIR:-/tmp}/harness-demo/<YYYY-MM-DD>/` and hand the files over (Recommended).
  2. Commit to `${HARNESS_T5_DEMO_MEDIA_DIR:-docs/media}/demo/`, replacing the previous demo set (only one set is ever kept).
- Start capturing only after an explicit "yes" with an output choice. Headless fallback: ask in plain text with numbered options and wait. Silence, "ok?" or a vague reply is not a yes.

## 1. Case Inventory
Read `docs/system/FUNCTIONAL.md`, `docs/design/UI_UX.md` (if present), the app's routes/navigation, and the ACs of closed goals in `docs/BACKLOG.md`/git history. List every screen and, per flow, the cases to show:
- happy path, start to finish;
- validation errors and domain-error rejections;
- empty, loading and error states; long-content and many-rows states;
- destructive actions with their confirmations, and undo where present;
- auth states (signed out, each role) where the app has them;
- viewports: primary desktop (e.g. `1280x720`) plus mobile `390x844`; dark mode and keyboard-only navigation where the app supports them.
Seed demo data with the project's seed/fixture commands; never touch production data or real accounts.

## 2. Capture
- Drive the running app with a headless browser (Antigravity Browser Subagent; Claude Code: Playwright). Keep one flat folder (`check-t5-media.sh` reads one level): `NN-<flow>_NN-<case>_<viewport>.png`, e.g. `03-checkout_02-card-declined_mobile.png`.
- **Video:** one full walkthrough `demo_full.mp4` (target ≤ 3 min) plus one short clip per major flow `NN-<flow>.mp4`. Record at 1280x720, then compress: `ffmpeg -i in.webm -vcodec libx264 -crf 30 -preset slow -an out.mp4` (keep `.webm` if `ffmpeg` is missing). Every file stays ≤ `HARNESS_T5_MAX_VIDEO_MB` (default 15 MB).
- Pause briefly on each result so viewers can read it; no multi-second frozen frames.

## 3. Visual Read-Back (Blocking)
Never trust script exit codes. Open **every** screenshot, and 3–5 frames per video (`ffmpeg -i clip.mp4 -vf fps=1/3 frame_%02d.png`), and redo any capture showing: wrong state for the case, identical before/after where a change is claimed, clipped controls, scaffold boilerplate or raw DB values, console/network errors, or stalled video. Bugs found in the app are reported, not fixed, in this pass.

## 4. Output
- Write `index.md` in the demo folder: one row per case (flow, case, viewport, file), the video list with durations, and any app bugs found.
- Option 1: list the staged paths and attach the files. Option 2: replace `demo/`, run `./scripts/check-t5-media.sh`, and commit `docs(demo): refresh full app demo media` on a branch for review.
- Finish with: cases covered, screenshot count, video count and total MB, and bugs found.
