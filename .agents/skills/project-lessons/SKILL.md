---
name: project-lessons
description: Project-specific operational and tooling lessons preserved across harness syncs (<= 80 lines).
---

# Project Operational Lessons

1. **Format GitHub Actions YAML with `vite-plus` (`vp check`)**
   - `npm run check` (`vp check`) enforces `tabWidth: 4` and rejects unquoted colons in YAML scalars across `.github/workflows/*.yml`.
   - Always run `npx vp fmt .github/workflows/<file>.yml` and `npm run check` after editing CI workflows (`HARNESS_LINT_CMD` enforces it before merge).

2. **Generate & Inspect H.264 `.mp4` T5 Demo Videos**
   - Playwright's `record_video_dir` outputs `.webm`, and fresh Ubuntu devboxes do not ship `ffmpeg` by default.
   - Install `ffmpeg` (`sudo apt-get install -y ffmpeg`), transcode to browser/QuickTime-compatible H.264 MP4 (`-vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libx264 -pix_fmt yuv420p -preset slow -crf 22 -movflags +faststart -an`), remove duplicate `.webm`, inspect frames via `view_file`, and verify `./scripts/check-t5-media.sh` (`<= 15 MB`).
