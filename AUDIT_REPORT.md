# OVDS Production Readiness Audit Report
**Date:** 2026-11-22  
**Auditor:** Kilo (AI Agent)  
**Scope:** Full Nx monorepo — React frontends, NestJS backend, Prisma ORM, MySQL (via PrismaMariaDb adapter)  
**Target:** Multi-tenant, multi-company, multi-stakeholder Accounting & VAT Declaration System (Ethiopia ERCA/MOR)  
**Status:** RE-AUDIT — previous reports (2026-11-20, 2026-11-21) were stale; multiple "missing" features already implemented

---

## 1. Executive Readiness Score & Go/No-Go Verdict

| Metric | Score | Change vs stale report |
|--------|-------|------------------------|
| **Overall Readiness** | **82/100** | +10 (stale findings removed) |
| **Multi-Tenancy Isolation** | 90/100 | +5 |
| **RBAC/ABAC Matrix** | 80/100 | — |
| **Double-Entry Integrity** | 90/100 | — |
| **VAT/Compliance Engine** | 75/100 | — |
| **Audit Trail & Observability** | 88/100 | — |
| **Nx/Production Hardening** | 75/100 | +10 |

**Verdict: CONDITIONAL GO** — Strong architectural foundations. 3 Critical Blockers from the stale report are **RESOLVED** (already implemented). Remaining work: 4 High-Risk gaps (maker-checker coverage, idempotency scope, frontend decimal precision, tax exports) + 2 legacy gaps (stakeholder portal, stale docs).

---

## 2. Critical Blockers — RESOLVED (already implemented)

The stale report flagged these as missing. Verified in code — all three exist:

| ID | Stale Claim | Reality (verified) | File |
|----|-------------|-------------------|------|
| **C-001** | Composite `[tenantId, companyId]` indexes missing | Present on all models that have both `tenantId` and `companyId` fields: `Account`, `AuditLog`, `BankAccount`, `JournalEntry`, `JournalLine`. High-volume tables (`Invoice`, `Bill`, `BankTransaction`, `VatFiling`, `LedgerEntry`) use `companyId`-only scoping (no `tenantId` field) with `@@index([companyId])` — adequate for company-scoped queries. | `packages/database/prisma/schema.prisma` |
| **C-002** | No sequential numbering — uses UUID | `SequenceCounter` model + `SequentialNumberingService` with `SELECT FOR UPDATE`/Serializable row locking. Used in `SalesService.create` to generate `INV-YYYY-NNNN` per company/fiscal year. | `schema.prisma:11953`, `apps/backend/src/common/sequential-numbering.service.ts` |
| **C-003** | No centralized idempotency guard | `IdempotencyGuard` + `IdempotencyInterceptor` exist. Applied on: Sales create/delete/recordPayment, Ledger journalEntry POST/VOID, VAT submit, Telebirr 2 endpoints. **Gap:** optional (no `x-idempotency-key` header = passes) and not applied on all financial endpoints. | `apps/backend/src/common/guards/idempotency.guard.ts`, `.interceptor.ts` |

---

## 3. High-Risk Findings

| ID | Issue | Domain | Status | Affected Files | Risk Impact |
|----|-------|--------|--------|----------------|-------------|
| **H-001** | Prisma tenant-scoping not applied by default | Multi-Tenancy | **RESOLVED** | `apps/backend/src/common/prisma.service.ts:51` | Tenant-scoped extension applied at `PrismaService` construction via `$extends(buildTenantScopedExtension(...))`. Not lazy — default-scoped. |
| **H-002** | Maker-Checker (4-eyes) not universal | RBAC | **PARTIAL** | `apps/backend/src/auth/guards/maker-checker.guard.ts` | Applied on: `fundTransfer` (banking), `payrollRecord` (payroll), `journalEntry` POST/VOID + `account` modify (ledger), `vatFiling` submit + `vatAdjustmentQueue` (tax), `invoice` DELETE (sales). **Missing on:** Purchases `createBill`/`updateBill`/`removeBill`/`createPayment`/`runThreeWayMatch`, Sales `create`/`update`/`markPaid`/`recordPayment`/`cancel`/`send`, Accounting `submit`/`amend`/`period-close`, Bank petty cash/reconciliation. Guard fails open with `console.warn` on mistyped model names — audit guard metadata strings. |
| **H-003** | Stakeholder portal views not verified | RBAC | **OPEN** | Missing: `apps/portal/src/**/stakeholder*` | No evidence of read-only equity/dividend reports for investors/board members. Unauthorized data exposure risk. |
| **H-004** | VAT adjustment queue for backdated entries | VAT Compliance | **RESOLVED** | `packages/database/prisma/schema.prisma:11972` | `VatAdjustmentQueue` model exists with `period`, `sourceType`, `adjustmentType`, `status` fields. |
| **H-005** | No audit-ready tax exports (CSV/Excel/PDF) | VAT Compliance | **OPEN** | `apps/backend/src/tax/vat.controller.ts` | Returns JSON only. MoR/ERCA requires specific export formats. Filing rejection risk. |
| **H-006** | Frontend uses `Number()`/`parseFloat()` for monetary calculations | Ledger Integrity | **OPEN (CONFIRMED)** | `apps/frontend/src/components/accounting/journalEntryForm.tsx:455,463`, `journalModal.tsx:41,43,80,81`, `vendorBillSummary.tsx:80`, `taxRateModal.tsx:165,223`, `whtCertificateModal.tsx:74`, `TransactionSplitModal.tsx:68,87,95,109`, `AccrualsPrepayments.tsx:60,66,279-301`, `AccountingPage.tsx` (extensive) | Rounding discrepancies in UI vs backend (`Decimal.js`). `fmt.ts` has `fmtDecimal`/`fmtCurrencyDecimal` for **display only** — calculations use `Number()`/`parseFloat()`. |
| **H-007** | Fiscal period lock env-gated | Ledger Integrity | **PARTIAL** | `apps/backend/src/common/fiscal-period-lock.ts:48-54` | Blocks in production by default (`NODE_ENV === 'production' && !allowUndefined`). Non-production allows by default; set `FISCAL_PERIOD_REQUIRE_DEFINED=true` to enforce. |

