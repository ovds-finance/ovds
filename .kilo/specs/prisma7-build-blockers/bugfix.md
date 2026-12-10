# Bugfix Requirements Document

## Introduction

Two bugs in the `packages/database` package together prevent the OVDS monorepo from completing its build pipeline. Bug 1 is a hard blocker: Prisma 7 rejects the `url = env(...)` field in `schema.prisma` with error P1012, causing both `prisma generate` generators (client and zod) to fail immediately. Bug 2 is a reliability hazard: both `spawnSync` calls in `scripts/run-generate.mjs` have no timeout, so if either generator process hangs (e.g., during engine download), `pnpm run build:all` blocks indefinitely with no output or error.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN `prisma generate` is invoked and `prisma.config.cjs` is present in `packages/database`, THEN the system fails with error code P1012: "The datasource property `url` is no longer supported in schema files."

1.2 WHEN the `url = env("PRISMA_DATABASE_URL")` line is present in the datasource block of `schema.prisma` alongside a Prisma 7 config file, THEN the system rejects both the `--generator client` and `--generator zod` runs, exiting with a non-zero code and blocking `pnpm run build:all` entirely.

1.3 WHEN either `spawnSync` call in `scripts/run-generate.mjs` (for client or zod generation) invokes a child process that hangs, THEN the system waits indefinitely with no timeout, no error output, and no exit — freezing the entire build pipeline.

1.4 WHEN the `spawnSync` child process times out under the current implementation, THEN the system does not detect or report the timeout, and the stash/restore cleanup logic is never reached.

### Expected Behavior (Correct)

2.1 WHEN `prisma generate` is invoked with `prisma.config.cjs` present, THEN the system SHALL succeed because the `url` field has been removed from the datasource block in `schema.prisma` and the connection URL is sourced solely from `prisma.config.cjs`.

2.2 WHEN the datasource block contains only `provider = "mysql"` and the runtime URL is supplied by `prisma.config.cjs`, THEN the system SHALL complete both `--generator client` and `--generator zod` runs without a P1012 error, allowing `pnpm run build:all` to proceed.

2.3 WHEN either `spawnSync` call in `scripts/run-generate.mjs` is given a `timeout` of 5 minutes and the child process exceeds that limit, THEN the system SHALL terminate the child, log a clear error message (e.g., "✖ prisma client generation timed out after 5 minutes"), execute the stash-restore cleanup, and exit with a non-zero code.

2.4 WHEN the `spawnSync` result has `signal === 'SIGTERM'` or `error?.code === 'ETIMEDOUT'` after a timeout, THEN the system SHALL treat it as a fatal failure for the client generator and a non-fatal warning for the zod generator, consistent with the existing error-handling strategy.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN `prisma generate` completes successfully, THEN the system SHALL CONTINUE TO produce the Prisma Client TypeScript artifacts in their expected output directory.

3.2 WHEN `prisma generate --generator zod` fails for any reason other than the P1012 error, THEN the system SHALL CONTINUE TO treat it as a non-fatal warning, restore the previous zod stash, and exit with code 0 so that `pnpm run build:all` is not blocked by zod failures alone.

3.3 WHEN either generator process finishes within 5 minutes, THEN the system SHALL CONTINUE TO process its exit code exactly as before — succeeding on exit 0, failing on non-zero — with no change in behavior relative to the pre-timeout logic.

3.4 WHEN `prisma.config.cjs` supplies the datasource URL at runtime and the datasource block contains only `provider = "mysql"`, THEN the system SHALL CONTINUE TO connect to the MySQL database using the URL from the environment variable `PRISMA_DATABASE_URL` as configured in `prisma.config.cjs`.
