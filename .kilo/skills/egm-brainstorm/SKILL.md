---
name: egm-brainstorm
description: Generate and explore design ideas, solution options, and architectural approaches for a task. Use when starting a new feature, refactor, or investigation and you need structured option generation before committing to an approach.
---

# EGM Brainstorm

## Purpose
Produce a structured set of candidate approaches for a given problem, including trade-offs, risks, and a recommended direction — without writing implementation code.

## Scope
- Problem restatement and constraints identification
- Clarifying questions to resolve half-baked concepts
- Structured hypothesis generation (goal, assumptions, success criteria, risks)
- Candidate solution enumeration (2–4 options)
- Trade-off analysis per option (complexity, risk, performance, testability)
- Interactive review checkpoints
- Recommended direction with rationale
- Open questions and follow-up tasks

## Workflow
1. **Restate the problem** — goals, constraints, non-goals, and success criteria.
2. **Clarify (mandatory loop)** — ask 3–5 targeted questions to resolve ambiguities in the half-baked concept; do not proceed until answers are captured.
3. **Form hypothesis** — write a structured hypothesis: goal, assumptions, success criteria, risks, and falsification condition.
4. **Review checkpoint 1** — present hypothesis to user for confirmation or revision; iterate until approved.
5. **Enumerate options** — at minimum a minimal, a robust, and a radical approach.
6. **Analyze trade-offs** — for each option: effort, blast radius, test surface, downstream impact.
7. **Review checkpoint 2** — present options table; user selects or requests refinement.
8. **Recommend** — select one option with clear rationale; note when to revisit.
9. **Surface open questions** — items needing stakeholder or technical input before proceeding.

## Output format
- Problem statement (1–2 sentences)
- Clarifying questions + captured answers
- Hypothesis (goal, assumptions, success criteria, risks, falsification)
- Options table: name, effort, risk, pros, cons
- Recommendation + rationale
- Next steps / open questions

## Invocation
`/egm-brainstorm <problem description>`
