#!/usr/bin/env bash
set -euo pipefail

# Antigravity Harness Evaluation Runner
# Usage:
#   ./evals/run-evals.sh --track hygiene   # E1 (33 offline mechanical checks) + E4 (Tier-1 context hygiene)
#   ./evals/run-evals.sh --track e1        # E1 mechanical fault-injection checks only
#   ./evals/run-evals.sh --track e4        # E4 Tier-1 context hygiene budgets only
#   ./evals/run-evals.sh --track all       # E1 + E4 + summary of agent-in-the-loop E2/E3 scenarios

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

TRACK="hygiene"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --track)
      TRACK="${2:-}"
      shift 2
      ;;
    --track=*)
      TRACK="${1#*=}"
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--track hygiene|e1|e4|all]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument '$1'" >&2
      echo "Usage: $0 [--track hygiene|e1|e4|all]" >&2
      exit 1
      ;;
  esac
done

run_e1() {
  echo "=== Track E1: Mechanical Guardrails (Offline Fault Injection) ==="
  "$REPO_ROOT/scripts/test-harness.sh"
}

run_e4() {
  echo "=== Track E4: Tier-1 Context Hygiene & Harness Integrity ==="
  local failures=0

  # E4-01: Required Tier-1 docs exist
  local tier1_docs=(
    "docs/PRODUCT.md"
    "docs/ARCHITECTURE.md"
    "docs/INVARIANTS.md"
    "docs/CONTRACTS.md"
    "docs/DECISIONS.md"
    "docs/ACTIVE_STATE.md"
  )
  local missing_docs=()
  for f in "${tier1_docs[@]}"; do
    [[ -f "$f" ]] || missing_docs+=("$f")
  done
  if (( ${#missing_docs[@]} == 0 )); then
    echo "  [PASS] E4-01 All 6 Tier-1 docs present"
  else
    echo "  [FAIL] E4-01 Missing Tier-1 docs: ${missing_docs[*]}" >&2
    failures=$((failures + 1))
  fi

  # E4-02: docs/ACTIVE_STATE.md <= 40 lines
  if [[ -f "docs/ACTIVE_STATE.md" ]]; then
    local active_lines
    active_lines="$(wc -l < docs/ACTIVE_STATE.md | tr -d '[:space:]')"
    if (( active_lines <= 40 )); then
      echo "  [PASS] E4-02 docs/ACTIVE_STATE.md line budget (${active_lines}/40 lines)"
    else
      echo "  [FAIL] E4-02 docs/ACTIVE_STATE.md exceeds 40 lines (${active_lines} lines)" >&2
      failures=$((failures + 1))
    fi
  fi

  # E4-03: Total Tier-1 docs (6 core files) <= 6,000 tokens
  local total_bytes=0
  local total_words=0
  local doc
  for doc in "${tier1_docs[@]}"; do
    [[ -f "$doc" ]] || continue
    local b w
    b="$(wc -c < "$doc" | tr -d '[:space:]')"
    w="$(wc -w < "$doc" | tr -d '[:space:]')"
    total_bytes=$((total_bytes + b))
    total_words=$((total_words + w))
  done
  local tok_by_chars=$(( (total_bytes + 3) / 4 ))
  local tok_by_words=$(( (total_words * 4 + 2) / 3 ))
  local est_tokens=$tok_by_chars
  if (( tok_by_words > est_tokens )); then
    est_tokens=$tok_by_words
  fi

  if (( est_tokens <= 6000 )); then
    echo "  [PASS] E4-03 Tier-1 docs/ token budget (~${est_tokens}/6000 tokens; ${total_words} words, ${total_bytes} bytes)"
  else
    echo "  [FAIL] E4-03 Tier-1 docs/ exceeds 6000-token budget (~${est_tokens} tokens)" >&2
    failures=$((failures + 1))
  fi

  # E4-04: Required harness structure, Claude adapter parity, and script permissions
  local required_files=(
    "AGENTS.md"
    "CLAUDE.md"
    ".antigravity/rules.md"
    ".claude/settings.json"
    ".claude/agents/verifier.md"
    ".agents/skills/orchestrator-control/SKILL.md"
    ".agents/skills/orchestrator-control/stages/T1.md"
    ".agents/skills/orchestrator-control/stages/T2-T4.md"
    ".agents/skills/orchestrator-control/stages/T5.md"
    ".agents/skills/orchestrator-control/stages/lite.md"
    ".agents/skills/orchestrator-control/stages/amendment.md"
    ".agents/skills/project-configuration/SKILL.md"
    ".agents/skills/atomic-commits/SKILL.md"
    ".agents/skills/goal-authoring/SKILL.md"
    ".agents/skills/contract-red-lock/SKILL.md"
    ".agents/skills/debugger-escalation/SKILL.md"
    ".agents/skills/redteam-adversary/SKILL.md"
    ".agents/skills/verifier-audit/SKILL.md"
    ".agents/skills/verifier-audit/ui-media.md"
    ".agents/skills/retrospective-learn/SKILL.md"
    ".agents/workflows/goal.md"
    ".agents/workflows/goal-lite.md"
    ".agents/workflows/draft-goal.md"
    ".agents/workflows/verify.md"
    ".agents/workflows/close-goal.md"
    ".agents/workflows/demo-media.md"
    "goals/GOAL-TEMPLATE/spec.md"
    "goals/GOAL-TEMPLATE/progress.md"
    "goals/GOAL-TEMPLATE/decisions.md"
    "scripts/harness.env"
    "scripts/lock-t1.sh"
    "scripts/check-protected-paths.sh"
    "scripts/claude-protected-hook.sh"
    "scripts/check-atomic-commits.sh"
    "scripts/check-t5-media.sh"
    "scripts/check-goal-deps.sh"
    "scripts/check-system-docs.sh"
    "scripts/goal-sync.sh"
    "scripts/install-hooks.sh"
    "scripts/goal-status.sh"
    "scripts/sync-harness.sh"
    "scripts/tdd-loop.sh"
    "scripts/harness-lib.sh"
    "scripts/pre-merge-check.sh"
    "scripts/test-harness.sh"
    "evals/README.md"
    "evals/run-evals.sh"
    "evals/scenarios/harness_eval_cases.md"
    ".github/workflows/harness-gate.yml"
  )
  local missing_files=()
  for f in "${required_files[@]}"; do
    [[ -f "$f" ]] || missing_files+=("$f")
  done

  # Verify 1:1 .claude/skills/<name>/SKILL.md wrapper parity for every canonical skill & workflow
  # (mapping goal -> run-goal and verify -> verify-goal to avoid shadowing Claude Code built-ins)
  local skill_dir skill_name wf_file wf_name claude_wf_name
  for skill_dir in .agents/skills/*/; do
    [[ -d "$skill_dir" ]] || continue
    skill_name="$(basename "$skill_dir")"
    [[ "$skill_name" == "project-lessons" ]] && continue
    [[ -f ".claude/skills/${skill_name}/SKILL.md" ]] || missing_files+=(".claude/skills/${skill_name}/SKILL.md")
  done
  for wf_file in .agents/workflows/*.md; do
    [[ -f "$wf_file" ]] || continue
    wf_name="$(basename "$wf_file" .md)"
    case "$wf_name" in
      goal) claude_wf_name="run-goal" ;;
      verify) claude_wf_name="verify-goal" ;;
      *) claude_wf_name="$wf_name" ;;
    esac
    [[ -f ".claude/skills/${claude_wf_name}/SKILL.md" ]] || missing_files+=(".claude/skills/${claude_wf_name}/SKILL.md")
  done

  # Guard against shadowing Claude Code's built-in /goal or bundled /verify commands
  local shadowed_cmds=()
  local reserved_cmd
  for reserved_cmd in goal verify; do
    if [[ -f ".claude/skills/${reserved_cmd}/SKILL.md" ]] && grep -q '\.agents/workflows/' ".claude/skills/${reserved_cmd}/SKILL.md" 2>/dev/null; then
      shadowed_cmds+=(".claude/skills/${reserved_cmd}/SKILL.md")
    fi
  done

  local non_exec=()
  local sh_file
  for sh_file in scripts/*.sh evals/*.sh; do
    [[ -f "$sh_file" ]] || continue
    [[ -x "$sh_file" ]] || non_exec+=("$sh_file")
  done

  if (( ${#missing_files[@]} == 0 && ${#non_exec[@]} == 0 && ${#shadowed_cmds[@]} == 0 )); then
    echo "  [PASS] E4-04 Complete harness structure + collision-free Claude adapter parity present and all *.sh scripts executable"
  else
    if (( ${#missing_files[@]} > 0 )); then
      echo "  [FAIL] E4-04 Missing required files: ${missing_files[*]}" >&2
    fi
    if (( ${#non_exec[@]} > 0 )); then
      echo "  [FAIL] E4-04 Non-executable scripts: ${non_exec[*]}" >&2
    fi
    if (( ${#shadowed_cmds[@]} > 0 )); then
      echo "  [FAIL] E4-04 Harness wrappers shadow Claude Code built-in/bundled commands: ${shadowed_cmds[*]} (use run-goal/verify-goal)" >&2
    fi
    failures=$((failures + 1))
  fi

  # E4-05: Optional project-owned lessons skill <= 80 lines when present
  local lessons_file=".agents/skills/project-lessons/SKILL.md"
  if [[ -f "$lessons_file" ]]; then
    local lesson_lines
    lesson_lines="$(wc -l < "$lessons_file" | tr -d '[:space:]')"
    if (( lesson_lines <= 80 )); then
      echo "  [PASS] E4-05 ${lessons_file} line budget (${lesson_lines}/80 lines)"
    else
      echo "  [FAIL] E4-05 ${lessons_file} exceeds 80-line cap (${lesson_lines} lines); prune stale lessons" >&2
      failures=$((failures + 1))
    fi
  else
    echo "  [PASS] E4-05 ${lessons_file} not yet created (0/80 lines)"
  fi

  # E4-06: Always-on workspace rules <= 10 numbered rules
  if [[ -f ".antigravity/rules.md" ]]; then
    local rule_count
    rule_count="$(grep -cE '^[0-9]+\.' .antigravity/rules.md || true)"
    if (( rule_count <= 10 )); then
      echo "  [PASS] E4-06 .antigravity/rules.md rule cap (${rule_count}/10 rules)"
    else
      echo "  [FAIL] E4-06 .antigravity/rules.md exceeds 10-rule cap (${rule_count} rules); prune or merge" >&2
      failures=$((failures + 1))
    fi
  fi

  # E4-07: Optional Tier-2 UI/UX design doc <= 100 lines when present
  local uiux_file="docs/design/UI_UX.md"
  if [[ -f "$uiux_file" ]]; then
    local uiux_lines
    uiux_lines="$(wc -l < "$uiux_file" | tr -d '[:space:]')"
    if (( uiux_lines <= 100 )); then
      echo "  [PASS] E4-07 ${uiux_file} line budget (${uiux_lines}/100 lines)"
    else
      echo "  [FAIL] E4-07 ${uiux_file} exceeds 100-line cap (${uiux_lines} lines); keep concise and link code tokens" >&2
      failures=$((failures + 1))
    fi
  else
    echo "  [PASS] E4-07 ${uiux_file} not present (headless / 0/100 lines)"
  fi

  # E4-08: Tier-2 system docs (home of all diagrams) exist, each <= 150 lines
  local sys_found=0
  local sys_over=()
  local sys_doc
  for sys_doc in docs/system/*.md; do
    [[ -f "$sys_doc" ]] || continue
    sys_found=$((sys_found + 1))
    local sys_lines
    sys_lines="$(wc -l < "$sys_doc" | tr -d '[:space:]')"
    if (( sys_lines > 150 )); then
      sys_over+=("${sys_doc}(${sys_lines}/150)")
    fi
  done
  local sys_missing=()
  for sys_doc in docs/system/FUNCTIONAL.md docs/system/TECHNICAL.md; do
    [[ -f "$sys_doc" ]] || sys_missing+=("$sys_doc")
  done
  if (( ${#sys_missing[@]} > 0 )); then
    echo "  [FAIL] E4-08 Missing ${sys_missing[*]}; restore from the harness template (docs/system/ is required: it holds all diagrams)" >&2
    failures=$((failures + 1))
  elif (( ${#sys_over[@]} == 0 )); then
    echo "  [PASS] E4-08 docs/system/*.md per-file line budget (${sys_found} file(s), all <= 150 lines)"
  else
    echo "  [FAIL] E4-08 docs/system/*.md exceeds 150-line per-file cap: ${sys_over[*]}; split modularly" >&2
    failures=$((failures + 1))
  fi

  # E4-09: Optional Tier-2 backlog (docs/BACKLOG.md) <= 60 lines when present
  local backlog_file="docs/BACKLOG.md"
  if [[ -f "$backlog_file" ]]; then
    local backlog_lines
    backlog_lines="$(wc -l < "$backlog_file" | tr -d '[:space:]')"
    if (( backlog_lines <= 60 )); then
      echo "  [PASS] E4-09 ${backlog_file} line budget (${backlog_lines}/60 lines)"
    else
      echo "  [FAIL] E4-09 ${backlog_file} exceeds 60-line cap (${backlog_lines} lines); prune completed or stale items" >&2
      failures=$((failures + 1))
    fi
  else
    echo "  [PASS] E4-09 ${backlog_file} not present (optional / 0/60 lines)"
  fi

  # E4-10: Every GitHub Actions workflow file parses as valid YAML
  # (an unquoted "key: value" inside a run: scalar silently breaks the whole workflow)
  local wf_parser=""
  if command -v ruby >/dev/null 2>&1; then
    wf_parser="ruby"
  elif command -v python3 >/dev/null 2>&1 && python3 -c 'import yaml' >/dev/null 2>&1; then
    wf_parser="python3"
  fi
  local wf_found=0
  local wf_bad=()
  local wf_file
  for wf_file in .github/workflows/*.yml .github/workflows/*.yaml; do
    [[ -f "$wf_file" ]] || continue
    wf_found=$((wf_found + 1))
    [[ -n "$wf_parser" ]] || continue
    if [[ "$wf_parser" == "ruby" ]]; then
      ruby -ryaml -e 'YAML.safe_load(File.read(ARGV[0]))' "$wf_file" >/dev/null 2>&1 || wf_bad+=("$wf_file")
    else
      python3 -c 'import sys, yaml; yaml.safe_load(open(sys.argv[1]))' "$wf_file" >/dev/null 2>&1 || wf_bad+=("$wf_file")
    fi
  done
  if (( wf_found == 0 )); then
    echo "  [PASS] E4-10 .github/workflows/*.yml not present (0 files)"
  elif [[ -z "$wf_parser" ]]; then
    echo "  [PASS] E4-10 Workflow YAML parse skipped (no ruby or python3+PyYAML available; ${wf_found} file(s))"
  elif (( ${#wf_bad[@]} == 0 )); then
    echo "  [PASS] E4-10 Workflow YAML parses cleanly (${wf_found} file(s) via ${wf_parser})"
  else
    echo "  [FAIL] E4-10 Invalid workflow YAML: ${wf_bad[*]}; quote run: scalars that contain ': '" >&2
    failures=$((failures + 1))
  fi

  # E4-11: Diagram rules. Diagrams are Mermaid only and live in Tier-2 docs/system/
  # (or a goal spec until T6 moves them there). Every ```mermaid fence must be closed
  # and open with a known diagram type; Tier-1 docs/*.md stay prose only (no Mermaid,
  # no embedded images); docs/system/*.md embed no images.
  local diag_errors=()
  local diag_count=0
  local diag_file diag_out
  for diag_file in docs/*.md docs/*/*.md goals/*/spec.md; do
    [[ -f "$diag_file" ]] || continue
    diag_out="$(awk -v f="$diag_file" '
      BEGIN { known = "^(flowchart|graph|sequenceDiagram|stateDiagram|stateDiagram-v2|classDiagram|erDiagram|journey|gantt|pie|mindmap|timeline|gitGraph|quadrantChart|requirementDiagram|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|sankey-beta|xychart-beta|block-beta|packet-beta|architecture-beta|kanban)([ \t].*)?$" }
      {
        line = $0; sub(/\r$/, "", line)
        if (!inblk) {
          if (line ~ /^[ \t]*```+[ \t]*mermaid[ \t]*$/) { inblk = 1; start = NR; seen = 0; fm = 0; count++; next }
          if (line ~ /^[ \t]*```/) { inother = !inother; next }
          if (!inother && line ~ /(!\[[^]]*\]\([^)]*\.(png|jpe?g|gif|svg|webp)[)? #]|<img[ \t>])/) imgs = imgs " " NR
          next
        }
        if (line ~ /^[ \t]*```+[ \t]*$/) {
          if (!seen) print f ":" start ": empty mermaid block"
          inblk = 0; next
        }
        if (seen) next
        t = line; sub(/^[ \t]+/, "", t); sub(/[ \t]+$/, "", t)
        if (t == "" || t ~ /^%%/) next
        if (t == "---") { fm = !fm; next }
        if (fm) next
        seen = 1
        if (t !~ known) print f ":" NR ": unknown mermaid diagram type \"" t "\""
      }
      END {
        if (inblk) print f ":" start ": unclosed mermaid block"
        if (imgs != "") print "IMG" imgs
        print "COUNT " count + 0
      }' "$diag_file")"
    local diag_line
    while IFS= read -r diag_line; do
      [[ -n "$diag_line" ]] || continue
      case "$diag_line" in
        "COUNT "*)
          local n="${diag_line#COUNT }"
          diag_count=$((diag_count + n))
          if (( n > 0 )) && [[ "$diag_file" == docs/*.md && "$diag_file" != docs/*/* ]]; then
            diag_errors+=("${diag_file}: Tier-1 docs stay prose only; move the diagram to docs/system/")
          fi
          ;;
        "IMG "*)
          if [[ ( "$diag_file" == docs/*.md && "$diag_file" != docs/*/* ) || "$diag_file" == docs/system/*.md ]]; then
            diag_errors+=("${diag_file}:${diag_line#IMG }: embedded image; diagrams are Mermaid only")
          fi
          ;;
        *) diag_errors+=("$diag_line") ;;
      esac
    done <<< "$diag_out"
  done
  if (( ${#diag_errors[@]} == 0 )); then
    echo "  [PASS] E4-11 Diagram rules (${diag_count} Mermaid block(s) well formed; Tier-1 prose only)"
  else
    echo "  [FAIL] E4-11 Diagram rule violations:" >&2
    local diag_err
    for diag_err in "${diag_errors[@]}"; do
      echo "         - ${diag_err}" >&2
    done
    failures=$((failures + 1))
  fi

  # E4-12: Context budgets for harness instructions (bytes). The always-loaded files load
  # into every session and subagent; the orchestrator core loads on every /goal entry and
  # resume; stage cards and entry workflows load once per stage. Keep them from regrowing.
  local ctx_over=()
  local always_bytes=0 ctx_file ctx_bytes
  for ctx_file in CLAUDE.md AGENTS.md .antigravity/rules.md; do
    [[ -f "$ctx_file" ]] || continue
    always_bytes=$((always_bytes + $(wc -c < "$ctx_file")))
  done
  (( always_bytes <= 6000 )) || ctx_over+=("always-loaded CLAUDE.md+AGENTS.md+rules.md (${always_bytes}/6000)")
  ctx_check() {
    [[ -f "$1" ]] || return 0
    ctx_bytes=$(wc -c < "$1")
    (( ctx_bytes <= $2 )) || ctx_over+=("$1 (${ctx_bytes}/$2)")
  }
  ctx_check ".agents/skills/orchestrator-control/SKILL.md" 5000
  for ctx_file in .agents/skills/orchestrator-control/stages/*.md; do
    ctx_check "$ctx_file" 2500
  done
  ctx_check ".agents/workflows/goal.md" 1500
  ctx_check ".agents/workflows/goal-lite.md" 1500
  if (( ${#ctx_over[@]} == 0 )); then
    echo "  [PASS] E4-12 Context budgets (always-loaded ${always_bytes}/6000 bytes; orchestrator core, stage cards and entry workflows within caps)"
  else
    echo "  [FAIL] E4-12 Context budget exceeded: ${ctx_over[*]}; move detail into a stage card or delete it" >&2
    failures=$((failures + 1))
  fi

  # E4-13: VISION.md is the single source of the "why" and is read on demand only. Its text
  # must never be imported or copied into files that load on every run.
  local vision_leaks=() vision_line run_file
  if [[ -f VISION.md ]]; then
    for run_file in CLAUDE.md AGENTS.md .antigravity/rules.md .agents/skills/orchestrator-control/SKILL.md .agents/skills/orchestrator-control/stages/*.md; do
      [[ -f "$run_file" ]] || continue
      grep -qE '^@VISION\.md|@VISION\.md' "$run_file" && vision_leaks+=("${run_file} imports VISION.md")
      while IFS= read -r vision_line; do
        vision_line="$(printf '%s' "$vision_line" | sed -E 's/^[[:space:]]*([-*]|[0-9]+\.)?[[:space:]]*//')"
        (( ${#vision_line} >= 40 )) || continue
        if grep -qF -- "$vision_line" "$run_file"; then
          vision_leaks+=("${run_file} copies VISION.md text")
          break
        fi
      done < VISION.md
    done
  fi
  if (( ${#vision_leaks[@]} == 0 )); then
    echo "  [PASS] E4-13 VISION.md stays out of every run's context (not imported or copied into always-loaded or orchestrator files)"
  else
    echo "  [FAIL] E4-13 ${vision_leaks[*]}; link to VISION.md instead of loading or copying it" >&2
    failures=$((failures + 1))
  fi

  # E4-14: Auto-compaction must not lose the goal. CLAUDE.md says what a compaction summary
  # keeps, .claude/settings.json re-prints goal-status.sh after every compaction, and the
  # orchestrator re-runs its state-first entry after one (covers Antigravity, which has no hook).
  local compact_gaps=()
  grep -q '^## Compact Instructions' CLAUDE.md 2>/dev/null || compact_gaps+=("CLAUDE.md has no '## Compact Instructions' section")
  if [[ -f .claude/settings.json ]] && command -v python3 >/dev/null 2>&1; then
    python3 - .claude/settings.json <<'PY' || compact_gaps+=(".claude/settings.json has no SessionStart 'compact' hook running scripts/goal-status.sh")
import json, sys
hooks = json.load(open(sys.argv[1])).get("hooks", {}).get("SessionStart", [])
ok = any(h.get("matcher") == "compact" and any("scripts/goal-status.sh" in c.get("command", "") for c in h.get("hooks", [])) for h in hooks)
sys.exit(0 if ok else 1)
PY
  else
    grep -q '"compact"' .claude/settings.json 2>/dev/null || compact_gaps+=(".claude/settings.json has no SessionStart 'compact' hook")
  fi
  grep -qi 'compaction' .agents/skills/orchestrator-control/SKILL.md 2>/dev/null || compact_gaps+=("orchestrator-control/SKILL.md does not re-run state-first entry after a compaction")
  if (( ${#compact_gaps[@]} == 0 )); then
    echo "  [PASS] E4-14 Auto-compaction keeps the goal (compact instructions, SessionStart compact hook, orchestrator re-entry)"
  else
    echo "  [FAIL] E4-14 ${compact_gaps[*]}" >&2
    failures=$((failures + 1))
  fi

  if (( failures > 0 )); then
    echo "E4 Summary: ${failures} check(s) failed." >&2
    return 1
  fi
  echo "E4 Summary: All 13 hygiene checks passed."
  return 0
}

case "$TRACK" in
  hygiene)
    run_e1
    echo ""
    run_e4
    echo ""
    echo "HYGIENE GATE PASSED (E1 + E4)."
    ;;
  e1|mechanical)
    run_e1
    ;;
  e4)
    run_e4
    ;;
  all)
    run_e1
    echo ""
    run_e4
    echo ""
    echo "=== Tracks E2 & E3 (Agent-in-the-Loop Scenarios) ==="
    echo "See evals/scenarios/harness_eval_cases.md to run E2 (decomposition/mode routing) and E3 (T5 verifier recall)."
    ;;
  *)
    echo "ERROR: Unknown track '$TRACK' (expected: hygiene, e1, e4, all)" >&2
    exit 1
    ;;
esac
