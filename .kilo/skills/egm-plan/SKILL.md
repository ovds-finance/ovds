---
name: egm-plan
description: Break a task into ordered, executable steps with dependencies, verification criteria, and rollback points. Use before implementation to create a clear plan of record.
---

# EGM Plan

## Purpose
Decompose a task into an ordered, executable plan: steps, dependencies, verification criteria, and rollback points. Produces a plan of record for implementation.

## Scope
- Step decomposition (ordered, atomic, testable)
- Dependencies between steps
- Verification criteria per step (what "done" means)
- Rollback points and revert strategy
- Estimated effort per step

## Workflow
1. **Define the objective** — clear statement of what success looks like.
2. **Decompose into steps** — each step atomic and verifiable.
3. **Map dependencies** — step ordering and blocking relationships.
4. **Define verification** — typecheck/lint/test targets per step.
5. **Identify rollback** — how to revert if a step fails or produces regressions.

## Output format
- Objective statement
- Ordered step list with dependencies
- Per-step verification criteria
- Rollback points
- Effort estimates

## Invocation
`/egm-plan <task description>`
