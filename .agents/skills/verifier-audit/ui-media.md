# `T5` UI Media: Live QA, Screenshots and Demo Video

Read only for goals with a UI. Part of `verifier-audit`; the read-only rules there still apply.

- For every `[MANUAL]` item in `goals/GOAL-XXX/progress.md`, invoke Antigravity's Browser Subagent (or headless browser recorder when capturing video) against the running app/preview to exercise the real UI flow end-to-end.
- **Capture Numbered Screenshots + Short Demo Video:** Produce numbered key-step screenshots (`01_<step>.png`, `02_<step>.png`, …) covering every `[MANUAL]` item (including both happy paths and domain-error rejections) **plus** (except in `[MODE: LITE]`) a short walkthrough demo video (`goal-xxx_demo.mp4`, or `.webm` if `ffmpeg` is unavailable). Keep screenshots to the minimum that proves each item: usually one, plus a "before" shot only where a state change is claimed (each image costs ~1.2k tokens to read back). Stage media in the artifact directory during read-only `T5` verification.
- **Mandatory Visual Read-Back (`view_file`):** Never trust a Playwright/browser script exit code alone. Open and visually inspect **every** captured screenshot **and** the demo video with `view_file` before marking any `[MANUAL]` row `PASS`.
- **Negative Visual & UX Checks (Blocking on Failure):** Issue `VERDICT: BLOCKING` if any screenshot or video frame shows: (a) unintended form validation errors when a domain error or successful mutation was claimed, (b) identical before/after screenshots when a state change was claimed, (c) multi-second frozen/stalled video segments from broken selectors, (d) clipped primary controls/table actions at the primary viewport (`docs/design/UI_UX.md`, e.g., `1280x720`), (e) unreplaced framework/scaffold boilerplate (e.g., default brand name or info widgets) or raw unformatted DB values/enum slugs, or (f) missing `UI_UX.md` loading/empty/error states or console/network errors.
- **Walkthrough & Repo Media Handoff:** Attach verified screenshots and video to the Walkthrough artifact and list their exact staged paths under `Verified T5 Media:` so `[ROLE: ORCHESTRATOR]` persists the screenshots to `${HARNESS_T5_DEMO_MEDIA_DIR:-docs/media}/goal-xxx/` upon `VERDICT: PASS` (when `HARNESS_COMMIT_DEMO_MEDIA=true`; the video goes in the PR unless `HARNESS_COMMIT_DEMO_VIDEO=true`), preserving `[ROLE: VERIFIER]`'s strict read-only boundary.
- If `spec.md` declares `[MODE: LITE]`, capture one screenshot per `[MANUAL]` item and skip the demo video and media handoff (all other checks unchanged).

A full-app tour with many cases is out of scope here: that is `/demo-media`, which only the human starts.

## Claude Code Notes
- Inspect PNGs with `Read`. `Read` cannot open video: extract 3–5 frames (`ffmpeg -i demo.mp4 -vf fps=1/3 frame_%02d.png`) and `Read` those.
- Drive the browser with Playwright CLI/MCP or Chrome MCP.
- Stage media in `${TMPDIR:-/tmp}/harness-t5/GOAL-XXX/` (the Verifier writes nothing in the repo). The Walkthrough is the closeout summary and PR description, linking the committed `docs/media/goal-xxx/` files.
