---
name: egm-integrate
description: Finalize completed work by running validation, checking for integration issues, and preparing for commit or review. Runs after reflect as the final pre-merge gate.
---

# EGM Integrate

## Purpose
Run final validation and integration checks before work is considered complete: lint, typecheck, tests, duplicate-route checks, and readiness for commit/review.

## Scope
- Full lint across affected packages
- Typecheck across affected packages
- Relevant test suites (unit + CI ratchet regression tests)
- Integration invariant checks (controller ownership, duplicate routes)
- Commit-readiness summary

## Workflow
1. **Run lint** — `pnpm nx run-many -t lint` for affected packages.
2. **Run typecheck** — `pnpm nx run-many -t typecheck` for affected packages.
3. **Run tests** — unit tests + CI ratchet regression suite.
4. **Check invariants** — no duplicate controller registrations, no route collisions.
5. **Summarize** — pass/fail, blocking issues, commit readiness.

## Output format
- Validation results table (lint / typecheck / tests / invariants)
- Blocking issues (if any)
- Commit readiness statement
- Recommended next action

## Invocation
`/egm-integrate <scope description>`
