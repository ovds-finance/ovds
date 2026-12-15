---
name: ovds-unified-platform
description: Single unified skill for OVDS — immutable accounting kernel + composable sector plugins (Banks, Government, Factories, NGOs, Construction, Commercial) on one Nx/React/NestJS/Prisma platform. Use for any accounting, ledger, sector, IFRS/IPSAS, AABE/MoR, or multi-tenant feature work; load the kernel section plus the relevant sector plugin section end-to-end endpoint.
---

# OVDS Unified Platform — One Kernel, Six Sector Plugins

This file replaces the former skill catalogue. Every domain skill that previously
lived in its own `SKILL.md` (accounting engine, AABE validation, reporting
standards, disaster fund, RBAC, API spec, database schema, NestJS backend,
UI/UX, infra) is absorbed here as either **kernel** (§2–§3, §7–§13) or a
**sector plugin** (§5–§6). Workflow-only skills (EGM, Replica, JetBrains,
Prisma reference, Kilocode tooling) are process tooling, not architecture —
they are indexed in §16 and never override this spec.

> **How an agent uses this file:** identify the sector(s) in the task, load
> §2–§4 (kernel + plugin contract) and the matching §5.x plugin, then §7–§14
> as needed. Never fork the kernel for a sector. A sector difference is a
> plugin registration, not a code branch in kernel services.

## 0. Reality check before building

