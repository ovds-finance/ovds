# Task 1 — Bug Condition Exploration: Counterexamples

**Command run:**
```
node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit -p apps/backend/tsconfig.app.json
```

**Result:** EXIT CODE 2 — 67 errors in 15 files (confirms bug exists ✓)

---

## Category A — Missing type import

| File | Line | Error |
|------|------|-------|
| `apps/backend/src/ovds/vat/vat-declaration.orchestrator.ts` | 298 | TS2304: Cannot find name 'VatRenderContext' |

---

## Category B — Wrong supertest import style (TS2349 not callable)

| File | Lines | Error |
|------|-------|-------|
| `apps/backend/src/auth/auth.controller.spec.ts` | 36, 47, 58, 68, 72, 76, 80, 87, 96, 100, 109, 115, 119 | TS2349: This expression is not callable — `import * as request from 'supertest'` produces a namespace object, not a callable function |

---

## Category C — DOM globals missing from `tsconfig.app.json` lib

| File | Lines | Error |
|------|-------|-------|
| `packages/features/accounting/src/services/ovdsApi.ts` | 29 | TS2304: Cannot find name 'window' (×2) |
| `packages/features/accounting/src/services/ovdsApi.ts` | 35–43, 297, 306 | TS2304: Cannot find name 'localStorage' (×8), 'sessionStorage' (×2) |
| `packages/features/accounting/src/services/ovdsApi.ts` | 61 | TS2339: Property 'data' does not exist on type '{}' |
| `packages/features/accounting/src/hooks/useTrialBalance.ts` | 33 | TS2304: Cannot find name 'window' (×2) |
| `packages/features/accounting/src/hooks/useTrialBalance.ts` | 36–39 | TS2304: Cannot find name 'localStorage' (×6) |
| `packages/features/accounting/src/hooks/useTrialBalance.ts` | 47 | TS2339: Property 'data' does not exist on type '{}' |
| `packages/features/accounting/src/components/AccountTreeView.tsx` | 123 | TS2339: Property 'value' does not exist on type 'EventTarget & HTMLInputElement' |
| `packages/features/accounting/src/components/JournalTable.tsx` | 96, 112 | TS2339: Property 'checked' does not exist on type 'EventTarget & HTMLInputElement' |

---

## Category D — Prisma schema drift

### D1 — `datasourceUrl` removed in Prisma v7

| File | Lines | Error |
|------|-------|-------|
| `packages/shared/database/src/lib/sharding/failover-shard.manager.ts` | 18 | TS2353: 'datasourceUrl' does not exist in type 'PrismaClientOptions' |
| `packages/shared/database/src/lib/sharding/sharded-client.manager.ts` | 9, 10, 11 | TS2353: 'datasourceUrl' does not exist in type 'PrismaClientOptions' |
| `packages/shared/database/src/lib/sharding/tenant-provisioner.service.ts` | 14 | TS2353: 'datasourceUrl' does not exist in type 'PrismaClientOptions' |

### D2 — `AuditTrail` missing fields (`createdAt`, `hash`, `payload`)

| File | Lines | Error |
|------|-------|-------|
| `packages/shared/database/src/lib/extensions/audit-chain.extension.ts` | 13 | TS2353: 'createdAt' does not exist in type 'AuditTrailOrderByWithRelationInput' |
| `packages/shared/database/src/lib/extensions/audit-chain.extension.ts` | 14 | TS2353: 'hash' does not exist in type 'AuditTrailSelect' |
| `packages/shared/database/src/lib/extensions/audit-chain.extension.ts` | 16 | TS2339: Property 'hash' does not exist on AuditTrail result type |
| `packages/shared/database/src/lib/retention/retention-purger.service.ts` | 12 | TS2353: 'createdAt' does not exist in type 'AuditTrailWhereInput' |
| `packages/shared/database/src/lib/retention/retention-purger.service.ts` | 14 | TS2353: 'payload' does not exist in AuditTrail update input |

### D3 — `generalLedger` model does not exist

| File | Lines | Error |
|------|-------|-------|
| `packages/shared/database/src/lib/extensions/prisma-migration-safe.extension.ts` | 6 | TS2353: 'generalLedger' does not exist in type 'DynamicQueryExtensionArgs' |
| `packages/shared/database/src/lib/retention/ledger-archiver.service.ts` | 16 | TS2339: Property 'generalLedger' does not exist on type 'PrismaService' |

### D4 — `Tenant` missing fields (`tin`, `jurisdiction`)

| File | Lines | Error |
|------|-------|-------|
| `packages/shared/auth/src/lib/sso/tenant-sso-router.service.ts` | 20 | TS2353: 'tin' does not exist in type 'TenantWhereUniqueInput' |
| `packages/shared/auth/src/lib/sso/tenant-sso-router.service.ts` | 41 | TS2339: Property 'jurisdiction' does not exist on Tenant result type |
| `packages/shared/database/src/lib/seed/tax-matrix.seed.ts` | 9, 14, 20, 25 | TS2353: 'tin' does not exist in 'TenantWhereUniqueInput' / TenantCreateInput |
| `packages/shared/database/src/lib/seed/tax-matrix.seed.ts` | 31 | TS2339: Property 'tin' does not exist on Tenant result type (×2) |
| `packages/shared/database/src/lib/sharding/tenant-provisioner.service.ts` | 22, 31 | TS2353: 'tin' does not exist in TenantCreateInput; TS2339: 'tin' on result |
| `packages/shared/database/src/lib/sharding/tenant-provisioner.service.ts` | 32 | TS2339: Property 'jurisdiction' does not exist on Tenant result type |

---

## Summary

| Category | Errors | Files |
|----------|--------|-------|
| A — Missing type import | 1 | 1 |
| B — Wrong supertest import | 13 | 1 |
| C — DOM globals missing | 20 | 4 |
| D — Prisma schema drift | 33 | 9 |
| **Total** | **67** | **15** |

All four expected bug categories confirmed present. Test assertion (`tsc` exits 0) **FAILED** with exit code 2.
This failure CONFIRMS the bug exists.
