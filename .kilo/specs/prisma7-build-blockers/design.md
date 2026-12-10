# Prisma 7 Build Blockers Bugfix Design

## Overview

Two defects in `packages/database` together prevent the monorepo build from completing. The first is a schema-level incompatibility: Prisma 7 no longer allows a `url` field in the datasource block when a programmatic config file (`prisma.config.cjs`) is present — it emits error P1012 and aborts all generators immediately. The second is a reliability gap: the `spawnSync` calls that invoke both generators carry no timeout, so a hanging child process (e.g., waiting on engine download) freezes `build:all` indefinitely.

The fix strategy is minimal and targeted: remove one line from `schema.prisma` and add one option to two function calls in `run-generate.mjs`, plus timeout-signal handling consistent with the existing error-handling pattern.

## Glossary

- **Bug_Condition_1 (C1)**: The datasource block in `schema.prisma` contains a `url` field while `prisma.config.cjs` is also present in the same package — the combination that triggers P1012.
- **Bug_Condition_2 (C2)**: A `spawnSync` call in `run-generate.mjs` is made without a `timeout` option while the child process does not terminate on its own.
- **Property (P)**: The desired post-fix behavior — generators complete successfully and hangs are detected and handled within a bounded time.
- **Preservation**: The existing stash/restore safety net, non-fatal zod handling, and generator output locations must remain unchanged.
- **`schema.prisma`**: The Prisma schema file at `packages/database/prisma/schema.prisma`. Contains the datasource block (around line 44).
- **`prisma.config.cjs`**: The Prisma 7 programmatic configuration file at `packages/database/prisma.config.cjs`. Supplies `datasource.url` at runtime.
- **`run-generate.mjs`**: The orchestration script at `packages/database/scripts/run-generate.mjs`. Invokes `prisma-run.mjs` twice — once for the client generator, once for zod.
- **`spawnSync`**: Node.js synchronous child-process spawn. Blocks the calling process until the child exits or is killed.
- **SIGTERM**: The signal sent by `spawnSync` when its `timeout` option elapses and the child is killed.
- **ETIMEDOUT**: The error code set on `spawnSync`'s `.error` property when the timeout fires on some platforms.

## Bug Details

### Bug Condition 1 — P1012 Datasource URL Field

The P1012 error fires whenever Prisma 7 parses `schema.prisma`, finds a `url` field in the datasource block, and detects that a programmatic config file is controlling the datasource. The two conditions must both be true simultaneously.

**Formal Specification:**
```
FUNCTION isBugCondition1(env)
  INPUT: env of type BuildEnvironment
  OUTPUT: boolean

  RETURN schemaContains(env, 'datasource db', 'url =')
         AND fileExists(env, 'packages/database/prisma.config.cjs')
END FUNCTION
```

**Examples:**
- `schema.prisma` has `url = env("PRISMA_DATABASE_URL")` + `prisma.config.cjs` present → P1012, both generators fail (bug)
- `schema.prisma` has `url = env("PRISMA_DATABASE_URL")` + no `prisma.config.cjs` → generators succeed (no bug — not our scenario)
- `schema.prisma` has no `url` field + `prisma.config.cjs` present → generators succeed (expected post-fix state)

### Bug Condition 2 — Unbounded spawnSync

The hang condition fires when a `spawnSync` child process does not exit on its own and no `timeout` is specified.

**Formal Specification:**
```
FUNCTION isBugCondition2(call)
  INPUT: call of type SpawnSyncInvocation
  OUTPUT: boolean

  RETURN call.options.timeout = undefined
         AND childProcess(call).doesNotExitWithin(infinity)
END FUNCTION
```

**Examples:**
- `spawnSync(..., { stdio: 'inherit', cwd: dbPkg })` with a generator that hangs on engine download → build freezes indefinitely (bug)
- `spawnSync(..., { stdio: 'inherit', cwd: dbPkg, timeout: 300000 })` with the same hang → terminates after 5 min, logs error, exits non-zero (post-fix)
- `spawnSync(..., { timeout: 300000 })` with a generator that finishes in 10 s → completes normally, timeout never fires (preservation)

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Successful `prisma generate --generator client` must continue to produce Prisma Client artifacts in the existing output directory.
- Zod generation failure (for any reason other than P1012) must continue to be treated as non-fatal: previous zod stash is restored, process exits 0.
- The stash/restore logic for zod output backups must continue to operate as currently implemented.
- `prisma.config.cjs` must continue to be the sole runtime source of the datasource URL — no URL fallback is needed in `schema.prisma`.

