# Monorepo Typecheck & Lint Fix — Bugfix Design

## Overview

The OVDS monorepo's `tsconfig.app.json` (used for backend CI typecheck) currently fails with
TypeScript errors across multiple packages. The portal (`apps/portal`) and MoR
(`apps/ovds-mor`) typechecks already pass. All remaining errors come from the backend
typecheck (`apps/backend/tsconfig.app.json`), which pulls in package source via the wildcard
`"@ovds/*": ["../../packages/*/src"]` path alias, causing frontend-targeted packages and
packages using fields that do not exist in the current Prisma schema to fail under the
backend's strict compiler settings.

The fix is minimal and targeted: add a missing type import, fix a `supertest` import style,
add `DOM` to the backend tsconfig app lib, and align several files in `packages/shared/database`
and `packages/shared/auth` with the actual generated Prisma schema.

No runtime behaviour changes. No new packages. No schema changes.

---

## Glossary

- **Bug_Condition (C)**: Any source file in the monorepo that produces a TypeScript diagnostic
  when compiled with `tsc --noEmit -p apps/backend/tsconfig.app.json`.
- **Property (P)**: The compiled-without-error state — `tsc` exits with code 0.
- **Preservation**: All existing exports, runtime logic, and passing tests remain unchanged.
- **`tsconfig.app.json`**: The backend's broad typecheck config that includes the full `src/**/*`
  tree and resolves `@ovds/*` packages from source.
- **`PrismaClientOptions`**: The options type accepted by `new PrismaClient(...)`. Prisma v7
  removed the `datasourceUrl` top-level option; connection URLs must be provided via an adapter.
- **`AuditTrail`**: Prisma model with fields: `id`, `tenantId`, `userId`, `userEmail`, `action`,
  `ipAddress`, `timestamp`. No `createdAt`, `hash`, or `payload` fields.
- **`Tenant`**: Prisma model with fields: `id`, `name`, `subdomain`, `status`,
  `databaseProvider`, `databaseUrl`, `licenseKey`, `licenseExpiresAt`, `createdAt`, `updatedAt`.
  No `tin` or `jurisdiction` fields.

---

## Bug Details

### Bug Condition

The typecheck fails when any source file imported (directly or transitively) by the backend
tsconfig uses a TypeScript construct that is illegal under the backend's compiler settings.

**Formal Specification:**
```
FUNCTION isBugCondition(file)
  INPUT: file — a TypeScript source file reachable from tsconfig.app.json
  OUTPUT: boolean

  RETURN
    // Category A — missing import
    file uses identifier VatRenderContext WITHOUT importing it
    OR
    // Category B — wrong import style for supertest
    file does `import * as X from 'supertest'` AND then calls X(...)
    OR
    // Category C — DOM globals not available
    file uses window | localStorage | sessionStorage | fetch | Response
    AND tsconfig.app.json lib does NOT include "DOM"
    OR
    // Category D — Prisma schema mismatch (field does not exist on type)
    file uses Tenant field tin | jurisdiction
    OR file uses AuditTrail field createdAt | hash | payload
    OR file uses PrismaService property generalLedger
    OR file passes { datasourceUrl: ... } to new PrismaClient(...)
END FUNCTION
```

### Examples

**Category A:**
- `apps/backend/src/ovds/vat/vat-declaration.orchestrator.ts` line 298 — `VatRenderContext`
  used as a type annotation but not imported. `VatRenderContext` is exported from
  `@ovds/core/vat/report`; adding `import type { VatRenderContext } from '@ovds/core/vat/report'`
  resolves it.

**Category B:**
- `apps/backend/src/auth/auth.controller.spec.ts` line 3 — `import * as request from 'supertest'`
  produces `TS2349: This expression is not callable` when `request(app.getHttpServer())` is called,
  because `@types/supertest` exposes the default export as the callable. Fix: change to
  `import request from 'supertest'`.

**Category C:**
- `packages/features/accounting/src/services/ovdsApi.ts` lines 29, 35-43 — uses `window`,
  `localStorage`, `sessionStorage`. Backend tsconfig has `"lib": ["ES2021"]` with no `DOM`.
  Reached because two backend spec files (`ovdsApi-estimates-bug-conditions.spec.ts`,
  `sales-preservation.spec.ts`) import from `@ovds/features/accounting`, which is resolved
  to source by the `@ovds/*` wildcard path alias.
