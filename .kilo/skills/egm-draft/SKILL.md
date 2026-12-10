---
name: egm-draft
description: Produce a concrete implementation draft for an approved approach, including file-level change lists, pseudocode, and test sketches. Use after egm-brainstorm selection to build the first version of a feature or fix.
---

# EGM Draft

## Purpose
Turn a selected approach into a concrete, review-ready implementation draft: file inventory, change summaries, code skeletons, and test sketches.

## Scope
- File inventory (create / modify / delete)
- Per-file change summary
- Code skeletons / pseudocode for complex logic
- Test sketches (unit + integration targets)
- Verification steps (typecheck, lint, test commands)

## Workflow
1. **Inventory files** — list every file to touch with action (create/modify/delete).
2. **Summarize changes** — one-line description per file.
3. **Draft code** — skeletons for new logic; inline diffs for small edits.
4. **Sketch tests** — name test files and cases; map to existing test conventions.
5. **Verification** — list `typecheck`, `lint`, and `test` commands to run.

## Output format
- File inventory table
- Per-file change notes
- Code blocks with `file_path` references
- Test file + case list
- Verification command list

## Invocation
`/egm-draft <approach or task>`