**Scope:**
All build invocations where generators complete within 5 minutes and the datasource block does not contain a `url` field should be completely unaffected. This includes:
- Normal fast builds where both generators succeed
- Builds where zod generation fails for non-P1012 reasons
- Direct `node scripts/run-generate.mjs` invocations

## Hypothesized Root Cause

**Bug 1 — Root Cause:**

1. **Prisma 7 breaking change**: Prisma 7 removed support for the `url` datasource field in schema files when a programmatic config supplies the datasource. The `url = env(...)` line was a Prisma 5/6 compatibility shim that is now actively rejected, not just ignored.

2. **Comment intent vs. runtime reality**: The comment above the `url` line ("The env() fallback keeps direct prisma generate/push CLI invocations working when the config file is not passed explicitly") describes Prisma 6 behavior. In Prisma 7, the presence of `prisma.config.cjs` always makes the schema-level `url` field invalid regardless of how the CLI is invoked.

**Bug 2 — Root Cause:**

1. **No timeout option set**: Both `spawnSync` calls in `run-generate.mjs` were written without a `timeout` option. Node.js `spawnSync` blocks forever by default.

2. **No signal/error check after spawn**: The code checks `clientResult.status` and `zodResult.status` but does not check `clientResult.signal` or `clientResult.error`, so a timeout-killed process would incorrectly report `status: null` and potentially be mishandled.

3. **Engine download risk**: Prisma 7 downloads engine binaries on first use. In CI or clean environments this can take several minutes. Without a timeout the build gives no feedback and never recovers.

## Correctness Properties

Property 1: Bug Condition — P1012 Eliminated and Generators Succeed

_For any_ build environment where `isBugCondition1` holds (schema has `url` field AND `prisma.config.cjs` is present), after removing the `url` field the fixed `schema.prisma` SHALL allow both `prisma generate --generator client` and `prisma generate --generator zod` to run without a P1012 error.

**Validates: Requirements 2.1, 2.2**

Property 2: Bug Condition — Hanging Generator Is Bounded

_For any_ `spawnSync` invocation where `isBugCondition2` holds (no timeout set and child does not exit), the fixed `run-generate.mjs` SHALL terminate the child after 5 minutes, log a descriptive error, execute the stash-restore cleanup, and exit non-zero.

**Validates: Requirements 2.3, 2.4**

Property 3: Preservation — Non-Buggy Build Invocations Unchanged

_For any_ build environment where neither bug condition holds (no `url` field in schema, generators complete within 5 minutes), the fixed code SHALL produce the same behavior as the original code: Prisma Client artifacts generated, zod handled non-fatally on failure, exit code 0.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

## Fix Implementation

### Changes Required

**File 1:** `packages/database/prisma/schema.prisma`

**Change:** Remove `url` field and associated comment from datasource block.

```prisma
// Before
datasource db {
  provider = "mysql"
  // URL is injected at runtime via prisma.config.cjs (Prisma 7 programmatic config).
  // The env() fallback keeps direct `prisma generate/push` CLI invocations working
  // when the config file is not passed explicitly.
  url      = env("PRISMA_DATABASE_URL")
}

// After
datasource db {
  provider = "mysql"
  // URL is injected at runtime via prisma.config.cjs (Prisma 7 programmatic config).
}
```

**File 2:** `packages/database/scripts/run-generate.mjs`

**Change 1:** Add `timeout: 5 * 60 * 1000` to the client `spawnSync` options and check the timeout signal after the call.

**Change 2:** Add `timeout: 5 * 60 * 1000` to the zod `spawnSync` options and check the timeout signal after the call, treating it as a non-fatal failure consistent with the existing zod error strategy.

**Specific Changes:**

