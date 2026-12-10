---
name: ovds-tax-ledger
description: Strict accounting, double-entry ledger, and Ethiopian tax calculation rules for OVDS (VAT, WHT, TOT, PIT, BIT, DRRF, Telebirr/CBE webhooks, and offline sync). Use when modifying tax-engine, ledger, accounting, declaration, banking, or financial ModuleApps.
---

# OVDS Financial, Tax & Double-Entry Ledger Rules

## 1. Double-Entry Ledger Invariants (`packages/ledger` & `packages/modules/ledger`)
- **Immutability**: Posted journal entries (`JournalEntry` / `LedgerLine`) are strictly append-only. Never execute `UPDATE` or `DELETE` on posted ledger lines. Corrections must generate a reversing journal entry linked via `reversalOfId`.
- **Zero-Sum Balance**: Every transaction passed to `LedgerEngineService` must verify `SUM(debits) === SUM(credits)` in integer minor units (cents/santim) before persisting inside a single Prisma `$transaction`.
- **Idempotency**: All ledger postings triggered by invoices, payments, or `pos-pwa` batches must require an `idempotencyKey` (e.g., `invoice:{id}:post` or `telebirr:{txRef}`) to prevent duplicate postings on retry.
- **Tenant & Fiscal Period Guard**: Always validate that the target `fiscalPeriodId` is `OPEN` and belongs to the active tenant shard (`@ovds/infra`) prior to posting.

## 2. Tax Engine Rules (`packages/tax-engine` & `packages/declaration`)
- **Backend Exclusivity**: Never import `packages/tax-engine` into `frontend`, `portal`, `ovds-mor`, `bank`, `external-auditor`, `developer`, or `mobile`. Frontends display server-computed tax breakdowns returned via `packages/contracts`.
- **Precision & Rounding**: Never use floating-point arithmetic (`number` division/multiplication) for tax rates. Use `Decimal` / `BigInt` integer math with explicit rounding rules per tax head:
  - **VAT** (Value Added Tax): Standard 15%, zero-rated, and exempt classifications.
  - **WHT** (Withholding Tax): Apply threshold checks per transaction/supplier before withholding.
  - **TOT** (Turnover Tax): Apply only to non-VAT-registered taxpayers per configured tier.
  - **PIT / BIT** (Personal / Business Income Tax): Use bracket schedules stored/versioned by effective fiscal date—never hardcode bracket thresholds in service logic.
  - **DRRF**: Digital Receipt & Regulatory Fee computations must attach verifiable receipt metadata for `ovds-mor` and `external-auditor` auditing.
- **Audit Trail**: Every tax recalculation or VAT declaration state transition (`DRAFT` -> `SUBMITTED` -> `ASSESSED` -> `PAID`) must emit a domain event recorded by `packages/audit-trail`.

## 3. Banking & Payment Webhooks (`packages/banking` & `packages/modules/banking`)
- **Signature & Replay Protection**: Verify Telebirr and Commercial Bank of Ethiopia (CBE) webhook HMAC/RSA signatures and timestamp windows before parsing payloads.
- **Async Ledger Settlement**: Acknowledge valid webhooks quickly (`200 OK`) after persisting raw webhook payloads, then settle ledger entries idempotently via queue/event bus (`@ovds/core`).

## 4. Offline Sync (`apps/pos-pwa`)
- Offline POS/taxpayer receipts arriving at `pos-pwa` (port `3002`) carry client-generated UUIDs and monotonic sequence numbers.
- Validate fiscal signatures and sequence continuity before forwarding to `LedgerEngineService` and `tax-engine`.