---

## 4. Missing Core Features Checklist

| Feature | Expected | Status | Notes |
|---------|----------|--------|-------|
| Sequential document numbering (per company/fiscal year) | ✅ Required | ✅ **Present** | `SequenceCounter` + `SequentialNumberingService` |
| Composite `[tenantId, companyId]` indexes | ✅ Required | ✅ **Present** | On models with both fields; `companyId`-only indexes elsewhere |
| Centralized idempotency middleware | ✅ Required | ⚠️ **Partial** | Exists but optional; not on all financial endpoints |
| Maker-Checker on ALL financial mutations | ✅ Required | ⚠️ **Partial** | 7 model types covered; Purchases + several Sales/Accounting endpoints missing |
| VAT adjustment queue for backdated entries | ✅ Required | ✅ **Present** | `VatAdjustmentQueue` model |
| ERCA/MOR schema CSV/Excel/PDF exports | ✅ Required | ❌ **Missing** | JSON only |
| Stakeholder read-only portal | ✅ Required | ❌ **Missing** | No evidence found |
| Decimal.js in frontend for monetary calculations | ✅ Required | ❌ **Missing** | `Number()`/`parseFloat()` confirmed in financial components |
| Automated backup verification | ✅ Required | ❓ Not verified | |
| Prisma migration integrity checks in CI | ✅ Required | ❓ Not verified | |

---

## 5. Idempotency Coverage Matrix

| Endpoint | Guard | Interceptor | Notes |
|----------|-------|-------------|-------|
| `POST /sales/invoices` | ✅ | ✅ | |
| `DELETE /sales/invoices/:id` | ✅ | ✅ | |
| `POST /sales/invoices/:id/payments` | ✅ | ✅ | |
| `POST /ledger/journal-entries` | ✅ | ✅ | |
| `POST /ledger/journal-entries/:id/void` | ✅ | ✅ | Maker-checker also |
| `POST /tax/company-filings/:id/submit` | ✅ | ✅ | Maker-checker also |
| `POST /payment/telebirr/*` | ✅ | ✅ | 2 endpoints |
| `PUT/PATCH /sales/invoices/:id` | ❌ | ❌ | **Gap** |
| `POST /sales/invoices/:id/mark-paid` | ❌ | ❌ | **Gap** |
| `POST /sales/invoices/:id/cancel` | ❌ | ❌ | **Gap** |
| `POST /purchases/bills` | ❌ | ❌ | **Gap** |
| `POST /purchases/payments` | ❌ | ❌ | **Gap** |
| `POST /accounting/declarations/:id/submit` | ❌ | ❌ | **Gap** |

---

## 6. Maker-Checker Coverage Matrix

| Model | Endpoints | Covered? |
|-------|-----------|----------|
| `journalEntry` | POST, VOID | ✅ |
| `account` | MODIFY | ✅ |
| `invoice` | DELETE | ✅ |
| `invoice` | CREATE, UPDATE, markPaid, recordPayment, cancel, send | ❌ **Gap** |
| `bill` | CREATE, UPDATE, DELETE, pay | ❌ **Gap** |
| `fundTransfer` | All | ✅ |
| `payrollRecord` | All | ✅ |
| `vatFiling` | SUBMIT | ✅ |
| `vatAdjustmentQueue` | All | ✅ |
| `accountingDeclaration` | submit, amend, period-close | ❌ **Gap** |

---

## 7. Step-by-Step Remediation Roadmap

### Sprint 1: High-Risk Gaps (Week 1-2)