1. **Client spawnSync options**: Add `timeout: 5 * 60 * 1000` to the third argument object.
2. **Client timeout detection**: After the client `spawnSync`, add a guard: if `clientResult.signal === 'SIGTERM' || clientResult.error?.code === 'ETIMEDOUT'`, log `'✖ prisma client generation timed out after 5 minutes'`, restore stash, and `process.exit(1)`.
3. **Zod spawnSync options**: Add `timeout: 5 * 60 * 1000` to the third argument object.
4. **Zod timeout detection**: After the zod `spawnSync`, treat a timeout signal the same as a non-zero exit code — restore stash and warn, consistent with the existing zod non-fatal pattern.

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate each bug on unfixed code, then verify the fix works correctly and preserves existing behavior.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate both bugs BEFORE implementing the fix. Confirm or refute the root cause analysis.

**Test Plan**: Run `node scripts/run-generate.mjs ../../.env` from `packages/database` on the unfixed code and observe the P1012 error. Separately, simulate a hanging child by replacing `prisma-run.mjs` with a stub that sleeps indefinitely and confirming the build never exits.

**Test Cases:**

1. **P1012 Trigger Test**: Run `node scripts/run-generate.mjs ../../.env` with `url = env(...)` in schema and `prisma.config.cjs` present (will fail on unfixed code with P1012)
2. **No-Timeout Hang Simulation**: Invoke `spawnSync` without `timeout` against a process that `sleep`s indefinitely (will hang on unfixed code)
3. **Full Build Regression**: Run `pnpm run build:all` from workspace root with unfixed code (will block or fail at the Prisma generate step)

**Expected Counterexamples:**
- P1012 error message appears and generators exit non-zero
- Hang simulation never returns, confirming unbounded wait
- `build:all` exits non-zero or times out at Prisma generate step

### Fix Checking

**Goal**: Verify that for all inputs where bug conditions hold, the fixed code produces the expected behavior.

**Pseudocode:**
```
FOR ALL env WHERE isBugCondition1(env) DO
  result := runGenerate_fixed(env)
  ASSERT result.exitCode = 0
  ASSERT NOT contains(result.output, 'P1012')
END FOR

FOR ALL call WHERE isBugCondition2(call) DO
  result := spawnSync_fixed(call)
  ASSERT result terminates within 5 minutes + delta
  ASSERT logged('timed out after 5 minutes')
  ASSERT result.exitCode != 0
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where neither bug condition holds, the fixed code behaves identically to the original.

**Pseudocode:**
```
FOR ALL env WHERE NOT isBugCondition1(env) AND NOT isBugCondition2(env) DO
  ASSERT runGenerate_original(env) = runGenerate_fixed(env)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many test cases automatically across the input domain
- It catches edge cases that manual unit tests might miss
- It provides strong guarantees that behavior is unchanged for all non-buggy inputs

**Test Plan**: Observe behavior on UNFIXED code for a successful generator run (no P1012, generator exits 0 within time limit), then write property-based tests capturing that behavior.

**Test Cases:**

1. **Successful Generate Preservation**: Verify that when both generators succeed within 5 minutes on unfixed code, the fixed code produces identical exit codes and output
2. **Zod Non-Fatal Preservation**: Verify that a zod generator failure (non-P1012) still results in stash restore and exit 0 on both unfixed and fixed code
3. **Artifact Location Preservation**: Verify that Prisma Client output directory and zod output directory are unchanged after the fix

### Unit Tests

- Test that `schema.prisma` datasource block no longer contains a `url` field after the fix
- Test that both `spawnSync` calls include a `timeout` option equal to `5 * 60 * 1000`
- Test timeout signal detection logic: `signal === 'SIGTERM'` and `error?.code === 'ETIMEDOUT'` both trigger the timeout error path

### Property-Based Tests

- Generate random combinations of `clientResult.signal` and `clientResult.status` values and verify the fixed handler routes them correctly (timeout → error, exit 0 → success, exit non-zero → failure)
- Generate random `zodResult` objects and verify non-fatal handling is preserved across all non-zero exit and timeout cases

### Integration Tests

- Full `node scripts/run-generate.mjs ../../.env` run against a real database environment: verify exit code 0 and `✔ Prisma Client generated successfully` in output
- Full `pnpm run build:all` from workspace root: verify the build proceeds past the Prisma generate step without P1012 errors
