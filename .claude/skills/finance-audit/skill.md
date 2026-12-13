---
name: finance-accounting-audit
description: Audits NestJS, React, and Prisma monorepos for double-entry accounting invariants, decimal precision, idempotency, concurrency locks, and audit trail immutability.
---

# Advanced Finance & Accounting Rule Audit

When auditing or writing financial code across `apps/` and `packages/`, enforce these non-negotiable invariants. Flag any violation as **CRITICAL**, **HIGH**, or **MEDIUM**.

## 1. Numeric Precision & Currency Handling (CRITICAL)
- **No Floating-Point Math**: Reject any usage of JavaScript `number` (`float`/`double`), `Math.round()`, or Prisma `Float` for monetary values, exchange rates, or tax percentages.
- **Prisma Schema**: Monetary fields MUST use `Decimal` (e.g., `@db.Decimal(19, 4)` or `@db.Decimal(36, 18)` for crypto/FX) or integer minor units (`BigInt` cents) paired with an explicit ISO-4217 `currency` code column.
- **TypeScript / NestJS / React**: All arithmetic must use `decimal.js`, `big.js`, or `dinero.js`. Verify explicit rounding modes (`ROUND_HALF_EVEN` / Banker's rounding for ledgers; explicit policy for tax/invoices).
- **Serialization**: Ensure NestJS DTOs serialize `Prisma.Decimal` safely (as strings or structured money objects) so React never silently parses them into lossy JS `number` types.

## 2. Double-Entry Ledger Invariants (CRITICAL)
- **Zero-Sum Transactions**: Every ledger posting (`JournalEntry`) must consist of balanced `LedgerLine` / `Posting` records where `SUM(debits) === SUM(credits)` per currency.
- **Immutability**: Posted journal entries MUST NEVER be `UPDATE`d or `DELETE`d in Prisma services. Corrections must generate a new reversing `JournalEntry` linked via `reversesEntryId`.
- **Account Normal Balances**: Validate that asset/expense accounts and liability/equity/revenue accounts enforce expected sign conventions and prevent negative balances on restricted accounts (e.g., escrow, wallets) at the database or domain layer.

## 3. Concurrency, Idempotency & Atomicity (CRITICAL)
- **Database Transactions**: Multi-step ledger writes, balance updates, and outbox events MUST execute inside `prisma.$transaction(...)`.
- **Race Condition Prevention**: Balance checks followed by debits must prevent double-spending via:
  - Pessimistic locking (`SELECT ... FOR UPDATE` via `$queryRaw`), OR
  - Optimistic concurrency control (`version` field checked in `where` clause), OR
  - Atomic conditional updates (`updateMany` where `balance >= amount`).
- **Idempotency Keys**: All external payment webhooks, disbursement endpoints, and ledger mutations must require a unique `idempotencyKey` (enforced via `@unique` in Prisma) to safely handle retries.

## 4. Audit Trail & Temporal Integrity (HIGH)
- **Timestamps**: Financial tables must distinguish between `effectiveDate` / `postedAt` (accounting period date) and `createdAt` (system ingestion time).
- **Period Closing**: Mutations targeting a closed fiscal period (`AccountingPeriod.status === 'CLOSED'`) must be rejected at the domain service level.
- **Actor Attribution**: Every mutation must record `actorId`, `actorType` (USER, SYSTEM, WEBHOOK), `correlationId`, and `sourceDocumentId`.

## 5. React Frontend Financial Rules (MEDIUM)
- **Display vs. Input**: Ensure currency inputs sanitize locale separators without converting to `Number` before sending to the API.
- **Optimistic UI Ban**: Never use optimistic cache updates (e.g., React Query `onMutate`) for balance deductions or payment confirmations; always await server confirmation.
