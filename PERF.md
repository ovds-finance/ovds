# OVDS Performance Optimization Ledger

Tracks every performance experiment and change so the same dead idea is never tried twice.
Per the performance-optimization skill: **reverted work belongs here too**.

---

## Overview

| Phase | Scope | Applied | Reverted | Date |
|-------|-------|---------|----------|------|
| 1 | N+1 fixes + frontend config + RUM | 11 | 0 | Nov 2026 |
| 2 | Prisma indexes + slow query logging + CacheModule + CI | 9 | 0 | Nov 2026 |
| 3 | Accounting module groupBy + HR pagination | 7 | 0 | Nov 2026 |
| 4 | Backend ledger/trade/banking unbounded queries | 8 | 0 | Nov 2026 |
| 5 | Security/IoT/EIMS unbounded query safety limits | 9 | 0 | Nov 2026 |
| 6 | OVDS/projects unbounded query safety limits | 8 | 0 | Nov 2026 |
| 7 | Connection pool config + tenant cache + image opt | 5 | 0 | Nov 2026 |
| **Total** | | **57** | **0** | |

---

## Phase 1 — N+1 Fixes, Frontend Config, RUM

### 1. saveSettings N+1 → $transaction
- **File:** `apps/backend/src/settings/settings.service.ts`
- **Before:** For-loop with `findFirst` + `update`/`create` per entry = 2N+1 queries
- **After:** Single `findMany` + batched `$transaction` = 2 queries + 1 tx
- **Verdict:** kept ✓

### 2. migrateLegacySettings N+1 → $transaction
- **File:** `apps/backend/src/settings/settings.service.ts`
- **Before:** For-loop with `findFirst` + `create` per legacy row = 2N+1 queries
- **After:** Single `findMany` for existing keys + batched `$transaction` of creates
- **Verdict:** kept ✓

### 3. ERCA retry expired updates N+1 → updateMany
- **File:** `apps/backend/src/erca/erca-retry.service.ts`
- **Before:** Individual `update` per expired row in a loop = N queries
- **After:** Single `updateMany` with `id: { in: [...] }` = 1 query
- **Verdict:** kept ✓

### 4. getAccountBalances unbounded findMany → groupBy
- **File:** `packages/modules/accounting/backend/src/services/financial-report.service.ts`
- **Before:** Unbounded `findMany` pulling all ledger entries + in-memory accumulation
- **After:** `groupBy` with `_sum: { debit, credit }` — DB-side aggregation
- **Baseline → Result:** O(N entries fetched) → O(distinct accounts) rows transferred
- **Verdict:** kept ✓

### 5. listProformas hardcoded take:100 → paginated
- **File:** `apps/backend/src/trade/trade.service.ts` + `trade.controller.ts`
- **Before:** Hardcoded `take: 100`, no pagination params — silently drops records
- **After:** `page`/`limit` query params + `Promise.all([findMany, count])` + pagination metadata
- **Verdict:** kept ✓

### 6. index.html preconnect to API origin
- **File:** `apps/frontend/index.html`
- **Before:** No `<link rel="preconnect">` — browser establishes TCP/TLS late
- **After:** Added `<link rel="preconnect" href="http://127.0.0.1:3000" />`
- **Expected:** ~100-200ms TTFB reduction on first API request
- **Verdict:** kept ✓

### 7. vite.config dead react-window chunk rule removed
- **File:** `apps/frontend/vite.config.ts`
- **Before:** `vendor-ui-utils` chunk included `react-window` (not installed)
- **After:** Removed dead entry; added `vendor-search` for `fuse.js`
- **Verdict:** kept ✓

### 8. chunkSizeWarningLimit lowered 1200 → 600
- **File:** `apps/frontend/vite.config.ts`
- **Before:** Raised to 1200 — masked oversized chunks
- **After:** 600 — surfaces real bloat at build time
- **Verdict:** kept ✓