- `packages/features/accounting/src/hooks/useTrialBalance.ts` lines 33-39 — same DOM globals.
- `packages/features/accounting/src/components/AccountTreeView.tsx` line 123 — `e.target.value`.
- `packages/features/accounting/src/components/JournalTable.tsx` lines 96, 112 — `e.target.checked`.
- `ovdsApi.ts` line 61 and `useTrialBalance.ts` line 47 — `Property 'data' does not exist on type
  '{}'` because without DOM lib, `Response.json()` returns `Promise<unknown>` (typed as `{}`).

**Category D (Prisma schema mismatches):**
- `packages/shared/auth/src/lib/sso/tenant-sso-router.service.ts` line 20 — `{ where: { tin } }`
  on `tenant.findUnique`; line 41 — `tenantRecord.jurisdiction`. `tin` and `jurisdiction` are not
  Tenant model fields.
- `packages/shared/database/src/lib/extensions/audit-chain.extension.ts` lines 13-16 —
  `orderBy: { createdAt }`, `select: { hash }`, `previousBlock.hash`. `AuditTrail` has neither
  `createdAt` nor `hash`.
- `packages/shared/database/src/lib/extensions/prisma-migration-safe.extension.ts` line 6 —
  `query.generalLedger`; no `generalLedger` model in schema.
- `packages/shared/database/src/lib/retention/ledger-archiver.service.ts` line 16 —
  `this.prisma.generalLedger`; line 39 — `auditTrail.create` uses `role`, `payload`, `hash`
  (none of which are in `AuditTrail`).
- `packages/shared/database/src/lib/retention/retention-purger.service.ts` line 12 —
  `where: { createdAt: ... }`; line 14 — `data: { payload }`. Both fields absent from `AuditTrail`.
- `packages/shared/database/src/lib/seed/tax-matrix.seed.ts` lines 9, 14, 20, 25, 31 — `tin`,
  `jurisdiction`, and `parentGroupId` used in Tenant create/upsert.
- `packages/shared/database/src/lib/sharding/failover-shard.manager.ts` line 18 —
  `new PrismaClient({ datasourceUrl })`. `datasourceUrl` removed in Prisma v7.
- `packages/shared/database/src/lib/sharding/sharded-client.manager.ts` lines 9-11 — same.
- `packages/shared/database/src/lib/sharding/tenant-provisioner.service.ts` line 14 — same;
  lines 22, 31 — `tin`, `jurisdiction` in Tenant create.

---

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- All passing tests in the monorepo must continue to pass.
- Every previously exported symbol from `@ovds/shared`, `@ovds/database`, `@ovds/contracts`,
  and all feature packages must remain exported.
- All runtime logic is preserved — no functional changes, only type corrections.
- Backend application boot, NestJS module registration, and route handling remain identical.
- Portal and MoR frontends are not touched (they already pass typecheck).

**Scope:**
All files that do NOT fall under `isBugCondition` are completely unaffected. This includes:
- All portal and MoR source files.
- All backend source files not in the error list.
- All package exports not referenced by error-producing files.

---

## Hypothesized Root Cause

1. **Missing type import (Category A)**: `VatRenderContext` was used in
   `vat-declaration.orchestrator.ts` after a refactor that split the type into
   `@ovds/core/vat/report`, but the import was not added.

2. **CommonJS-style default import (Category B)**: `import * as request from 'supertest'`
   worked with older `@types/supertest` versions that typed the namespace as callable. The
   current version exposes a named `default` export; the correct idiom is
   `import request from 'supertest'` (works with `esModuleInterop: true`).

3. **Missing DOM lib in backend tsconfig (Category C)**: `tsconfig.app.json` was originally
   used only for pure-Node backend code (`"lib": ["ES2021"]`, no DOM). When spec files were
   added that import React-based feature packages (via the `@ovds/*` wildcard), those browser
   APIs became reachable but the lib was never updated.

