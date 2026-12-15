---
name: akaunting-double-entry-engine
description: Architecture, Prisma schema, double-entry ledger invariants, and Nx boundaries for building a multi-tenant Akaunting-style accounting system in React, NestJS, and Prisma.
---

# Akaunting-Style Accounting System Development Skill

## 1. Nx Monorepo Workspace Layout
Strictly adhere to these library boundaries (`@nx/enforce-module-boundaries`):
- `packages/shared/contracts` (`scope:shared`, `type:contracts`): Zod schemas, TypeScript DTOs, and accounting enums.
- `packages/shared/math` (`scope:shared`, `type:util`): Pure `decimal.js` functions for tax calculations (`NORMAL`, `INCLUSIVE`, `COMPOUND`), line totals, and currency conversion.
- `packages/backend/prisma` (`scope:backend`, `type:data-access`): Prisma schema, default Chart of Accounts seeder, and `AsyncLocalStorage` multi-tenant extension (`PrismaService`).
- `packages/backend/accounting-engine` (`scope:backend`, `type:domain`): Core NestJS domain services (`LedgerService`, `DocumentPostingService`, `BillPostingService`, `BankingService`, `ReversalService`, `ReportingService`).
- `apps/api` (`scope:backend`, `type:app`): Thin NestJS controllers, Swagger decorators, and `TenantInterceptor`.
- `apps/web` (`scope:frontend`, `type:app`): React feature modules using TanStack Query, `react-hook-form` + `useFieldArray`, and `@my-org/shared/*`. Never import `packages/backend/*` in `apps/web`.

## 2. Non-Negotiable Accounting Invariants
1. **Zero Floating-Point Math:** Store all monetary columns as `@db.Decimal(19, 4)` and exchange rates as `@db.Decimal(19, 6)` in PostgreSQL. Perform all arithmetic in TypeScript with `decimal.js` (`ROUND_HALF_UP`). Never use native JS `+`, `-`, `*`, `/` on money.
2. **Strict Double-Entry Balance:** Every `LedgerService.postEntry()` call MUST validate `sum(debits) === sum(credits)` in base currency, reject negative amounts, and reject single lines containing both debit and credit.
3. **Immutable General Ledger:** Never `UPDATE` or `DELETE` posted `JournalEntry` or `LedgerLine` records. All cancellations and corrections must use `ReversalService.reverseJournalEntry()`, which creates a mirror entry (`isReversal: true`) swapping debits and credits.
4. **Multi-Tenant Isolation:** Every business entity (`Account`, `BankAccount`, `Contact`, `TaxRate`, `Item`, `Document`, `Transaction`, `JournalEntry`) belongs to a `Company` via `companyId`. All queries must execute through the tenant-scoped Prisma client.

## 3. Document & Transaction State Machine
- **Invoice (`type: INVOICE`):**
  - `DRAFT`: Editable; zero General Ledger impact.
  - `SENT`: Locks amounts; Debits `AR` (Asset), Credits Line `INCOME` accounts + `SALES_TAX` (Liability).
  - `PARTIAL` / `PAID`: Triggered by `recordInvoicePayment()`. Creates `INCOME` `Transaction`, Debits `BankAccount.accountId` (Asset), Credits `AR` (Asset).
  - `CANCELLED`: Blocked if `amountPaid > 0`. Reverses original `SENT` journal entry.
- **Vendor Bill (`type: BILL`):**
  - `DRAFT`: Editable; zero General Ledger impact.
  - `RECEIVED`: Locks amounts; Debits Line `EXPENSE`/`ASSET` accounts + `PURCHASE_TAX` (Asset), Credits `AP` (Liability).
  - `PARTIAL` / `PAID`: Triggered by `recordBillPayment()`. Creates `EXPENSE` `Transaction`, Debits `AP` (Liability), Credits `BankAccount.accountId` (Asset).
- **Bank Transfer (`type: TRANSFER`):**
  - Creates two linked `Transaction` rows (negative on source bank, positive on destination bank) and posts one `JournalEntry` debiting destination `BankAccount.accountId` and crediting source `BankAccount.accountId`.

## 4. Financial Reporting Derivation Rules
Derive all statements directly from `LedgerLine` aggregations—never by summing `Document` or `Transaction` rows:
- **Trial Balance:** Group all `LedgerLine` records by `Account` up to `asOfDate`; assert `totalDebits === totalCredits`.
- **Profit & Loss:** Aggregate `INCOME` (`Credits - Debits`) and `EXPENSE` (`Debits - Credits`) between `startDate` and `endDate`.
- **Balance Sheet:** Aggregate `ASSET` (`Debits - Credits`), `LIABILITY` (`Credits - Debits`), and `EQUITY` (`Credits - Debits` + cumulative Net Profit) up to `asOfDate`; assert `Assets === Liabilities + Equity`.