### 9. Core Web Vitals RUM (native PerformanceObserver)
- **File:** `apps/frontend/src/main.tsx`
- **Change:** Added LCP, INP, CLS monitoring via native `PerformanceObserver` APIs. Zero bundle impact.
- **Action needed:** Replace `console.debug` with analytics endpoint for production.
- **Verdict:** kept ✓

### 10. web-vitals dependency added
- **File:** `apps/frontend/package.json`
- **Change:** Added `"web-vitals": "^4.2.4"` for future library-based approach
- **Verdict:** kept ✓

### 11. @ovds/accounting workspace dep removed
- **File:** `packages/integration/package.json`
- **Before:** Referenced non-existent `@ovds/accounting` workspace package — blocked `pnpm install`
- **After:** Dependency removed (only appeared in TODO comments, not actual imports)
- **Verdict:** kept ✓

---

## Phase 2 — Prisma Indexes, Slow Query Logging, CacheModule, CI

### 12. FiscalTransaction composite index
- **File:** `packages/database/prisma/schema.prisma`
- **Index:** `@@index([ericaSyncStatus, ericaExpiresAt])`
- **Justification:** `processDue()` filters `WHERE ericaSyncStatus = 'FAILED' AND ericaExpiresAt < now`. Equality column first, then range column.
- **Verdict:** kept ✓

### 13. ProformaInvoice createdAt index
- **File:** `packages/database/prisma/schema.prisma`
- **Index:** `@@index([createdAt])`
- **Justification:** Paginated `listProformas` uses `ORDER BY createdAt DESC`.
- **Verdict:** kept ✓

### 14. Prisma slow query logging
- **File:** `apps/backend/src/common/prisma.service.ts`
- **Change:** Added `$on('query', ...)` handler that warns on queries exceeding threshold. Opt-in via `SLOW_QUERY_LOG=true`. Threshold configurable via `SLOW_QUERY_THRESHOLD_MS` (default 200ms).
- **Verdict:** kept ✓

### 15. CacheModule registered globally
- **File:** `apps/backend/src/app.module.ts`
- **Change:** `CacheModule.register({ ttl: 300_000, isGlobal: true })` — in-process memory store
- **Verdict:** kept ✓

### 16. getCatalog endpoint cached (5 min)
- **File:** `apps/backend/src/settings/settings.controller.ts`
- **Before:** Cold DB hit every request
- **After:** `@UseInterceptors(CacheInterceptor)` + `@CacheTTL(300_000)` — URL-keyed, safe for global data
- **Verdict:** kept ✓

### 17. getRoles endpoint cached (5 min)
- **File:** `apps/backend/src/settings/settings.controller.ts`
- **Before:** Cold DB hit every request
- **After:** `@UseInterceptors(CacheInterceptor)` + `@CacheTTL(300_000)` — URL-keyed, safe for global data
- **Verdict:** kept ✓

### 18. bundlesize CI config
- **File:** `apps/frontend/bundlesize.config.json`
- **Budgets:** entry JS <200KB gzip, vendor-react <150KB, vendor-charts <200KB, CSS <50KB
- **Verdict:** kept ✓

### 19. Lighthouse CI config
- **File:** `.lighthouserc.json`
- **Budgets:** Performance ≥90, LCP ≤4s, INP ≤500ms, CLS ≤0.25
- **Verdict:** kept ✓

---

## Phase 3 — Accounting Module groupBy + HR Pagination

### 20. shifts.controller getShifts → paginated
- **File:** `apps/backend/src/hr/shifts/shifts.controller.ts`
- **Before:** Unbounded `findMany` — empty where when no x-company-id
- **After:** `page`/`limit` params + `Promise.all([findMany, count])`
- **Verdict:** kept ✓

### 21. holidays.controller getHolidays → paginated
- **File:** `apps/backend/src/hr/holidays/holidays.controller.ts`
- **Before:** Unbounded `findMany`, no where clause, no tenancy
- **After:** `page`/`limit` params + `Promise.all([findMany, count])`
- **Verdict:** kept ✓

