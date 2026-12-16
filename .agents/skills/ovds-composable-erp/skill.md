---
name: ovds-composable-erp
description: Architectural rules, code patterns, and invariants for building the OVDS Immutable Accounting Kernel, Composable Sector Plugins, Port-Routed NestJS Dynamic Modules, and React UI Shell inside an Nx Monorepo. Use whenever creating or modifying Prisma schemas, ledger posting logic, sector plugins, subscription guards, reverse-proxy routing, or frontend workspace slots.
---

# OVDS Composable ERP & Immutable Ledger Architecture

## 1. Core Architectural Invariants (Non-Negotiable)
1. **One Tenant = One Company Profile + One Primary Sector + Optional Composable Plugins**: Sectors compose via hooks and 1-to-1 extension tables; **never fork** the core ledger or create duplicate accounting tables per sector.
2. **Strict Double-Entry Immutability**: `JournalEntry` and `JournalLine` are append-only. Never generate `UPDATE` or `DELETE` endpoints or Prisma mutations on posted entries. Corrections occur strictly via reversal entries referencing `reverses_entry_id`.
3. **Cryptographic Hash Chaining**: Every posted `JournalEntry` must compute a SHA-256 hash chaining `tenant_id`, `sequence_number`, `total_debit`, `total_credit`, and `previous_entry_hash` (Genesis block = `sequence: 0`).
4. **Port-to-Sector Isolation**: Every tenant maps to a primary `assigned_app_port` (3002–3007 frontend / 4002–4007 API). Requests from a mismatched sector JWT must be rejected with `403 Sector Port Mismatch`.

---

## 2. Nx Monorepo Topology & Port Map

```text
packages/
kernel/          # Immutable double-entry engine, SHA-256 hash chain, RLS Prisma client, base CoA
subscription-gate/    # Tier entitlements, seat limits, Redis-cached SubscriptionGuard, useSubscription()
├── ui-shell/             # Shared <OvdsWorkspaceShell/>, Trial Balance, GL Explorer, Tax Filings, slot registry
└── plugins/              # Composable sector & compliance engines (NEVER fork kernel)
    ├── plugin-banking/       # IFRS 9 ECL, loan amortization, core banking sub-ledgers
    ├── plugin-gov/           # IPSAS accrual/cash-basis, fund accounting, encumbrance tracking
    ├── plugin-factory/       # IAS 2 inventory, BOM, WIP, standard vs. actual cost variances
    ├── plugin-ngo/           # Grant/donor restriction tracking, fund-balance rollforwards
    ├── plugin-construction/  # IFRS 15 percentage-of-completion, retention receivables, BOQ
    └── plugin-commercial/    # Retail POS, multi-warehouse COGS, Ethiopian MoR VAT (15%) & WHT (2%)
```

### Dedicated Application Port Directory

| App Name | Frontend Port | API Port | Role / Sector |
| :--- | :--- | :--- | :--- |
| `backend` | `3000` | `4000` | Tenant onboarding, billing, CoA seeding, plugin provisioning |
| `frontend` | `3001` | `4001` | Centralized SSO, JWT issuance, HTTP 302 port-routing directory |
| `banking` | `3002` | `4002` | Banking & Microfinance (`BANKING`) |
| `government` | `3003` | `4003` | Public Sector / IPSAS (`GOVERNMENT`) |
| `manufacturing` | `3004` | `4004` | Factory & Production (`FACTORY`) |
| `ngo` | `3005` | `4005` | Non-Governmental Organizations (`NGO`) |
| `construction` | `3006` | `4006` | Engineering & Construction (`CONSTRUCTION`) |
| `commercial` | `3007` | `4007` | Retail, Trade & Services (`COMMERCIAL`) |
| `compliance-portal` | `3008` | `4008` | External Auditors, **AABE**, and **MoR** read-only verification node |

---

## 3. Database & Prisma Rules (`packages/ovds-kernel`)

### A. Immutability & PostgreSQL Triggers
- Always include a database-level trigger migration preventing mutation on ledger tables:
  ```sql
  CREATE OR REPLACE FUNCTION prevent_ledger_mutation() RETURNS trigger AS \[ BEGIN RAISE EXCEPTION 'OVDS Ledger is immutable. Use reversal entries.'; END; \] LANGUAGE plpgsql;

  CREATE TRIGGER trg_immutable_journal_entries
  BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();
  ```