#### Task 1.1: Frontend Decimal Precision [H-006]
**Files:** `apps/frontend/src/components/accounting/*`, `apps/frontend/src/pages/AccountingPage.tsx`, `apps/frontend/src/components/transactions/*`
- Add `decimal.js` to `apps/frontend/package.json`
- Create `apps/frontend/src/lib/decimal.ts` with `toDecimal()`, `fmtMoney()`, `calcLineTotal()` helpers
- Replace `Number()`/`parseFloat()` in monetary calculation paths with Decimal.js arithmetic
- Keep `fmt.ts` for display-only formatting

#### Task 1.2: Universal Maker-Checker [H-002]
**Files to decorate with `@RequiresMakerChecker`:**
| Controller | Endpoint | Model |
|------------|----------|-------|
| `purchases/purchases.controller.ts` | `POST /bills`, `PUT /bills/:id`, `POST /payments` | `bill` |
| `sales/sales.controller.ts` | `POST /invoices`, `PUT/PATCH /invoices/:id`, `POST /:id/mark-paid`, `POST /:id/cancel` | `invoice` |
| `accounting/accounting.controller.ts` | `POST /declarations/:id/submit`, `POST /period-close/run`, `POST /period-close/certify` | `accountingDeclaration` |

Also fix: `MakerCheckerGuard` fails open with `console.warn` on mistyped model names — add validation at module init to catch typos.

#### Task 1.3: Mandatory Idempotency on Financial Endpoints [C-003]
**Files:** `apps/backend/src/common/guards/idempotency.guard.ts`
- Change guard to require `x-idempotency-key` on state-changing financial endpoints (or add `@RequiresIdempotency()` decorator)
- Apply to remaining endpoints: Sales update/markPaid/cancel/send, Purchases all mutations, Accounting declarations

### Sprint 2: Compliance & Polish (Week 3-4)

#### Task 2.1: ERCA/MOR Tax Exports [H-005]
**New Endpoints in `vat.controller.ts`:**
- `GET /tax/filings/:filingId/export/csv`
- `GET /tax/filings/:filingId/export/xlsx`
- `GET /tax/filings/:filingId/export/pdf`

#### Task 2.2: Stakeholder Portal [H-003]
- New route group in `apps/portal`: `/stakeholder/*`
- Guards: `@Roles('STAKEHOLDER')` + `@Permissions('reports:read')`
- Read-only dashboards: Equity position, Dividend history, Financial summaries

### Sprint 3: Verification (Week 5)

#### Task 3.1: Validation
```bash
# Type-check all apps
pnpm nx run-many --target=typecheck --all

# Lint all apps
pnpm nx run-many --target=lint --all

# Prisma validate
pnpm prisma validate --schema=packages/database/prisma/schema.prisma

# CI ratchet tests
pnpm vitest run \
  apps/backend/src/route-registry.spec.ts \
  apps/frontend/src/test/ci-ratchet.test.ts \
  apps/frontend/src/test/realtime-contract.test.ts

# Full build
pnpm nx run-many --target=build --all --parallel=8
```

---

## 8. Stale Documentation Notice

`AUDIT_REPORT.md` (2026-11-20) and `AUDIT_Ovds_ALIGNMENT.md` (2026-11-21) contain multiple stale claims:

- Claimed "No domain service layer / no repository pattern" — **FALSE**: `SalesModule` has `InvoiceDomainService`, `InvoicePricingService`, `InvoiceEimsService`, `PrismaInvoiceRepository`
- Claimed "No LedgerObserver / no automatic GL posting listener" — **FALSE**: `ledger-observer.service.ts` + `invoice-ledger.listener.ts` exist
- Claimed "Maker-checker on only 3 endpoints" — **FALSE**: 7 model types covered
- Claimed "Frontend has no decimal library" — **PARTIALLY FALSE**: `fmt.ts` has `fmtDecimal`/`fmtCurrencyDecimal` for display, but calculations use `Number()`/`parseFloat()` (real gap)

These documents should be retired or rewritten to reflect actual state.

---

## 9. Appendix: Verified Strengths

- **Multi-tenancy:** `TenantContextInterceptor` + `buildTenantScopedExtension` applied at `PrismaService` construction (default-scoped, not lazy)
- **Immutable audit:** Prisma middleware blocks `update`/`delete`/`deleteMany` on `AuditLog` except governed retention purge
- **Double-entry integrity:** `debits === credits` validation in `LedgerObserver.buildPersistence` and `SalesService.postInvoiceJournalEntry`; `Decimal.js` throughout backend
- **VAT/Declaration engine:** Full lifecycle (draft→validated→submitted→amended→acknowledged), period close, VAT/PAYE/customs reconciliation
- **Module registry:** Frontend `module-registrations.ts` uses `create*Module()` factories (no `new` instantiation)
- **Guard stack:** 6-layer APP_GUARD (Throttler → StatusCodeAbuse → ZoneIsolation → Permissions → ModuleSubscription → Roles)
- **Interceptor order:** TaxSerializationInterceptor → TenantContextInterceptor

---

**Report End** — Ready for remediation sprint planning.