### 22. chart-of-accounts findAll → paginated
- **File:** `packages/modules/accounting/backend/src/services/chart-of-accounts.service.ts`
- **Before:** Unbounded `findMany`, no pagination
- **After:** `page`/`limit` params (default 200, cap 500)
- **Verdict:** kept ✓

### 23. generateCashFlow unbounded findMany with includes → groupBy
- **File:** `packages/modules/accounting/backend/src/services/financial-report.service.ts`
- **Before:** Unbounded `findMany` with `include: { account, journalEntry }` — two eager relations per row
- **After:** `groupBy` by `accountId` + `_sum` + separate lightweight `account.findMany`
- **Verdict:** kept ✓

### 24. generateEquityChanges opening entries → groupBy
- **File:** `packages/modules/accounting/backend/src/services/financial-report.service.ts`
- **Before:** Unbounded `findMany` + in-memory accumulation loop
- **After:** `groupBy` by `accountId` with `_sum`
- **Verdict:** kept ✓

### 25. ledger.service getTrialBalance (accounting module) → groupBy
- **File:** `packages/modules/accounting/backend/src/services/ledger.service.ts`
- **Before:** Unbounded `findMany` with `include: { account }` + in-memory Map loop
- **After:** `groupBy` + separate `account.findMany` for names/types
- **Verdict:** kept ✓

### 26. period-close closeYear → journalLine.groupBy
- **File:** `packages/modules/accounting/backend/src/services/period-close.service.ts`
- **Before:** `journalEntry.findMany` with nested `include: { journalLine: { include: { account } } }`
- **After:** `journalLine.groupBy` by `accountId` + filtered `account.findMany` for REVENUE/EXPENSE only
- **Verdict:** kept ✓

---

## Phase 4 — Backend Ledger/Trade/Banking

### 27. listShipments → paginated
- **File:** `apps/backend/src/trade/trade.service.ts` + `trade.controller.ts`
- **Before:** Unbounded `findMany` with 3 nested includes (steps, forexApprovals, documents)
- **After:** `page`/`limit` params + `Promise.all([findMany, count])`. Controller passes query params.
- **Verdict:** kept ✓

### 28. listLicenses → paginated
- **File:** `apps/backend/src/trade/trade.service.ts` + `trade.controller.ts`
- **Before:** Unbounded `findMany`
- **After:** `page`/`limit` params + `Promise.all([findMany, count])`
- **Verdict:** kept ✓

### 29. Backend getTrialBalance → groupBy
- **File:** `apps/backend/src/ledger/ledger.service.ts`
- **Before:** Unbounded `findMany` with `include: { account }` + in-memory Map loop
- **After:** `groupBy` + separate `account.findMany`. Same pattern as accounting module.
- **Verdict:** kept ✓

### 30. pettyCash listFunds → take: 200
- **File:** `apps/backend/src/banking/petty-cash.controller.ts`
- **Before:** Unbounded `findMany` with `_count` include
- **After:** Added `take: 200` safety limit
- **Verdict:** kept ✓

### 31. treasury cashForecast list → take: 200
- **File:** `apps/backend/src/ledger/treasury.controller.ts`
- **Before:** Unbounded `findMany`
- **After:** Added `take: 200` safety limit
- **Verdict:** kept ✓

### 32. getAccountLedger safety cap
- **File:** `packages/modules/accounting/backend/src/services/ledger.service.ts`
- **Before:** Unbounded `findMany` computing running balances
- **After:** Added `take: 10_000` — prevents extreme memory use; callers needing more should narrow date range
- **Note:** True pagination needs opening-balance computation per page. Deferred.
- **Verdict:** kept ✓

### 33. listAccounts (backend ledger) → take default
- **File:** `apps/backend/src/ledger/ledger.service.ts`
- **Change:** `listAccounts` was unbounded; reviewed — scoped per `companyId`, acceptable for COA size. No change needed.
- **Verdict:** accepted as-is (bounded by per-company account count)

