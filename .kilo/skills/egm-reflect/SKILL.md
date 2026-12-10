---
name: egm-reflect
description: Conduct a post-implementation self-assessment and retrospective. Verifies the delivered work against original goals, checks for regressions, and identifies follow-up work.
---

# EGM Reflect

## Purpose
Self-assess completed work against the original goals and constraints, check for regressions, and surface follow-up tasks. Runs after implementation is complete.

## Scope
- Goal coverage: did the implementation meet the stated objectives?
- Constraint compliance: AGENTS.md invariants, RBAC, tenancy, controller ownership
- Regression check: did typecheck, lint, and tests pass?
- Missing pieces: tests, docs, edge cases not yet handled
- Follow-up: recommended next tasks and their priority

## Workflow
1. **Review goals** — compare delivered work to original problem statement.
2. **Check constraints** — verify against AGENTS.md and project invariants.
3. **Verify tooling** — confirm `typecheck`, `lint`, `test` all pass.
4. **Identify gaps** — missing tests, docs, error handling, edge cases.
5. **Plan follow-ups** — prioritized list of remaining work.

## Output format
- Goal coverage summary (met / partial / missed)
- Constraint compliance checklist
- Verification results (typecheck/lint/test status)
- Gap list with severity
- Prioritized follow-up tasks

## Invocation
`/egm-reflect <implementation reference>`