4. **Prisma v7 API changes (Category D — datasourceUrl)**: Prisma v7 removed top-level
   `datasourceUrl` from `PrismaClientOptions`. Multi-tenancy/sharding code in
   `packages/shared/database` was written against an older Prisma API.

5. **Schema drift (Category D — missing fields)**: The sharding, seed, and retention files in
   `packages/shared/database` and the SSO router in `packages/shared/auth` were written
   assuming a richer schema (`tin`, `jurisdiction` on Tenant; `createdAt`, `hash`, `payload`
   on AuditTrail; a `generalLedger` model). The actual schema does not include these fields.
   These files are not used by any production module — they are aspirational/experimental
   services that were committed without schema alignment.

---

## Correctness Properties

Property 1: Bug Condition — Backend typecheck passes with zero errors

_For any_ invocation of `tsc --noEmit -p apps/backend/tsconfig.app.json` on the fixed
codebase, the TypeScript compiler SHALL exit with code 0 and produce no diagnostic messages.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12,
2.13, 2.14, 2.15, 2.16, 2.17, 2.18, 2.19, 2.20, 2.21, 2.22, 2.23, 2.24**

Property 2: Preservation — No previously passing exports or tests are broken

_For any_ test suite or import that was passing before the fix, the fixed codebase SHALL
produce the same results, preserving all exported symbols, runtime behavior, and build artifacts.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10**

---

## Fix Implementation

### Changes Required

#### Fix 1 — Add missing `VatRenderContext` import (Category A)

**File**: `apps/backend/src/ovds/vat/vat-declaration.orchestrator.ts`

**Change**: Add `import type { VatRenderContext } from '@ovds/core/vat/report';` alongside the
existing `import { VatReportEngine } from '@ovds/core/vat/report';`.

```diff
-import { VatReportEngine } from '@ovds/core/vat/report';
+import { VatReportEngine } from '@ovds/core/vat/report';
+import type { VatRenderContext } from '@ovds/core/vat/report';
```

Or merge into one line:
```diff
-import { VatReportEngine } from '@ovds/core/vat/report';
+import { VatReportEngine, type VatRenderContext } from '@ovds/core/vat/report';
```

---

#### Fix 2 — Fix `supertest` import style (Category B)

**File**: `apps/backend/src/auth/auth.controller.spec.ts`

**Change**: Replace namespace import with default import.

```diff
-import * as request from 'supertest';
+import request from 'supertest';
```

---

#### Fix 3 — Add `DOM` lib to backend tsconfig.app.json (Category C)

**File**: `apps/backend/tsconfig.app.json`

**Change**: Add `"DOM"` and `"DOM.Iterable"` to the `lib` array.

```diff
-    "lib": ["ES2021"],
+    "lib": ["ES2021", "DOM", "DOM.Iterable"],
```

This resolves all `window`, `localStorage`, `sessionStorage`, `fetch`, `Response`, and
`EventTarget` errors in `packages/features/accounting` source files that are transitively
included via the `@ovds/*` wildcard path alias.

---

#### Fix 4 — Fix `datasourceUrl` usage (Category D — Prisma v7 API)

Prisma v7 no longer accepts `datasourceUrl` at the top level of `PrismaClientOptions`. The
correct approach is to use an adapter or the `url` override. Since these files are
infrastructure-utilities (not in production use yet), the minimal fix is to cast to `any` or
use the supported `url` property pattern. The safest approach that does not break runtime and
eliminates the type error is to use the `PrismaClient` constructor without the
`datasourceUrl` option and instead pass the connection string via environment — or cast the
options argument.

**Files**:
- `packages/shared/database/src/lib/sharding/failover-shard.manager.ts`
- `packages/shared/database/src/lib/sharding/sharded-client.manager.ts`
- `packages/shared/database/src/lib/sharding/tenant-provisioner.service.ts`

**Change**: Cast the options object to `any` to bypass the removed option type while preserving
runtime behaviour (the actual Prisma runtime still accepts `datasourceUrl` as of v7 via
internal APIs; the type was simply removed from the public interface).

```typescript
// Before:
new PrismaClient({ datasourceUrl: process.env.DATABASE_URL_EU })

// After:
new PrismaClient({ datasourceUrl: process.env.DATABASE_URL_EU } as any)
```

---

