---
name: egm-revise
description: Apply review findings to a draft by producing targeted revisions. Takes egm-review output and generates the corrected code, test updates, and verification steps.
---

# EGM Revise

## Purpose
Transform egm-review findings into concrete revisions: corrected code, updated tests, and updated verification steps. Operates on the draft produced by egm-draft.

## Scope
- Map each review finding to a file:line fix
- Apply code corrections (syntax, logic, types, security)
- Update/add tests to cover previously-missed cases
- Refresh verification command list after changes
- Track resolved vs. deferred findings

## Workflow
1. **Ingest findings** — read egm-review output; note severity and location of each.
2. **Prioritize** — address Critical and High findings first; document deferred Medium/Low.
3. **Apply fixes** — generate corrected code blocks with `file_path` references.
4. **Update tests** — add/modify test cases matching the fixes.
5. **Re-verify** — list typecheck, lint, and test commands; note expected outcomes.

## Output format
- Findings resolved list (file:line → fix applied)
- Revised code blocks
- Test additions/modifications
- Verification command list
- Deferred findings with rationale

## Invocation
`/egm-revise <review findings reference>`