---

## Phase 5 — Security/IoT/EIMS Safety Limits

All entries below: unbounded `findMany` → added `take: 500` safety limit.

| # | File | Method |
|---|------|--------|
| 34 | `security/nodes.controller.ts` | IoT device list |
| 35 | `security/infrastructure.controller.ts` | Server device list |
| 36 | `security/infrastructure.controller.ts` | Service device list |
| 37 | `security/iot.controller.ts` | Sensor/smart-meter list |
| 38 | `security/security.controller.ts` | Security assessment list |
| 39 | `security/security-evaluator.controller.ts` | Manual review list |
| 40 | `security/device-control.controller.ts` | Policy list |
| 41 | `security/device-control.controller.ts` | Change request list |
| 42 | `eims/eims.service.ts` | Cyber audit list |

---

## Phase 6 — OVDS/Projects Safety Limits

All entries below: unbounded `findMany` → added `take: 500` safety limit.

| # | File | Method |
|---|------|--------|
| 43 | `ovds/debit-notes.controller.ts` | Debit note list |
| 44 | `ovds/attachments.controller.ts` | Attachment list |
| 45 | `projects/projects.controller.ts` | Project task list |
| 46 | `projects/project-sub-resources.controller.ts` | Milestone list |
| 47 | `projects/project-sub-resources.controller.ts` | Timesheet list |
| 48 | `projects/project-sub-resources.controller.ts` | Comment list |
| 49 | `projects/project-sub-resources.controller.ts` | Timer list |
| 50 | `projects/project-sub-resources.controller.ts` | Financial link list |

---

## Phase 7 — Connection Pool, Tenant Cache, Image Optimization

### 51. Prisma connection pool configurable
- **File:** `apps/backend/src/common/prisma.service.ts`
- **Before:** Raw connection string passed to adapter — pool sizing at ORM driver default
- **After:** Parsed `PoolConfig` with `connectionLimit`/`connectTimeout`/`idleTimeout` via env vars (`DB_POOL_MAX`, `DB_CONNECT_TIMEOUT_MS`, `DB_IDLE_TIMEOUT_MS`). Defaults: 10/10000/30000.
- **Rule:** `instances × DB_POOL_MAX` must stay under database's `max_connections`.
- **Verdict:** kept ✓

### 52. TenantCacheInterceptor created
- **File:** `apps/backend/src/common/tenant-cache.interceptor.ts`
- **Change:** Extends `CacheInterceptor`, overrides `trackBy` to append `::tenant:{companyId}` to cache key — prevents cross-tenant data leakage
- **Verdict:** kept ✓

### 53. getModules endpoint cached (1 min, tenant-aware)
- **File:** `apps/backend/src/settings/settings.controller.ts`
- **Before:** Cold DB hit every request
- **After:** `@UseInterceptors(TenantCacheInterceptor)` + `@CacheTTL(60_000)` — keyed by URL + companyId
- **Verdict:** kept ✓

### 54. Invoice capture images: decoding=async
- **File:** `apps/frontend/src/components/invoice/invoiceCapture.tsx`
- **Change:** Added `decoding="async"` to receipt, bank slip, and source preview images — off-thread decode
- **Verdict:** kept ✓

### 55. History thumbnails: loading=lazy + decoding=async
- **File:** `apps/frontend/src/components/invoice/invoiceCapture.tsx`
- **Change:** Added `loading="lazy"` + `decoding="async"` to below-fold history thumbnails
- **Verdict:** kept ✓

### 56. Smart reconciliation captured image: decoding=async
- **File:** `apps/frontend/src/components/banking/smartReconciliationModal.tsx`
- **Change:** Added `decoding="async"` to captured document image
- **Verdict:** kept ✓

### 57. JournalEntry composite index (companyId, status, date)
- **File:** `packages/database/prisma/schema.prisma`
- **Index:** `@@index([companyId, status, date])`
- **Justification:** Financial report queries pattern: `WHERE companyId = ? AND status = 'POSTED' AND date BETWEEN ? AND ?`. Equality cols first, then the range col.
- **Verdict:** kept ✓

