---
name: advanced-accounting-audit
description: Audits double-entry accounting invariants, financial precision, Prisma schema constraints, NestJS transactional boundaries, and React UI ledger displays across an Nx monorepo.
---

# Advanced Accounting & Financial Integrity Audit

When reviewing, refactoring, or writing financial code across `apps/` and `packages/`, systematically audit against these five architectural layers.

## 1. Database & Prisma Schema (`packages/prisma` or `schema.prisma`)
* **Zero Floating-Point Numbers:** Verify no monetary column uses `Float` or `Int` (unless explicitly documented as minor units like cents). All currency amounts must use `Decimal @db.Decimal(19, 4)` (or `@db.Decimal(36, 18)` for crypto/FX).
* **Immutable Ledger Pattern:** `JournalEntry` and `LedgerLine` (or `Transaction` / `Posting`) models must never expose `updatedAt` timestamps or soft-delete flags (`deletedAt`) for posted records. Corrections must happen via reversal entries.
* **Referential Integrity:** Ensure `onDelete: Restrict` or `onDelete: NoAction` is set on all financial foreign keys (`accountId`, `journalEntryId`). Never allow `onDelete: Cascade` on ledger lines.
* **Idempotency Keys:** Verify every external financial mutation model includes a `@unique` `idempotencyKey` or `externalReferenceId` to prevent duplicate postings.

## 2. Double-Entry Invariants & Math (`packages/accounting-core` or `libs/`)
* **Zero-Sum Validation:** Every journal entry must assert that $\sum \text{Debits} - \sum \text{Credits} = 0$ per currency before persistence.
* **Arbitrary-Precision Arithmetic:** Flag any native JavaScript arithmetic (`+`, `-`, `*`, `/`, `Number()`, `parseFloat()`) on monetary values. Require `decimal.js`, `big.js`, or `Prisma.Decimal` methods (`.plus()`, `.minus()`, `.times()`, `.dividedBy()`).
* **Rounding Determinism:** Verify explicit rounding modes (e.g., `Decimal.ROUND_HALF_EVEN` / Banker's rounding) are applied consistently at line-item vs. total boundaries.
* **Account Normal Balance:** Validate that asset/expense accounts increase on debit and liability/equity/revenue accounts increase on credit, preventing unapproved negative balances on restricted accounts.

## 3. NestJS Backend & Transactional Boundaries (`apps/api`)
* **Atomic Transactions:** All multi-line journal postings and balance updates must execute inside `prisma.$transaction(async (tx) => { ... })`.
* **Concurrency & Locking:** Check for race conditions on balance checks or sequential ledger numbering. Require pessimistic locking (`SELECT ... FOR UPDATE` via `$queryRaw`) or optimistic concurrency control (`version` field) on `Account` balances.
* **Separation of Duties & Audit Trail:** Verify that NestJS controllers/guards attach `actorId`, `correlationId`, and `timestamp` from the request context to every ledger mutation.
* **Period Locking:** Ensure postings check whether the `effectiveDate` falls within a closed accounting period (`AccountingPeriod.status === 'CLOSED'`).

## 4. React Frontend & Presentation (`apps/web`)
* **String-First Serialization:** Ensure API DTOs serialize `Decimal` fields as `string` over JSON. Flag any frontend code casting monetary strings to JS `number` for display or subtotal math.
* **Explicit Currency & Sign Formatting:** Verify amounts render using `Intl.NumberFormat` paired with the explicit ISO-4217 currency code stored on the record—never hardcode `$` or assume locale defaults.
* **Double-Submission Prevention:** Audit financial mutation buttons (approvals, payouts, journal postings) for disabled states during pending mutations and client-side idempotency token generation.

## 5. Nx Monorepo Boundaries (`nx.json` / `eslint.config.*`)
* **Domain Isolation:** Verify `apps/web` cannot import Prisma entities or backend accounting engines directly; it must consume shared DTO types and validation schemas from `packages/shared-types`.
* **Encapsulation:** Ensure core ledger mutation logic lives in a dedicated library (e.g., `packages/ledger`) and cannot be bypassed by raw `prisma.ledgerLine.create()` calls in unrelated feature modules.

---

## Audit Output Format
When running an audit on a file, PR, or directory, output findings grouped by severity:
1. **CRITICAL (Ledger Corruption / Financial Loss):** Unbalanced entries, floating-point math, missing `$transaction`, cascade deletes.
2. **HIGH (Compliance / Race Conditions):** Missing idempotency keys, lack of row locking, missing period-lock checks, mutable ledger tables.
3. **MEDIUM (Architecture / Boundary Violations):** Cross-app Nx imports, raw Prisma ledger writes outside the core service, missing audit metadata.
4. **LOW (Precision / UX):** Implicit rounding modes, frontend `Number()` casts, missing loading locks on submit buttons.

For each finding, provide:
* **Location:** `file:line`
* **Violation:** Which rule was broken and why it risks financial integrity.
* **Fix:** Exact TypeScript/Prisma/React code snippet to remediate it.
