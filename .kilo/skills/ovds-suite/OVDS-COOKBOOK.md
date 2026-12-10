# OVDS End-to-End Feature Cookbook

Step-by-step execution playbooks for AI agents and engineers working across the **OVDS** Nx monorepo (`10` apps, `19` shared packages, `17` `ModuleApp` modules).

---

## Playbook 1: Adding a New `ModuleApp` (`packages/modules/<name>`)

Use this workflow when introducing a new vertical business module (e.g., `excise`, `customs`, `payroll-tax`).

### 1. Scaffold via CLI
```bash
node tools/scripts/scaffold-module-app.mjs <module-name> --type=app
# Use --type=core only if the module is mandatory for every tenant bootstrap
```

### 2. Register in Tag Registry & Sync
1. Add `<module-name>` to `APP_MODULES` (or `CORE_MODULES`) in `tools/scripts/sync-nx-tags.mjs`.
2. Run `node tools/scripts/sync-nx-tags.mjs`.
3. Verify `project.json` has `["type:module", "platform:server", "scope:module", "install:app"]`.

### 3. Wire into NestJS Host (`apps/backend`)
* Register the module inside `ModuleRegistry` in `apps/backend` (`port 3000`) so `ModuleBootstrap` resolves tenant activation flags from `@ovds/infra` before exposing routes.
* Apply `@UseGuards(JwtAuthGuard, TenantGuard)` on every controller.

### 4. Verify Boundaries
```bash
npx nx lint <module-name>
npx nx test <module-name>
```

---

## Playbook 2: Extending the ~11.2k-Line MySQL Prisma Schema (`packages/database`)

Never read the entire `schema.prisma` into agent context. Slice it first.

### 1. Inspect Existing Models via MCP or Grep
* Call `inspectPrismaModel({ modelPattern: "<ModelName>" })` from `packages/ovds-mcp`.
* Check existing tenant relations (`tenantId String @db.VarChar(36)`), audit timestamps (`createdAt`, `updatedAt`), and `Decimal(19, 4)` currency columns.

### 2. Edit `packages/database/prisma/schema.prisma`
* Use `@db.Decimal(19, 4)` for all ETB / foreign currency amounts—never `Float`.
* Add explicit `@@index([tenantId, createdAt])` on every tenant-scoped table (MySQL requires explicit indexes for foreign-key performance).
* Add `idempotencyKey String? @unique @db.VarChar(128)` on any table mutated by webhooks (`banking`), offline receipts (`pos-pwa`), or portal submissions.

### 3. Generate Client & Sync Zod Contracts
```bash
npx nx run database:migrate:dev -- --name add_<feature>_tables
npx nx run database:generate
npx nx run contracts:build
```

### 4. Verify Downstream Consumers
```bash
npx nx affected -t typecheck lint --base=main
```

---

## Playbook 3: Adding a Tax Calculation Rule (`packages/tax-engine`)

`packages/tax-engine` is a **pure, deterministic, server-only** library covering **VAT, WHT, TOT, PIT, BIT, and DRRF**.

### 1. Rules Checklist
* **Zero I/O:** Never import `@ovds/database`, Prisma, HTTP clients, or `Date.now()` inside `packages/tax-engine`. Pass effective filing dates and rate schedules explicitly as inputs.
* **Exact Arithmetic:** Compute in integer minor units (cents/santim) or fixed-precision decimal helpers; apply explicit half-up rounding only at the final line/invoice boundary.
* **Boundary Check:** Confirm `packages/tax-engine` is never imported by `frontend`, `portal`, `ovds-mor`, `bank`, `external-auditor`, `developer`, `mobile`, `public`, or `packages/features`.

### 2. Test Matrix
* Add unit tests covering:
  * Standard rate, zero-rated, and exempt transactions
  * Effective-date boundary transitions (old schedule vs. new `external-auditor`-approved schedule)
  * Rounding edge cases (`0.005` santim)
* Run `npx nx test tax-engine`.

---

## Playbook 4: Posting Double-Entry Journals (`packages/ledger`)

Every financial event (invoice issuance, tax assessment, Telebirr/CBE settlement, refund, or `pos-pwa` receipt batch) must post through `LedgerEngineService`.

### 1. Invariants
* **Zero-Sum Check:** `SUM(debits) === SUM(credits)` per currency before persistence.
* **Immutability:** Never `UPDATE` or `DELETE` posted journal rows. Corrections require a reversal entry referencing `reversesJournalId`.
* **Idempotency:** Pass a deterministic `idempotencyKey` (e.g., `receipt:${deviceId}:${sequenceNumber}` or `bank:${provider}:${providerTxId}`).

---

## Playbook 5: Adding a Portal UI Slice (`packages/features/<domain>`)

### 1. Contract-First Setup
1. Import request/response Zod schemas and inferred types from `@ovds/contracts`.
2. Define a portal-scoped TanStack Query key factory:
   ```ts
   export const featureKeys = {
     all: (portal: PortalId, tenantId: string) => [portal, tenantId, '<domain>'] as const,
     list: (portal: PortalId, tenantId: string, filters: unknown) =>
       [...featureKeys.all(portal, tenantId), 'list', filters] as const,
   };
   ```

### 2. Styling & Components
* Compose primitives from `@ovds/ui` and Tailwind utilities mapped to `@ovds/design-tokens` CSS variables (`var(--ovds-surface-*)`, `var(--ovds-text-*)`, `var(--ovds-brand-*)`).
* Never hardcode hex colors or raw pixel spacing.
* Never import server packages (`database`, `tax-engine`, `ledger`, `banking`, `shared-domains`).

### 3. Pre-Merge Verification
```bash
node tools/scripts/sync-nx-tags.mjs --check
npx nx affected -t lint test build --base=main
```
