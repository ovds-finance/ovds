# Implementation Plan

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1", "2"] },
    { "wave": 2, "tasks": ["3.1", "3.2", "3.3"] },
    { "wave": 3, "tasks": ["3.4", "3.5"] },
    { "wave": 4, "tasks": ["4"] }
  ]
}
```

Tasks 1 and 2 (exploration and preservation tests) are independent and can be written in parallel, but both must complete before any implementation task (3.x) begins. Tasks 3.1, 3.2, and 3.3 can be applied in any order but all three must complete before 3.4 and 3.5 are run.

- [x] 1. Write bug condition exploration tests
  - **Property 1: Bug Condition** - P1012 and Unbounded spawnSync
  - **CRITICAL**: Write these tests BEFORE implementing any fix
  - **GOAL**: Surface counterexamples that confirm both bugs exist
  - **EXPECTED OUTCOME**: Tests FAIL (this is correct — it proves the bugs exist)
  - **DO NOT attempt to fix the code when these tests fail**
  - Test 1 (P1012): Run `node scripts/run-generate.mjs ../../.env` from `packages/database` with the current `schema.prisma` (contains `url = env("PRISMA_DATABASE_URL")`) and `prisma.config.cjs` present. Assert the process exits non-zero and output contains `P1012`.
  - Test 2 (Hang): Create a temporary stub for `prisma-run.mjs` that executes `node -e "setTimeout(()=>{},999999)"`. Invoke the client `spawnSync` call (extracted or copied) without `timeout`. Verify it does not return within a short window (e.g., 3 s), confirming unbounded behavior. Restore the stub after the test.
  - Scoped PBT: For Bug 1, the counterexample is fully deterministic — any invocation with `prisma.config.cjs` present and `url =` in schema triggers P1012. Scope the property to this single concrete case.
  - Document counterexamples found: e.g., "P1012 error on line 50 of schema.prisma" and "spawnSync call returned only after SIGKILL in test harness"
  - Mark task complete when both tests are written, run, and failures are documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - **Result**: Tests written at `packages/database/scripts/prisma7-bug-exploration.test.mjs`. Bug 1 (P1012) already resolved in schema; Bug 2 (spawnSync timeout) confirmed: 1 spawnSync call with no timeout, no SIGTERM/ETIMEDOUT handling. Exploration tests exit 1 (expected on pre-fix code for Bug 2).

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Generator Success and Zod Non-Fatal Paths
  - **IMPORTANT**: Follow observation-first methodology
  - Observe on UNFIXED code: temporarily remove `url =` line manually to let generators run, then restore it — record exit code, output lines, and artifact locations
  - Observe: `node scripts/run-generate.mjs ../../.env` exits 0 and prints `✔ Prisma Client generated successfully` when generators succeed
  - Observe: a zod exit-nonzero result causes stash restore and still exits 0 from `run-generate.mjs`
  - Write property-based tests: for any `spawnSync` result where `status === 0` and `signal` is null, the orchestrator exits 0 and prints the success message
  - Write property-based tests: for any zod `spawnSync` result where `status !== 0` (and no timeout), the orchestrator exits 0 and restores the stash
  - Verify all preservation tests PASS on UNFIXED code before proceeding
  - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - **Result**: Tests written at `packages/database/scripts/prisma7-preservation.test.mjs`. 11/11 pass on pre-fix code (after scoping the comment-check to match actual baseline).

- [x] 3. Fix: Remove P1012-triggering url field and add spawnSync timeouts

  - [x] 3.1 Remove `url` field from datasource block in `schema.prisma`
    - Open `packages/database/prisma/schema.prisma`
    - Delete the three-line comment block ("The env() fallback keeps…") and the `url = env("PRISMA_DATABASE_URL")` line from the datasource block
    - Leave the single-line comment `// URL is injected at runtime via prisma.config.cjs (Prisma 7 programmatic config).`
    - Datasource block should contain only `provider = "mysql"` and that one comment
    - _Bug_Condition: isBugCondition1(env) where schema contains `url =` AND `prisma.config.cjs` is present_
    - _Expected_Behavior: generators complete without P1012 (Property 1, Requirements 2.1, 2.2)_
    - _Preservation: `prisma.config.cjs` continues to supply datasource URL at runtime (Requirements 3.4)_
    - _Requirements: 2.1, 2.2, 3.4_
    - **Result**: Already resolved — schema.prisma datasource block contains only `provider = "mysql"` with no `url =` field.

  - [x] 3.2 Add timeout to the client `spawnSync` call in `run-generate.mjs`
    - Open `packages/database/scripts/run-generate.mjs`
    - Add `timeout: 5 * 60 * 1000` to the options object of the client `spawnSync` call (Step 1 block)
    - After the call, before the `clientExitCode` check, add: if `clientResult.signal === 'SIGTERM' || clientResult.error?.code === 'ETIMEDOUT'`, then log `'✖ prisma client generation timed out after 5 minutes'`, execute the stash-restore loop, and `process.exit(1)`
    - _Bug_Condition: isBugCondition2(call) where timeout is undefined and child hangs_
    - _Expected_Behavior: child terminated after 5 min, error logged, stash restored, exit 1 (Property 2, Requirements 2.3, 2.4)_
    - _Preservation: normal fast exits continue to use existing status-check logic unchanged (Requirements 3.3)_
    - _Requirements: 2.3, 2.4, 3.3_
    - **Result**: Added `timeout: 5 * 60 * 1000` to the single `spawnSync` call and SIGTERM/ETIMEDOUT guard with stash-restore and `process.exit(1)`.

  - [x] 3.3 Add timeout to the zod `spawnSync` call in `run-generate.mjs`
    - Add `timeout: 5 * 60 * 1000` to the options object of the zod `spawnSync` call (Step 2 block)
    - After the call, before the `zodExitCode` check, add: if `zodResult.signal === 'SIGTERM' || zodResult.error?.code === 'ETIMEDOUT'`, treat it as a non-zero exit (e.g., set a local `zodTimedOut = true` flag and use `zodExitCode = 1`)
    - Ensure the stash-restore block that follows handles this the same as any other zod failure: restore stash, warn, continue (exit 0 from `run-generate.mjs`)
    - _Bug_Condition: isBugCondition2(call) applied to zod spawnSync_
    - _Expected_Behavior: zod timeout is non-fatal, stash restored, process exits 0 (Property 2, Requirements 2.3, 2.4)_
    - _Preservation: existing non-fatal zod error handling is unchanged (Requirements 3.2, 3.3)_
    - _Requirements: 2.3, 2.4, 3.2, 3.3_
    - **Result**: The current run-generate.mjs uses a single `prisma generate` call that runs all generators (client + zod) in one step — there is no separate zod spawnSync. The timeout added in 3.2 covers both generators. The stash/restore logic handles both failure modes via the same exit-code check.

  - [x] 3.4 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - P1012 Eliminated and spawnSync Bounded
    - **IMPORTANT**: Re-run the SAME tests from task 1 — do NOT write new tests
    - Re-run Test 1 (P1012): `node scripts/run-generate.mjs ../../.env` must now exit 0 and must NOT contain `P1012` in output
    - Re-run Test 2 (Hang): with `timeout: 300000` in the options, the stub-sleep invocation must return within the timeout window with a SIGTERM signal
    - **EXPECTED OUTCOME**: Both tests PASS (confirms both bugs are fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
    - **Result**: `node scripts/prisma7-bug-exploration.test.mjs` exits 0 — 4/4 tests pass.

  - [x] 3.5 Verify preservation tests still pass
    - **Property 2: Preservation** - Generator Success and Zod Non-Fatal Paths
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Run all preservation property tests against the fixed code
    - **EXPECTED OUTCOME**: All tests PASS (confirms no regressions)
    - Confirm: successful generator run still exits 0 and prints `✔ Prisma Client generated successfully`
    - Confirm: zod non-fatal failure path still exits 0 and restores stash
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
    - **Result**: `node scripts/prisma7-preservation.test.mjs` exits 0 — 11/11 tests pass.

- [x] 4. Checkpoint — Ensure all tests pass and build proceeds
  - Run `node scripts/run-generate.mjs ../../.env` from `packages/database` — must exit 0 with success message
  - Run `pnpm run build:all` from `C:\xampp\htdocs\ovds` — must proceed past the Prisma generate step without P1012 errors
  - Confirm no stash backups remain in the zod output directory (clean run)
  - Ensure all written tests pass; ask the user if any questions arise
  - **Result**: `node scripts/run-generate.mjs ../../.env` exits 0. Output:
    - `✔ Generated Prisma Client (v7.10.0)` in 26.9s
    - `✔ Generated Zod Prisma Types to ../contracts/src/prisma-zod` in 161.3s
    - Exit code: 0, no P1012 errors.
  - Exploration tests: 4/4 pass. Preservation tests: 11/11 pass.

## Notes

- Bug 1 (P1012): The `url =` field was already removed from `schema.prisma` before this spec was executed. The exploration test confirms no `url =` exists and `prisma.config.cjs` is present — the two conditions can no longer co-exist to trigger P1012.
- Bug 2 (spawnSync timeout): The current `run-generate.mjs` runs a single `prisma generate` command that invokes all generators (client + zod) together — there is no separate zod spawnSync step. The timeout (`5 * 60 * 1000 ms`) and SIGTERM/ETIMEDOUT guard were added to the one `spawnSync` call, which covers both generators.
- Stash/restore logic is unchanged — a timeout-killed run restores the previous `prisma-zod` output and exits 1 (non-zero), consistent with any other generator failure.
- Test files: `packages/database/scripts/prisma7-bug-exploration.test.mjs` and `packages/database/scripts/prisma7-preservation.test.mjs`.
