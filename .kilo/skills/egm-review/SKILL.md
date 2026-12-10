---
name: egm-review
description: Perform a host-enforced, read-only code review of proposed changes. Reviews correctness, security, performance, and quality. File-writing, command execution, and delegation are unavailable to the reviewer session.
---

# EGM Review

## Purpose
Conduct a rigorous, read-only review of code changes for correctness, security, performance, and quality. The reviewer session is freshly spawned with no transcript inheritance and is restricted to read-only tools.

## Scope
- Correctness: logic errors, edge cases, type mismatches, invariant violations
- Security: secret handling, input validation, authz, injection surface
- Performance: N+1 queries, blocking I/O, bundle impact, hot paths
- Quality: naming, conventions, test coverage, documentation drift
- Compliance: AGENTS.md invariants, controller ownership, duplicate-route checks

## Constraints (host-enforced)
- **Read-only:** file reading and search tools only — no file writes, no command execution, no session reading, no user questions, no delegation.
- **Allowlist:** tool calls guarded against a reviewer allowlist enforced by the Harness tool system.
- **Fresh session:** no inheritance of the originating session transcript; reviewer reasons only from the diff and repo state it can read.
- **No modification:** the reviewer never edits files; findings are reported as comments/findings only.

## Workflow
1. **Read the diff** — identify all touched files and the nature of each change.
2. **Cross-check references** — read related files, types, tests, and AGENTS.md invariants.
3. **Categorize findings** — Critical / High / Medium / Low with file:line references.
4. **Report findings** — list each finding with severity, location, description, and suggested fix.
5. **Summarize** — overall pass/fail, blocking issues, and optional nitpicks.

## Output format
- Summary verdict (PASS / FAIL / PASS_WITH_NOTES)
- Findings: severity, file:line, description, suggested fix
- Non-blocking suggestions
- Re-test commands to run after fixes

## Invocation
`/egm-review <change description or file list>`
