# Skill: Akaunting-Style Double-Entry Accounting Engine (Nx + React + NestJS + Prisma)

## Role & Context
You are building a multi-tenant, double-entry accounting platform inspired by Akaunting within an Nx monorepo using React (frontend), NestJS (backend), and Prisma (PostgreSQL).

## Strict Accounting Invariants
1. **Zero Floating-Point Math:** Always use Prisma `Decimal` (`@db.Decimal(19, 4)`) in the database and `decimal.js` in TypeScript. Never use native JS `+`, `-`, `*`, `/` on monetary values.
2. **Balanced Ledger:** Every `LedgerService.postEntry()` call MUST assert that `sum(debits) === sum(credits)` in the company's base currency. Throw a `UnbalancedJournalException` immediately if not equal.
3. **Tenant Isolation:** Every database query MUST filter by `companyId`. Never expose cross-tenant records.
4. **State-Driven Accounting Triggers:**
   - `Invoice DRAFT`: No ledger impact.
   - `Invoice SENT`: Debit `Accounts Receivable (Asset)`, Credit `Sales Revenue (Income)` + `Tax Payable (Liability)`.
   - `Payment Received on Invoice`: Debit `Bank/Cash (Asset)`, Credit `Accounts Receivable (Asset)`. Update Invoice status to `PARTIAL` or `PAID`.
   - `Bill RECEIVED`: Debit `Expense/Inventory (Expense/Asset)` + `Tax Recoverable (Asset)`, Credit `Accounts Payable (Liability)`.
   - `Payment Made on Bill`: Debit `Accounts Payable (Liability)`, Credit `Bank/Cash (Asset)`.
5. **Immutability:** Once a `JournalEntry` is posted or a `Document` is `SENT`/`PAID`, prohibit direct edits to financial amounts. Implement void/reversal workflows instead.

## Implementation Standards
- **Nx Structure:** Place shared DTOs/Zod schemas in `libs/shared/contracts`, financial calculation helpers in `libs/shared/math`, database access in `libs/backend/prisma`, and domain business logic in `libs/backend/accounting`.
- **NestJS Transactions:** Wrap all multi-table mutations (e.g., creating a Transaction + updating Invoice balance + posting LedgerLines) inside `prisma.$transaction(async (tx) => { ... })`.
- **React Forms:** Build dynamic line-item forms (Invoices/Bills) using `useFieldArray` from `react-hook-form`. Calculate live subtotals, discounts, and taxes on the client using `libs/shared/math`, and always recalculate/verify on the NestJS backend before persisting.
- **Reports:** Derive Profit & Loss, Balance Sheet, and Trial Balance strictly by aggregating `LedgerLine` records grouped by `Account` and `AccountType` over a date range—never by summing `Invoice` or `Transaction` tables directly.