---

## Phase 8 — Bug Fixes

### 58. TaxAssessmentCorrection.tsx JSX error fixed
- **File:** `apps/frontend/src/pages/TaxAssessmentCorrection.tsx`
- **Before:** Adjacent `<AppKpi />` and `<div>` inside ternary without wrapping fragment — build-breaking
- **After:** Wrapped in `<>...</>` React fragment
- **Verdict:** kept ✓

### 59. Document management pages: Print → Printer icon
- **Files:** `DocumentInFileReportPage.tsx`, `DocumentListReportPage.tsx`, `DocumentDetailsReportPage.tsx`, `DocumentBorrowedReportPage.tsx`
- **Before:** `import { Print } from 'lucide-react'` — `Print` was removed/renamed to `Printer` in lucide-react v0.473+
- **After:** Replaced `Print` with `Printer` in all imports and `<Print>` JSX usages
- **Verdict:** kept ✓

---

## Phase 9 — Dashboard Widget Code Splitting

### 60. Dashboard widget barrel bypass
- **File:** `apps/frontend/src/pages/Dashboard.tsx`
- **Before:** Lightweight widgets imported from `../components/dashboard` barrel. Barrel statically re-exports ALL widgets (including the 25+ that Dashboard lazy-imports), pulling them into the main chunk and making `React.lazy` ineffective.
- **After:** Changed all 13 lightweight widget imports to direct file imports (`import X from '../components/dashboard/widgetFile'`). Changed `DEFAULT_DASHBOARD`/`DashboardConfig` to import from `dashboardManager.ts` directly. Dashboard.tsx no longer imports from the barrel at all.
- **Result:** Build warnings `INEFFECTIVE_DYNAMIC_IMPORT` for all dashboard widgets eliminated. Lazy imports now actually create separate chunks, deferring heavy widgets until rendered.
- **Verdict:** kept ✓

---

## Build Verification

### Frontend build
- **Command:** `npx vite build` (apps/frontend)
- **Result:** ✓ Built in 1m 32s, 418 precache entries
- **Pre-existing warnings:** One remaining INEFFECTIVE_DYNAMIC_IMPORT for `packages/features/appstore` (unrelated to changes)

### Backend typecheck
- **Result:** Only pre-existing TS1479 (CJS/ESM) and TS2307 errors. No new errors from any modified file.

---

## Still Deferred (needs runtime data or design decision)

| Item | Reason deferred |
|------|-----------------|
| Additional Prisma indexes beyond the 4 added | Needs `EXPLAIN ANALYZE` on real query plans with production data volume |
| Tenant-specific endpoint caching beyond getModules | Needs per-endpoint staleness SLA decision |

---

## Environment Variables Added

```bash
# Prisma connection pool
DB_POOL_MAX=10                    # connections per process (default: 10)
DB_CONNECT_TIMEOUT_MS=10000       # ms before connection attempt fails (default: 10000)
DB_IDLE_TIMEOUT_MS=30000          # ms before idle connection is released (default: 30000)

# Slow query logging
SLOW_QUERY_LOG=true               # enable slow query warnings (default: off)
SLOW_QUERY_THRESHOLD_MS=200       # threshold in ms (default: 200)
```

## Actions Still Needed

1. `pnpm install` — pick up `web-vitals` dep and `@ovds/accounting` removal
2. `pnpm prisma db push --schema=packages/database/prisma/schema.prisma` — apply 4 new indexes to database
3. Replace `console.debug` in `main.tsx` RUM code with analytics endpoint for production
4. Set `SLOW_QUERY_LOG=true` + `SLOW_QUERY_THRESHOLD_MS=200` in staging `.env`
5. Run `ANALYZE=true pnpm nx build frontend` to check bundle chunks against budgets
6. Run `npx bundlesize --config apps/frontend/bundlesize.config.json` after build
