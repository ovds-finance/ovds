---
name: accounting-audit
description: Audit OVDS for Nx boundary hygiene, Prisma accounting schema safety, NestJS ledger integrity, tenancy/idempotency/period controls, and React financial UX correctness. Use when asked to audit accounting, ledger, VAT, double-entry, reconciliation, or full-stack financial integrity in this monorepo.
---

# Accounting Audit (OVDS)

## Scope
- Nx monorepo boundaries and module/controller ownership
- Prisma schema invariants for financial models (Decimal, scoping, immutability, cascades)
- NestJS ledger posting, idempotency, period locks, RBAC/tenant isolation
- React/portal/mobile accounting UX and API contract safety
- Reconciliation/report parity (trial balance, subledger/control, VAT)

## Quick workflow
1. **Static & boundaries**
   - `pnpm nx graph` (inspect UI→DB coupling)
   - `pnpm nx run-many -t lint --all`
   - `pnpm nx run-many -t typecheck --all`
2. **Schema audit**
   - `pnpm tsx tools/scripts/audit-prisma.ts`
   - Review `packages/database/prisma/schema.prisma` for money `Float`, `onDelete: Cascade` on journal/ledger/audit, missing `companyId/tenantId`, missing indexes/idempotency/period fields.
3. **Accounting invariants & ratchets**
   - `pnpm nx test ledger` (or package vitest target)
   - `pnpm vitest run apps/backend/src/route-registry.spec.ts apps/pos-pwa/src/__tests__/sync-auth.spec.ts apps/frontend/src/test/ci-ratchet.test.ts apps/frontend/src/test/realtime-contract.test.ts apps/mobile/src/services/__tests__/realtime.test.ts apps/mobile/src/services/__tests__/endpoints.test.ts`
4. **Code-path review (manual)**
   - Posting must be atomic (`$transaction`), balanced (debit==credit, Decimal/strict), server-calculated, tenant-scoped, period-lock aware, idempotent for payments/webhooks/M2M.
   - Posted journals/ledger/audit must be immutable (void/reversal only).
5. **Reconciliation**
   - Per company/period: trial balance diff = 0, balance-sheet equation holds, AR/AP/bank/VAT subledgers match GL/control accounts.

## Severity rubric
- **Critical:** unbalanced posts possible, tenant leak, hard-delete/edit of posted ledger, float money in financial calculations/storage, missing idempotency on payments/webhooks/M2M causing duplicates.
- **High:** missing period-lock enforcement, missing server-side total recomputation, cascades risking financial history, weak audit trail, boundary violations exposing DB to UI.
- **Medium:** missing indexes, incomplete metadata, non-financial Float ambiguity, reporting performance issues.

## Key repo references
- `packages/database/prisma/schema.prisma`, `packages/ledger/src/domain/ledger-engine.service.ts`
- `apps/backend/src/ledger/ledger.service.ts`, `apps/backend/src/core/module-registrations.ts`
- `eslint.config.js`, `nx.json`, `AGENTS.md`
- Ratchets listed in `AGENTS.md` (154-test baseline when green)