### B. 1-to-1 Polymorphic Sub-Ledger Extensions
Keep `JournalLine` clean with universal accounting fields (`id`, `journal_entry_id`, `tenant_id`, `account_id`, `debit`, `credit`, `currency`). Attach sector data via 1-to-1 extension models:
```prisma
model JournalLine {
  id                 String   @id @default(uuid())
  tenantId           String
  journalEntryId     String
  accountId          String
  debit              Decimal  @db.Decimal(19, 4)
  credit             Decimal  @db.Decimal(19, 4)
  currency           String   @default("ETB")

  // Composable 1-to-1 Sector Extensions
  constructionDetail ConstructionBoqDetail?
  commercialTax      CommercialMorTaxDetail?
  govEncumbrance     GovEncumbranceDetail?
  ngoGrantDetail     NgoGrantDetail?
}
```

### C. Prisma Tenant & Port Isolation Middleware
All database access must pass through the shared Prisma Client Extension that:
1. Sets `app.current_tenant_id` in PostgreSQL session variables for Row-Level Security (RLS).
2. Injects `where: { tenantId }` automatically on reads/writes.
3. Validates `requestPort === tenant.assignedAppPort` (except for `4000` Admin and `4008` Compliance Read-Only).

---

## 4. Backend Composition (`NestJS` Dynamic Modules & Hooks)

### A. App Bootstrap Pattern
Every sector API (`4002`–`4007`) registers `OvdsCoreModule` with its primary sector plugin plus any secondary tenant-enabled plugins (e.g., Construction + Payroll):
```typescript
// apps/construction-api/src/main.ts
async function bootstrap() {
  const app = await NestFactory.create(
    OvdsCoreModule.register({
      sector: SectorType.CONSTRUCTION,
      plugins: [ConstructionPluginModule, AabeComplianceModule],
      port: 4006,
    }),
  );
  await app.listen(4006);
}
```

### B. Implementing `OvdsPostingHook`
Plugins must never write directly to `journal_entries`. Instead, implement `OvdsPostingHook`:
```typescript
export interface OvdsPostingHook {
  beforeValidate?(payload: DraftJournalDto, ctx: TenantContext): Promise<DraftJournalDto>;
  enrichLines?(lines: EnrichedJournalLine[], ctx: TenantContext): Promise<EnrichedJournalLine[]>;
  afterCommit?(committedEntry: JournalEntry, tx: PrismaTransaction): Promise<void>;
}
```
- **Ethiopian Tax Example (`plugin-commercial`)**: In `beforeValidate`, calculate **MoR VAT (15%)** and **Withholding Tax (2%)**, append the tax payable/receivable `JournalLine` items with `CommercialMorTaxDetail` metadata, and return the balanced payload to `OvdsKernelService` for atomic SHA-256 hash-chained persistence.

### C. Subscription Guard (`packages/subscription-gate`)
- Global `SubscriptionGuard` reads `tenantId` and `subscriptionStatus` from Redis-cached JWT claims.
- If `subscriptionStatus === 'PAST_DUE' | 'EXPIRED'`, allow `GET` requests (financial reports, AABE XML/XBRL, MoR tax audits) and block `POST` ledger mutations with `402 Payment Required (Read-Only Audit Mode)`.

---

## 5. Frontend Composition (`packages/ui-shell`)

### A. Workspace Shell & Slot Injection
Never duplicate General Ledger, Trial Balance, or Journal Entry forms inside `apps/*`. Mount `<OvdsWorkspaceShell />` and inject sector widgets via slots:
```tsx
// apps/ngo/src/App.tsx
<OvdsWorkspaceShell
  sector="NGO"
  navigationSlots={[DonorGrantTrackerNav, FundRestrictionNav]}
  postingLineExtensions={NgoGrantCodeSelector}
  complianceStandard="IPSAS"
/>
```

### B. Subscription-Aware UI
Use `useSubscription()` from `packages/subscription-gate` to conditionally gate premium UI features (e.g., multi-currency consolidation, automated AABE XBRL generation) without altering underlying ledger routes.

---

## 6. Onboarding & Reverse-Proxy Flow Checklist
When modifying auth or routing:
1. **Register (`3000`)**: Validate TIN / AABE credentials -> Create `Tenant` -> Assign `assigned_app_port` -> Seed sector CoA -> Insert `sequence: 0` Genesis Ledger Entry.
2. **Auth Redirect (`3001`)**: Sign JWT `{ sub, tenantId, sector, enabledPlugins, targetPort, plan }` -> Issue `HTTP 302` to sector subdomain/port.
3. **Gateway Enforcement**: NGINX/Envoy routes `/api/*` to `4000–4008` and UI to `3000–3008`, enforcing `jwt.targetPort === upstreamPort`.