- This repo's hard rules are in `AGENTS.md` (read it first; it wins on
  conflict). Stack today: Nx + pnpm, NestJS (`apps/backend`, `/api`:3000),
  React + Vite portals, React Native mobile, Prisma/**MySQL**.
- Several source prompts specified PostgreSQL. Treat PostgreSQL as a
  **deployment portability target**, not the current provider: all money
  types below (`Decimal(19,4)`, rates `Decimal(19,6)`) are provider-portable,
  but switching `provider` is a migration project (types, migrations, seed,
  e2e DB), never a one-line swap. Do not copy a PostgreSQL-only schema into
  `packages/database/prisma/schema.prisma`.
- Counts (models, enums, routes, modules) go stale — check source, never
  hard-code a number copied from another doc.

## 1. The operating-system model

Think of OVDS as an OS:

| Layer | Analogy | OVDS realisation |
|---|---|---|
| **Kernel (immutable)** | syscalls, scheduler, memory protection | `@ovds/core` (`ModuleApp`, `ModuleRegistry`, `ModuleBootstrap`, event bus), ledger engine, tenancy, RBAC/zones, decimal math, audit trail |
| **System services** | daemons | documents/transactions posting, banking core, recurring scheduler, PDF/export, reporting derivation, period close |
| **Sector plugins** | hot-swappable drivers/apps | one `ModuleApp` per sector profile (§5), registered via factory, enabled per tenant |
| **Compliance packs** | loadable rule sets | IFRS / IFRS for SMEs / IPSAS / ISA / AABE / MoR-VAT / ISO 20022 / UBL 2.1 validators + statement mappings (§6) |
| **Shells** | window managers | `apps/frontend`, `portal`, `ovds-mor`, `bank`, `auditor`, `developer`, `mobile` — thin, server-driven nav |

One tenant = one company profile with **one primary sector + optional
additional plugins** (e.g. a construction firm also runs payroll; an NGO runs
a commercial subsidiary). Sectors compose; they never fork.

Six sectors ship **simultaneously on the same kernel**:

1. **Banks & financial institutions** — §5.1
2. **Government agencies** — §5.2
3. **Large factories / manufacturing** — §5.3
4. **NGOs & development programmes** — §5.4
5. **Construction firms** — §5.5
6. **Commercial enterprises** (the akaunting.com-style reference sector) — §5.6

Different implementation styles, **exactly one architectural language**:
same `ModuleApp` contract, same posting pipeline, same event names, same
Decimal rules, same RBAC/zone vocabulary, same report derivation.

## 2. The kernel (never sector-forked)

### 2.1 Module system (`@ovds/core`)

- Every bounded context / sector plugin is a `ModuleApp`:
  `class {Name}ModuleApp extends ModuleApp` + factory `create{Name}Module()`;
  registry key = `name` in `super()`.
- **Never** `new XModuleApp()` in any `module-registrations.ts` — always the
  factory (per `AGENTS.md` §1; locate the current registration files in
  source before editing — paths move).
- `installType: 'core'` = always active; `'app'` = subscription-gated via
  `ModuleSubscriptionGuard` + `ModuleRegistry.isEntitled()`.
- Lifecycle: registration → topological `dependsOn` resolution → entitlement
  check → boot (jobs, caches, services) → event dispatch.
- Current `dependsOn` (verify in source before changing):
  accounting→settings,items · banking→accounting,settings · items→settings ·
  ledger→settings · purchases→items,settings,ledger ·
  sales→items,settings,ledger · reports→accounting,ledger ·
  compliance→settings,auth · hr→settings,ledger ·
  maintenance/maintaining/platform/security→settings,auth ·
  projects→settings,items · ovds→settings,ledger,sales,purchases ·
  auth/common/settings→(none). New sector plugins follow the same rule and
  declare deps explicitly.
- Each controller is declared in exactly one Nest `@Module` (ownership:
  `FiscalInvoiceController`→`SalesModule`, dashboards→`DashboardModule`,
  `AppController`→`AppModule`, `DocumentManagementController`→
  `DocumentManagementModule`). Do not wire orphaned modules
  (`OvdsCoreModule`, `ApiV1Module`, `AdminApiModule`, `AdminSetupModule`,
  `FiscalInvoiceModule` service-only).

### 2.2 Tenancy & identity

- Hybrid tenancy: `companyId` primary (most models), `tenantId` on a few,
  `TaxpayerTenant` for MoR/M2M sync. **Always scope queries by the
  authenticated tenant; never trust a client-supplied company/tenant id**
  (`TenantSubdomainMiddleware` strips untrusted `x-company-id`;
  `TenantContextInterceptor` binds context). A `\u200b$extends`/
  `AsyncLocalStorage` tenant filter is defence-in-depth, not a substitute
  for explicit `where: { companyId }` in services.
- Canonical roles come from `Role` const in `packages/shared/src/types/roles.ts`
  (Prisma `Role` enum is persistence-only — never use it for guards/routing).
  `@Roles(...)` uses string literals; hierarchy `ROLE_HIERARCHY` in
  `@ovds/shared`. Tenant-level job roles (OWNER/ACCOUNTANT/BOOKKEEPER/VIEWER
  in older prompts) are a **mapping onto** these canonical roles, not a
  second role system.
- Network zones (`ZoneIsolationGuard`, `@Zone(...)`): `OVDS` (app/taxpayer) ·
  `MOR` (MoR officers, compliance, auditors, security) · `M2M`
  (POS_SYNC_MACHINE, VERIFIED_POS_SYNC, DEVELOPER) · `UNKNOWN` (localhost/IP
  — passes; prod relies on Host headers + explicit `@Zone`).
- Guard order is fixed (`CustomThrottlerGuard` → `StatusCodeAbuseGuard` →
  `ZoneIsolationGuard` → `PermissionsGuard` → `ModuleSubscriptionGuard` →
  `RolesGuard`); rate limits only via `@Throttle(...)` from
  `apps/backend/src/common/throttle.decorator.ts`.

### 2.3 Immutable double-entry ledger (the kernel's center)

Non-negotiable invariants:

1. **Zero floating-point money.** Prisma `Decimal` (`@db.Decimal(19,4)`;
   rates `@db.Decimal(19,6)`) + `decimal.js` (`ROUND_HALF_UP`, precision 28)
   in TS. Never native `+ - * /` on money; never `Float` for money.
2. **Balanced posting.** Every `LedgerService.postEntry(tx, …)` asserts
   `Σdebits = Σcredits` in base currency, ≥2 lines, no negatives, no line
   with both debit and credit, non-zero total — else throw immediately.
3. **Append-only GL.** Posted `JournalEntry`/`LedgerLine` are never updated
   or deleted. Corrections = reversal entry (`isReversal`, `reversedId`,
   debits↔credits swapped) or credit note. Double-reversal is rejected;
   reversal-of-reversal is rejected.
4. **Documents ≠ transactions ≠ ledger.** Documents (invoice/bill: intent,
   lines, tax, status) post to the GL only on a state transition;
   transactions (income/expense/transfer) record cash/bank movement;
   reports aggregate `LedgerLine` only — never sum Document/Transaction rows.
5. **State-driven triggers** (kernel default; sector plugins may add lines
   via posting rules, §4, never replace these):
   - Invoice `DRAFT`: no GL impact. `SENT`: Dr AR / Cr revenue accounts +
     tax payable. Payment: Dr bank / Cr AR → `PARTIAL`/`PAID`.
   - Bill `DRAFT`: no GL impact. `RECEIVED`: Dr expense/asset + input-tax
     recoverable / Cr AP. Payment: Dr AP / Cr bank → `PARTIAL`/`PAID`.
   - `CANCELLED`: blocked if `amountPaid > 0`; reverses the posting entry.
   - Transfer: two linked transactions + one journal (Dr destination bank
     account / Cr source), FX difference to `FX_GAIN_LOSS` when currencies
     differ.
6. **Money carries context:** `currencyCode` + `currencyRate` on every
   document/transaction; postings convert to base currency once, at the
   posting boundary (`toBaseCurrency`), with system accounts resolved by
   `systemCode` (`AR`, `AP`, `SALES_TAX`, `PURCHASE_TAX`, `CASH`, …).
7. **Period & concurrency control:** posted periods lock (no back-dated
   postings into closed periods — reverse in open period instead);
   multi-table mutations run in `prisma.$transaction`; payment/document
   transitions are idempotent (safe retry keys, `pos-pwa` batch-ingest
   pattern: tenant from authenticated key, never body).
8. **Deterministic auditability:** every posting writes an immutable audit
   record (actor, tenant, zone, before/after, hash-chained where the
   existing audit-trail package provides it, IRN/digital signature per
   `ovds-core-identifiers`: TIN/Fayda, IRN/QR). Reports must be
   reproducible from ledger + rules version.

Kernel data contract (source of truth is
`packages/database/prisma/schema.prisma`; generated Zod in
`packages/contracts/src/prisma-zod` — extend, don't duplicate):
`Company` (tenant root, baseCurrency) · `Account` (code, type
ASSET/LIABILITY/EQUITY/INCOME/EXPENSE, `systemCode`, `isSystem`,
`@@unique([companyId, code])`) · `BankAccount` (1:1 ASSET account,
openingBalance) · `Contact` (CUSTOMER/VENDOR/BOTH, taxNumber) · `Item` +
`TaxRate` (NORMAL/INCLUSIVE/COMPOUND) · `Document`/`DocumentItem`/
`DocumentItemTax` (unified INVOICE/BILL) · `Transaction` ·
`JournalEntry`/`LedgerLine` · `RecurringSchedule`. Sector-private tables
 (§5) are 1:1 extensions or dimension-tagged rows — never parallel ledgers.

Shared math (`calculateLineItem`: inclusive extracted first, normal on base,
compound on base+taxes, all 4dp) is identical client/server so previews and
server recalculation agree to the 4th decimal. Server **always** recalculates
totals; client totals are never trusted.

### 2.4 Reporting derivation (kernel)

From `LedgerLine` grouped by account (normal balance: ASSET/EXPENSE =
Dr−Cr; LIABILITY/EQUITY/INCOME = Cr−Dr): Trial Balance (assert Dr=Cr),
Profit & Loss (date range), Balance Sheet (cumulative; equity += retained
earnings), Cash Flow, AR/AP aging (from **due date**, not creation date).
Sector statement mappings (§4) re-label/group these kernel balances — they
do not re-derive them.

### 2.5 Events, scheduling, documents-out

- Modular monolith, event-driven in-process (`@ovds/core` event bus / CQRS
  primitives); external transports (Redis/RabbitMQ/Kafka via gateway, §11)
  are adapters, not the architecture. Pipeline:
  `…INVOICE_CREATED → INVOICE_PAID → BANK_DEPOSITED → JOURNAL_POSTED →
  VAT_COMPUTED … → PERIOD_CLOSED → TAX_FILED`. Sector events namespace as
  `{sector}.{aggregate}.{past-tense}` (e.g. `construction.contract.progress-certified`)
  and carry `{ companyId, actorId, aggregateId, occurredAt }`.
- Recurring engine (kernel service, `@nestjs/schedule` cron): clones a
  template document to DRAFT (or auto-posts when the **sector plugin**
  allows auto-send), advances `nextRunDate` by frequency, respects
  `endDate`. Unlimited invoices/bills/employees is a subscription/entitlement
  question (`ModuleRegistry.isEntitled`), never a kernel code limit.
- PDF/export: deterministic server-side generation (pdfkit pattern);
  UBL 2.1 XML for e-invoices, ISO 20022 for payments (§6, §11).

## 3. Cross-cutting kernel services

- **HR/payroll** (`hr` ModuleApp): employees, payroll → GL via posting rule;
  sector plugins only add pay components (e.g. bank staff allowances,
  factory shift premiums, NGO top-ups).
- **Projects** (`projects` ModuleApp): the dimension substrate that
  construction (§5.5) and NGO (§5.4) plugins build on — budget vs actual,
  cost codes — still posting through the same ledger.
- **Settings/company config**: base currency, fiscal year, tax rates,
  chart-of-accounts seeds per sector (§4 seeds), feature flags.
- **Notifications/support/platform/security modules** as registered.

## 4. The plugin contract (standardized sector interface)

A sector plugin is a `ModuleApp` plus these registrations. If a feature
cannot be expressed this way, it belongs in the kernel discussion — not in a
sector fork.

```ts
interface SectorPlugin extends ModuleAppOptions {
  sector: 'bank' | 'government' | 'manufacturing' | 'ngo' | 'construction' | 'commercial';
  primaryFramework: 'IFRS' | 'IFRS_FOR_SMES' | 'IPSAS'; // + packs in §6
  chartOfAccountsSeed: SeedAccount[];        // system + sector accounts
  postingRules: PostingRule[];               // extra Dr/Cr lines on kernel triggers
  statementMapping: StatementMapping;        // kernel balances -> presented lines
  compliancePacks: string[];                 // §6 pack ids, versioned
  permissions: string[];                     // additive permission keys
  navGroups?: NavGroupSeed[];                // server-driven sidebar (§10)
  routes?: RouteHandleSeed[];                // inline|wizard|slider|modal
  eventSubscriptions?: string[];             // kernel events this plugin reacts to
  validators?: ComplianceValidator[];        // pre-posting / pre-filing checks
}
type PostingRule = { on: DocumentStatus | TransactionType | string; lines: (ctx) => JournalLineInput[] };
```

Rules:

- **Composition:** tenant enables `core` modules + its sector plugin(s);
  `dependsOn` resolves order; entitlement gates `'app'` plugins. Two sector
  plugins on one tenant must not both claim the same `systemCode` or trigger.
- **Versioning:** plugin declares `version` + kernel compatibility range;
  compliance packs are versioned independently (a directive change ships a
  pack update, not a kernel release).
- **No direct cross-sector imports:** plugins talk via kernel events and
  shared contracts (`packages/contracts`, `@ovds/shared`), enforced by Nx
  module boundaries (§12).
- **Hot-swappable** means enable/disable per tenant at runtime via registry
  + entitlement (§2.1) — not dynamic code loading. New sector = new factory
  registration in `module-registrations.ts` files (backend + each frontend and portal).

## 5. Sector plugins

Each plugin: framework · extra entities (extensions of §2.3, tenant-scoped) ·
distinctive postings · reports · integrations/actors · role overlay.
Kernel rules in §2 always apply underneath.

### 5.1 Banks & financial institutions

- **Framework:** Full IFRS (9 financial instruments/ECL, 7 disclosures;
  17 if insurance), NBE directives, Basel-style capital/liquidity reporting;
  ISO 20022 payments. AABE validation profile for listed banks.
- **Entities:** customer accounts over GL accounts (sub-ledger), loan &
  deposit products, collateral, ECL staging (Stage 1/2/3), treasury trades,
  branch/cost-centre dimensions.
- **Postings:** interest accrual (effective-interest), fee income, ECL
  allowance (Dr impairment / Cr allowance, IFRS 9), NPL provisioning,
  treasury FX revaluation (Dr/Cr FX_GAIN_LOSS), interbank settlement.
- **Reports:** regulatory returns from kernel balances + sub-ledgers:
  capital adequacy, liquidity coverage, loan-book aging/ECL coverage,
  IFRS statements via statement mapping.
- **Integrations:** `apps/bank` portal, ISO 20022 pain.001/pacs.008 via
  mTLS gateway (§11), Telebirr/bank channels, Fayda KYC.
- **Roles:** zone `MOR`/`M2M` for regulators/sync machines; BANK_LIAISON +
  finance roles from `@ovds/shared`.

### 5.2 Government agencies

- **Framework:** Accrual IPSAS (1 presentation, 23 non-exchange revenue,
  17 assets, 19 provisions), budget law, GFS-compatible classification;
  MoR/ERCA fiscal reporting; Disaster Fund = restricted trust per IPSAS 23.
- **Entities:** budget lines & commitment controls (multi-year), procurement
  lifecycle (plan→tender→contract→GRN→payment), asset register, revenue
  collection heads, restricted-fund ledger dimension.
- **Postings:** commitment reservation (memo → on contract: Dr commitment /
  Cr budget), non-exchange revenue accrual, grant/transfer recognition,
  restricted-fund receipts ring-fenced (never co-mingled in reporting).
- **Reports:** budget-execution vs appropriation, IPSAS statements,
  fund-balance statements per restriction, transparency dashboard
  (MoR/auditors read-only zone access).
- **Integrations:** `apps/ovds-mor`, MoR/ERCA, public-procurement actors (§11).
- **Roles:** MOR-zone roles (officers, compliance, auditors); maker–checker
  enforced by permissions on approval transitions.

### 5.3 Large factories / manufacturing

- **Framework:** Full IFRS (IAS 2 inventories, IAS 16 PPE, IAS 23 borrowing
  costs, IAS 36 impairment) or IFRS for SMEs where eligible.
- **Entities:** BOM/routing, work orders, WIP, finished-goods/raw-material
  warehouses, cost centres/machines, production lots.
- **Postings:** issue-to-production (Dr WIP / Cr raw materials), labour &
  overhead absorption (Dr WIP / Cr payroll-clearing, overhead — standard vs
  actual with variance accounts), completion (Dr FG / Cr WIP), depreciation
  (Dr production overhead / Cr accumulated depreciation), COGS on sale via
  the commercial invoice trigger.
- **Reports:** production-cost & variance analysis, inventory valuation,
  margin per product — all derived from ledger + inventory sub-ledger;
  never from sales totals.
- **Integrations:** items/inventory kernel module, supplier EDI/webhooks.

### 5.4 NGOs & development programmes

- **Framework:** IPSAS (23 non-exchange, restricted funds) or IFRS for SMEs
  for commercial arms; donor agreements are first-class constraints.
- **Entities:** donor, grant agreement (budget lines, period, restrictions),
  project dimension (mandatory on postings), in-kind contribution records.
- **Postings:** grant receipt deferred (Dr bank / Cr deferred grant income),
  release as eligible expenditure incurred (Dr deferred / Cr income),
  restricted expenditure flagged by project+donor dimensions, in-kind at
  fair value with matching expense.
- **Reports:** fund-balance & donor expenditure-vs-budget (per grant),
  statement of cash flows by fund; consolidation of restricted + unrestricted
  only at presentation level.
- **Roles:** programme managers get project-scoped permissions (dimension
  filters), finance keeps posting rights.

### 5.5 Construction firms

- **Framework:** IFRS 15 (over-time / percentage-of-completion), IAS 37
  onerous contracts; local retention/tax rules via packs.
- **Entities:** contract, BOQ, variation orders, progress certificates,
  retention & advance registers, subcontractor accounts — on the `projects`
  kernel dimension.
- **Postings:** advance received (Dr bank / Cr contract liability),
  certified progress (Dr contract asset/AR / Cr revenue per POC, costs via
  Dr contract-cost / Cr materials-payroll-labour), retention withheld
  (Dr retention receivable / Cr AR), defects-liability release.
- **Reports:** contract profitability (revenue − cost-to-date − cost-to-complete),
  WIP/contract-asset aging, retention schedule, project cash-flow.
- **Integrations:** progress-certificate documents reuse `Document` with
  sector line types; approvals via maker–checker permissions.

### 5.6 Commercial enterprises (reference sector)

- **Framework:** IFRS 15 revenue, IFRS 16 leases, IAS 2/16 as applicable —
  or IFRS for SMEs simplification pack (§6) for smaller entities.
- **Postings:** exactly the §2.3 default triggers (invoice/bill/payment/
  transfer) + recurring billing (§2.5), lease liability/ROU (IFRS 16),
  depreciation.
- **This is the ovds-style baseline:** unlimited invoices/bills/
  employees/entitlements, auto-scheduled recurring documents, expense
  tracking — expressed entirely through kernel services + this plugin's
  chart seed, tax rates (VAT), and nav/routes. Other sectors reuse it;
  they do not re-implement it.

## 6. Compliance packs (versioned rule sets, not code forks)

Packs register validators + statement mappings + disclosure checklists
against kernel balances. One tenant may hold several (e.g. IFRS + MoR VAT +
AABE for a listed bank).

| Pack | Governs | Checks (examples) |
|---|---|---|
| `ifrs-full` | Listed/large private entities | IAS 1/7 presentation, IFRS 9 ECL, IFRS 15 five-step, IFRS 16 leases, IFRS 10 consolidation, IFRS 13 fair value |
| `ifrs-smes` | Eligible SMEs | Simplified recognition/measurement subset of the above |
| `ipsas` | Government/NGO public sector | Accrual IPSAS 1/9/17/19/23, budget linkage, restricted funds |
| `isa-audit` | External auditors | ISA-planned procedures, long-form report, opinion (§5.2 roles, auditor portal, time-bound read-only engagement) |
| `aabe-listed` | AABE-listed entities | Directive 1096/2025 tiers, quarterly/annual validation cadence, XBRL filing validation, capital-market rules |
| `mor-vat-etax` | MoR/ERCA | VAT returns, e-invoice IRN/QR, UBL 2.1 payloads, filing lifecycle |
| `iso20022-payments` | Banks/payment actors | pain.001/pacs.008 shapes, PCI-DSS handling rules |
| `ubl21-einvoice` | E-invoicing actors | UBL 2.1 invoice/credit-note/waybill validation |

Validation runs pre-posting (hard fail) and pre-filing (report); pack
version stamps every produced statement/filing for reproducibility (§2.3.8).

## 7. Backend (NestJS) kernel rules

- Thin controllers → domain services (`LedgerService`, document/bill
  posting, banking, reversal, reporting, recurring — in `packages/ledger`,
  `packages/accounting` (`@ovds/accounting`, distinct from
  `@ovds/modules-accounting`), `packages/banking`); sector logic lives in
  its plugin's posting rules/validators, invoked by kernel services.
- Fixed middleware/guard/interceptor order per `AGENTS.md` §1 — never
  reorder casually; add sector behaviour via guards/interceptors registered
  once in `AppModule`, not per-controller copies.
- Security invariants (regression-guarded): pos-pwa sync auth + tenant from
  key; `VatController` owns `tax/vat/*` (portal calls
  `/tax/vat/dashboard`); prod/staging `INSTALL_SECRET` gates install;
  realtime `joinRoom` payload `{ room }`; oRPC `POST /rpc` JWT-guarded with
  non-admins pinned to token `companyId`.

## 8. Frontend kernel rules

- Thin apps, thick packages: features in `packages/features/*` (never import
  `@ovds/tax-engine` — backend-only), hooks only under `src/hooks/`,
  centralized ROUTES in `apps/frontend/src/app.tsx` with `RouteHandle`
  (`inline|wizard|slider|modal`); sector screens register routes/nav through
  the plugin (§4), nav is server-driven (`GET /nav/groups` →
  `useNavTree` → `useEnrichedNavTree`), guards `ProtectedRoute` + `ModuleGuard`.
- **ovds-style bookkeeping UX (all sectors):** dense scannable
  tables/grids (aligned amounts/dates/status), one primary CTA per view,
  secondary actions (PDF/print/share/email/delete) in a menu, side-panel
  favourites for high-frequency tasks, hover-preview/drawer for
  invoice/bill/transaction summaries, unmistakable status badges
  (partial/paid/overdue/linked/split), empty states + skeletons + inline
  form feedback. Line-item forms: `react-hook-form` `useFieldArray` +
  `useWatch` + shared-math live totals; TanStack Query mutations invalidate
  `['documents'], ['bank-accounts'], ['reports']` together. Status-driven
  action bars: DRAFT editable; posted = locked amounts, payment/void actions
  only. RTL/i18n via design-system tokens (`packages/design-system` is the
  token source of truth); Tailwind, accessible semantic markup, no motion
  that slows data entry. Sector shells reuse this shell (dual-rail sidebar
  pattern) — a bank officer and a factory accountant see the same language.

## 9. Mobile & offline

Mobile (`apps/mobile`) allows only `TAXPAYER`,
`GUEST_PENDING`; offline queue lives in the mobile services
layer (locate in source — `AGENTS.md` names the current file); `pos-pwa` ingest is the M2M
pattern for factory/construction site capture — same kernel posting path on
sync, tenant always from the authenticated key.

## 10. Integrations & actors (gateway-delimited)

13+ actor families (MoR, ERCA, banks, trade, justice, land, insurance,
AABE/ECMA, external auditors, e-commerce, telecom/Telebirr-M-Pesa, Fayda
national ID, transport/logistics, procurement) connect **only** through
contracts (`packages/contracts`, UBL 2.1 / ISO 20022 / REST+JSON) behind the
Nginx mTLS gateway (mTLS, OAuth2/JWT, rate limit, IP allowlist, protocol
translation, circuit breakers) — sector plugins consume adapters, never raw
external calls from kernel services. Realtime via socket.io with the
`{ room }` contract (§7).

## 11. Nx boundaries for the unified platform

Tags per `project.json`; enforce with `@nx/enforce-module-boundaries`:

| Source | May depend on |
|---|---|
| `scope:frontend`, `type:app/feature` | `scope:frontend`, `scope:shared` |
| `scope:backend`, `type:app/domain` | `scope:backend`, `scope:shared` |
| `scope:shared` (contracts, math, design tokens) | `scope:shared` only |
| `type:sector` plugins | kernel contracts/events + `scope:shared`; never another sector's internals, never frontend/backend apps |

Actual packages: `core` (kernel) · `modules/*`, `ledger`, `accounting`,
`banking`, `declaration`, `integration`, `audit-trail` (services) ·
`database` (data-access) · `shared`, `contracts`, `tax-engine`,
`design-system/tokens/ui`, `features` (shared/frontend). Dev-only tooling
(`codename-suite`, `ovds-mcp`) never enters production runtime.

## 12. Security baseline

OWASP ASVS-aligned: least-privilege RBAC + zones (§2.2), tenant pinning,
`INSTALL_SECRET`, mTLS gateway, encrypted secrets (never committed/logged),
upload/export/bulk/session abuse guards, audit-log immutability. Sector
plugins may only *add* permissions/validators — never relax a kernel guard.

## 13. Build order (phases)

1. **Kernel proof:** Decimal math + `LedgerService` balance assertions +
   tenant scoping + reversal rules, with tests (§14).
   Sector contract landed: `packages/core/src/kernel/sector-plugin.ts`
   (`SECTOR_IDS`, `SectorModuleApp`, `validateSectorDescriptor`,
   `SECTOR_DEFINITIONS` for all six sectors) + `sector-plugin.spec.ts`;
   bank/government/commercial templates added to
   `SectorConfigurationService` seed data.
   Posting-rule wiring landed: `SectorPostingService`
   (`packages/ledger/src/domain/sector-posting.service.ts`, exported by
   `LedgerModule`) runs sector validators, applies rules matching the
   trigger, resolves `systemCode → seed code → ChartOfAccount` per tenant
   (no migration — `ChartOfAccount` is tenant+code keyed), and posts
   base+sector entries through `LedgerEngineService` so the balance assert
   always applies. Ledger-side types are structural (`…Like`) so
   `@ovds/ledger` takes no `@ovds/core` dependency. Covered by
   `sector-posting.service.spec.ts` (real engine, fake Prisma boundary).
   Six sector `ModuleApp`s declared in
   `packages/core/src/kernel/sectors.ts` (`BankSectorModule` …
   `CommercialSectorModule` + `createXSectorModule()` factories +
   `createSectorModules()`), each with seed accounts, one balanced
   posting rule (no-op without `ctx.amount`), and a statement mapping;
   covered by `sectors.spec.ts`.
   Remaining: invoking `SectorPostingService` from document/bill posting
   flows — there are currently no `postJournalTransaction` callsites and
   sales/purchases services post via their own Prisma paths, so this needs
   a chosen flow (sales invoice posting is the Phase 2 candidate).
2. **Commercial reference sector** (§5.6): documents, banking, recurring,
   reports, PDF — the ovds baseline end-to-end.
3. **Sector vertical slices**, one plugin at a time, each: chart seed +
   posting rules + statement mapping + pack + nav/routes + tests:
   construction & NGO (project dimension) → manufacturing → government →
   banks (sub-ledgers, ISO 20022) → AABE listed profile.
4. **Hardening:** period lock, idempotency, audit hash-chain, gateway
   actors, offline sync — gated by §14 before any sector is "done".

## 14. Verification (run smallest covering checks; state failures honestly)

```sh
pnpm nx typecheck <app> && pnpm nx lint <app> && pnpm nx test <app>
pnpm nx run database:build   # after any schema change, then typecheck consumers
pnpm vitest run \
  apps/backend/src/route-registry.spec.ts \
  apps/pos-pwa/src/__tests__/sync-auth.spec.ts \
  apps/frontend/src/test/ci-ratchet.test.ts \
  apps/frontend/src/test/realtime-contract.test.ts \
  apps/mobile/src/services/__tests__/realtime.test.ts \
  apps/mobile/src/services/__tests__/endpoints.test.ts
```

Accounting invariant tests (repo runner is Vitest — older Jest snippets must
be ported, not pasted): line-item tax math (NORMAL/INCLUSIVE/COMPOUND to 4dp),
unbalanced/dual-sided/zero/negative rejection, invoice SENT base-currency
postings, overpayment block, bill RECEIVED/payment mirror, transfer balance,
double-reversal block, cancel-with-payments block, Trial Balance balanced,
Balance Sheet `Assets = Liabilities + Equity`, tenant-isolation negatives,
sector posting-rule cases (§5) per plugin. Tests exercise the real
implementation — no mocks duplicating logic under test.

## 15. Agent protocol for any new task

1. Read `AGENTS.md`, then §2–§4 here, then the task's §5 plugin(s) + packs (§6).
2. Express the feature as: kernel service change **or** plugin registration
   (seed / posting rule / mapping / validator / nav / routes) **or** pack
   update — choose the innermost that suffices; default to plugin/pack.
3. Register via factory in every touched `module-registrations.ts`; declare
   `dependsOn`; keep controllers single-owner; scope every query by tenant.
4. Run §14 checks covering what changed. Conventional commit style:
   `feat(sector-bank): …` etc.

## 16. Absorption map — where every old skill went

Domain skills are now sections above; workflow/reference skills remain
available under their existing paths and are subordinate to this spec.

| Former skill(s) | Absorbed into |
|---|---|
| `ovds-double-entry-engine`, `ovds-double-entry-engine`, accounting/audit/finance-health skills | §2.3–§2.5, §5.6, §13–§14 |
| `ovds-suite`, `ovds-fullstack-type-safe-monorepo`, `enterprise-multi-tenant-architect` | §1–§4, §11 |
| `ovds-database-schema`, `prisma-*` (reference) | §0, §2.3 data contract (schema file remains source of truth) |
| `ovds-nestjs-backend`, `secure-coding-stack` | §2.2, §7, §12 |
| `ovds-rbac` | §2.2 (canonical `Role`/`ROLE_HIERARCHY` win) |
| `ovds-aabe-validation`, `ovds-reporting-standards`, `ovds-disaster-fund` | §5.1–§5.2, §6 |
| `ovds-core-identifiers` | §2.3.8 |
| `ovds-api-spec`, `ovds-nginx-mtls`, `ovds-system-integration` | §10 |
| `ovds-3-ui-ux`, `ovds-ui-ux`, `ovds-ui-ux`, `impeccable*` | §8 |
| `ovds-docker-cicd`, `performance-optimization`, `offline-project-work`, `nx-monorepo-hygiene-and-balancer` | §9, §11–§14 (ops detail stays in those files) |
| `ovds-test-suite`, `accounting-audit*`, `auditor-management` | §6 `isa-audit`, §14 |
| `egm-*`, `replica-*`, `jetbrains-*`, `chart`, `icon-*`, `gh-issues`, `pr-track-v1`, `kilocode-merge-minimizer`, `book-to-skill`, `seed-skills`, `plan`, `kilo-config` | Workflow/tooling skills — unchanged, process only (§15 step 2 never overrides kernel rules) |
| Kiro steering/hooks (`route-driven-ui`, bundle hook) | §8 route handles; hook unchanged |

Canonical loader: `.kilo/skills/ovds-unified-platform/SKILL.md`.