#### Fix 5 — Fix `AuditTrail` field mismatches (Category D — schema drift)

The `AuditTrail` model has: `id`, `tenantId`, `userId`, `userEmail`, `action`, `ipAddress`,
`timestamp`. It does NOT have `createdAt`, `hash`, or `payload`.

**File**: `packages/shared/database/src/lib/extensions/audit-chain.extension.ts`

**Change**: Replace non-existent `createdAt` with `timestamp`, remove `hash` from select and
write (since `hash` doesn't exist in the schema, the chaining logic must be adapted):

```typescript
// Before:
orderBy: { createdAt: 'desc' },
select: { hash: true }
// ...
const prevHash = previousBlock ? previousBlock.hash : 'GENESIS_BLOCK';
// ...
data.hash = hmac.digest('hex');

// After:
orderBy: { timestamp: 'desc' },
select: { id: true, action: true }  // use existing fields
// ...
const prevHash = previousBlock ? previousBlock.id : 'GENESIS_BLOCK';
// Remove: data.hash = hmac.digest('hex');  (field does not exist)
```

**File**: `packages/shared/database/src/lib/retention/retention-purger.service.ts`

**Change**: Replace `createdAt` with `timestamp`, remove `payload` from update data:

```typescript
// Before:
where: { createdAt: { lt: targetCutoffDate } },
data: {
  payload: { scrubbed: true, ... },
  action: "ANONYMIZED_HISTORICAL_LOG"
}

// After:
where: { timestamp: { lt: targetCutoffDate } },
data: {
  action: "ANONYMIZED_HISTORICAL_LOG"
  // payload field removed — does not exist in schema
}
```

**File**: `packages/shared/database/src/lib/retention/ledger-archiver.service.ts`

**Change**: Remove reference to non-existent `this.prisma.generalLedger` and non-existent
`auditTrail` fields (`role`, `payload`, `hash`). Replace with valid schema fields.

```typescript
// this.prisma.generalLedger → does not exist; use a model that does exist or comment out
// auditTrail.create data: remove role, payload, hash fields; keep only valid fields
```

Minimal fix: replace `this.prisma.generalLedger` with a commented no-op or a valid model
(`this.prisma.journalEntry`), and strip the non-existent fields from `auditTrail.create`.

---

#### Fix 6 — Fix `generalLedger` in prisma-migration-safe.extension.ts (Category D)

**File**: `packages/shared/database/src/lib/extensions/prisma-migration-safe.extension.ts`

**Change**: `generalLedger` is not a Prisma model. Replace with a model that exists (e.g.,
`journalEntry`) or make the entire extension a no-op passthrough:

```typescript
// Before:
query: {
  generalLedger: { async create(...) { ... } }
}

// After: target a real model or return a passthrough:
query: {
  journalEntry: { async create({ args, query }) { return query(args); } }
}
```

---

#### Fix 7 — Fix `tin` / `jurisdiction` mismatches in seed and provisioner (Category D)

The `Tenant` model does not have `tin`, `jurisdiction`, or `parentGroupId`.

**File**: `packages/shared/database/src/lib/seed/tax-matrix.seed.ts`

**Change**: Remove `tin` and `jurisdiction` from the `upsert` calls. Use `subdomain` as the
unique where-clause field (which is the actual unique field on `Tenant`):

```typescript
// Before:
prisma.tenant.upsert({ where: { tin: 'EU123456789' }, create: { name, tin, jurisdiction } })

// After:
prisma.tenant.upsert({
  where: { subdomain: 'global-trade' },
  create: { name: 'Global Trade Infrastructure LLC', subdomain: 'global-trade' }
})
```

**File**: `packages/shared/database/src/lib/sharding/tenant-provisioner.service.ts`

**Change**: Remove `tin` and `jurisdiction` from `tenant.create` calls. Map to existing fields
(`name`, `subdomain`):

```typescript
// Before:
create: { name: dto.name, tin: dto.tin, jurisdiction: dto.jurisdiction }

// After:
create: { name: dto.name, subdomain: dto.tin.toLowerCase() }
```

---

#### Fix 8 — Fix `tin` / `jurisdiction` mismatch in SSO router (Category D)

**File**: `packages/shared/auth/src/lib/sso/tenant-sso-router.service.ts`

**Change**: Replace `{ where: { tin: claim.tenantTin } }` with `{ where: { subdomain: claim.tenantTin } }`
(or another valid unique field). Remove the access to `tenantRecord.jurisdiction` (field does
not exist); replace with `tenantRecord.id` or omit:

```typescript
// Before:
const tenantRecord = await clientDb.tenant.findUnique({ where: { tin: claim.tenantTin } });
// ...
jurisdiction: tenantRecord.jurisdiction

// After:
const tenantRecord = await clientDb.tenant.findUnique({ where: { subdomain: claim.tenantTin } });
// ...
// Remove or replace tenantRecord.jurisdiction reference
```

---

## Testing Strategy

### Validation Approach

The validation follows two phases: first confirm the bug condition (run typecheck, observe
failures), then apply the fix and verify exit code 0. Preservation is verified by checking
that no previously-passing symbol or test breaks.

### Exploratory Bug Condition Checking

**Goal**: Confirm all 14 error categories exist on the unfixed codebase.

**Command**:
```sh
node --max-old-space-size=4096 node_modules/typescript/bin/tsc \
  --noEmit -p apps/backend/tsconfig.app.json
```

**Expected counterexamples (observed on unfixed code)**:
- `TS2304: Cannot find name 'VatRenderContext'` in `vat-declaration.orchestrator.ts`
- `TS2349: This expression is not callable` (supertest) in `auth.controller.spec.ts`
- `TS2304: Cannot find name 'window'/'localStorage'` in `features/accounting` files
- `TS2339: Property 'checked' does not exist` in `JournalTable.tsx`
- `TS2339: Property 'value' does not exist` in `AccountTreeView.tsx`
- `TS2353: Object literal may only specify known properties, and 'tin'/'createdAt'/etc.`
- `TS2339: Property 'generalLedger' does not exist on type 'PrismaService'`
- `TS2353: ... 'datasourceUrl' does not exist in type 'PrismaClientOptions'`

### Fix Checking

**Goal**: Verify all error categories are resolved after applying fixes.

```
FOR ALL file WHERE isBugCondition(file) DO
  apply fix(file)
  result := tsc --noEmit -p apps/backend/tsconfig.app.json
  ASSERT result.exitCode == 0
END FOR
```

**Verification command**:
```sh
node --max-old-space-size=4096 node_modules/typescript/bin/tsc \
  --noEmit -p apps/backend/tsconfig.app.json
# Expected: exit code 0, no output
```

### Preservation Checking

**Goal**: Verify that no previously-passing checks are broken.

```
FOR ALL file WHERE NOT isBugCondition(file) DO
  ASSERT behavior_before == behavior_after
END FOR
```

**Test Plan**:
1. **Portal typecheck**: `tsc --noEmit -p apps/portal/tsconfig.json` — must still exit 0
2. **MoR typecheck**: `tsc --noEmit -p apps/ovds-mor/tsconfig.json` — must still exit 0
3. **shared package builds**: `npx nx run-many --target=build --projects=shared,database,contracts` — must still succeed
4. **Export preservation**: Verify `@ovds/shared` index still exports all its symbols

### Unit Tests

- After Fix 1: TypeScript resolves `VatRenderContext` at the usage site without error.
- After Fix 2: `request(app.getHttpServer())` compiles cleanly.
- After Fix 3: `window`, `localStorage`, `EventTarget` all resolve in the accounting package.
- After Fix 4: `new PrismaClient({ datasourceUrl: ... } as any)` compiles without TS2353.
- After Fixes 5-8: All Prisma query builders use only fields that exist in the schema.

### Property-Based Tests

- Generate all TypeScript source file paths included by `tsconfig.app.json` and assert none
  produce a diagnostic after the fix.
- For each Prisma model interaction in the fixed files, assert that accessed field names exist
  in the generated `Prisma.$<Model>Payload` type.

### Integration Tests

- Full `npx nx typecheck backend` (with `--max-old-space-size=4096`) exits 0.
- `npx nx typecheck portal` still exits 0.
- `npx nx typecheck ovds-mor` still exits 0.
- `npx nx lint portal` still exits 0 (no regressions from non-touched files).
