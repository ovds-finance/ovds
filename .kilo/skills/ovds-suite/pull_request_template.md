# Pull Request — OVDS Monorepo

## Summary
<!-- Describe the business problem, domain module, or portal capability addressed by this PR. -->

## Affected Scope
- **Apps:** <!-- backend (3000) | pos-pwa (3002) | frontend (5174) | portal (4200) | ovds-mor (4201) | bank (4202) | external-auditor (4203) | developer (4204) | mobile | public -->
- **Packages:** <!-- core | database | shared | ui | design-system | design-tokens | contracts | shared-domains | tax-engine | ledger | banking | declaration | integration | audit-trail | accounting | features | domains | codename-suite | ovds-mcp -->
- **ModuleApps (`packages/modules/`):** <!-- core: accounting, auth, banking, common, items, ledger, purchases, reports, sales, settings | app: compliance, hr, maintenance, ovds, platform, projects, security -->

---

## OVDS Architectural & Financial Guardrails Checklist

### 1. Monorepo Boundaries & Tags
- [ ] No backend-only packages (`database`, `tax-engine`, `ledger`, `banking`, `declaration`, `accounting`, `shared-domains`) are imported into any web or mobile app.
- [ ] No cross-app imports exist across the 10 apps.
- [ ] `install:core` modules (`packages/modules/*`) do not depend on `install:app` modules.
- [ ] Any new or modified `project.json` passes `node tools/scripts/sync-nx-tags.mjs --check`.

### 2. Database (`packages/database`) & Contracts (`packages/contracts`)
- [ ] If `schema.prisma` changed: monetary columns use `@db.Decimal(19, 4)`, all foreign keys declare explicit `@@index`, and no destructive `DROP` migrations were introduced without an expansion plan.
- [ ] `npx nx run database:generate && npx nx run contracts:build` was executed and updated `zod-prisma-types` schemas are committed.
- [ ] No raw `new PrismaClient()` calls exist outside `packages/database`.

### 3. Tax Engine, Double-Entry Ledger & Banking
- [ ] Any tax logic (`VAT`, `WHT`, `TOT`, `PIT`, `BIT`, `DRRF`) lives inside `packages/tax-engine` as pure, deterministic functions using integer santim or `Decimal.js` (no JS `Number` floats).
- [ ] Ledger postings flow exclusively through `LedgerEngineService` (`packages/ledger`), enforce `SUM(debits) === SUM(credits)`, include an `idempotencyKey`, and never `UPDATE` or `DELETE` posted `JournalEntry` / `JournalLine` rows.
- [ ] Telebirr, CBE, or partner bank webhook handlers verify signatures and timestamps before updating settlement state.
- [ ] Offline sync endpoints (`apps/pos-pwa`) enforce monotonic sequence numbers and cryptographic hash-chain validation.

### 4. Multi-Portal Frontend & Mobile UI
- [ ] UI components use `@ovds/ui` and `@ovds/design-tokens` (no hardcoded hex values or raw spacing overrides).
- [ ] TanStack Query cache keys are scoped by `portalId` and `tenantId`.
- [ ] Forms and API payloads validate against `@ovds/contracts` Zod schemas.

---

## Local Verification Evidence
```bash
node tools/scripts/sync-nx-tags.mjs --check
npx nx affected -t lint test build --base=origin/main
```
- [ ] All checks above pass locally.
