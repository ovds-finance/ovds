# AGENTS.md — OVDS (Online Vat Declaration System)

Nx monorepo: NestJS backend, React frontends, React Native mobile, Prisma/MySQL. Architecture detail lives in `docs/ARCHITECTURE.md`; this file keeps only what an agent must not get wrong.

- Work from the workspace root (`C:\xampp\htdocs\ovds`); fix any hardcoded absolute path outside it instead of copying it.
- Prefer automation without confirmation unless blocked by missing info or an irreversible/destructive action. Use parallel tools for independent searches/calls.
- If you are in a git worktree, edit only that worktree — never the main checkout.

## 1. Hard rules

### Tooling
- Package manager is **pnpm only** (never npm/yarn/bun). Orchestration is Nx: `pnpm nx <target> <app>`.
- DB layer is Prisma only (`provider = "mysql"`). No TypeORM in new modules.
- Don't hard-code counts copied from audits (models, enums, routes, hooks, modules). They go stale; check the source instead.

### Backend (NestJS, `apps/backend`, prefix `/api`, port 3000)
- **Controller ownership:** each controller is declared in exactly one `@Module({ controllers: [...] })`. Known owners: `FiscalInvoiceController` → `SalesModule`; `DashboardController` + `DashboardWidgetsController` → `DashboardModule`; `AppController` → `AppModule`; `DocumentManagementController` → `DocumentManagementModule` (`OvdsFacadeModule` imports that module, it does not re-declare the controller).
- Middleware order (`main.ts`) — don't reorder casually: compression → `CookieParserMiddleware` → `SecurityHeadersMiddleware` → `SanitizeInputMiddleware` → `TenantSubdomainMiddleware` (strips untrusted `x-company-id`) → `CsrfProtectionMiddleware`.
- Guard order (`APP_GUARD`): `CustomThrottlerGuard` → `StatusCodeAbuseGuard` → `ZoneIsolationGuard` → `PermissionsGuard` → `ModuleSubscriptionGuard` → `RolesGuard`. Interceptors: `TaxSerializationInterceptor` → `TenantContextInterceptor`.
- Rate limits must use `@Throttle(...)` from `apps/backend/src/common/throttle.decorator.ts`, which delegates to `@nestjs/throttler` v6. A hand-rolled `SetMetadata('throttle_options', ...)` is silently inert (falls back to the global default). `CustomThrottlerGuard.shouldSkip` disables throttling under `NODE_ENV=development|test`; e2e re-enables via `THROTTLE_FORCE_ENABLED=true`.

### Modules (`packages/modules/*`, composed by `@ovds/core`)
- Every bounded context is a `ModuleApp`: class `{Name}ModuleApp` + factory `create{Name}Module()`, registry key = the `name` in `super()`.
- **Never** `new XModuleApp()` in `module-registrations.ts` — always the factory. Same rule in the backend (`apps/backend/src/core/module-registrations.ts`) and every frontend (`src/lib/module-registrations.ts`).
- Do not re-introduce removed aliases (`BankingModule`, `InvoicesModule`, `OvdsModuleProvider`, `maintenanceModule` singleton, …).
- `installType: 'core'` = always active; `'app'` = subscription-gated via `ModuleSubscriptionGuard` + `ModuleRegistry.isEntitled()`.
- Dependencies (`dependsOn`): accounting→settings,items · banking→accounting,settings · items→settings · ledger→settings · purchases→items,settings,ledger · sales→items,settings,ledger · reports→accounting,ledger · compliance→settings,auth · hr→settings,ledger · maintenance/maintaining/platform/security→settings,auth · projects→settings,items · ovds→settings,ledger,sales,purchases · auth/common/settings→(none).

### Frontend (React + Vite)
- Hooks (`use*.ts(x)`) live **only** under `src/hooks/` — never `src/useXxx.ts`.
- `apps/frontend` routing is a centralized ROUTES array in `app.tsx` (~430 routes), not `ModuleApp.routes()` (except VAT country modules lazy-loaded at `/tax/vat/:countryCode/*`).
- Sidebar nav is server-driven: `GET /nav/groups?companyId=` → `useNavTree` → `useEnrichedNavTree` (injects active-module items). Route layout via `RouteHandle` (`inline` | `wizard` | `slider` | `modal`).
- Guards: `ProtectedRoute` (RBAC) + `ModuleGuard` (entitlement), both on the route element. RBAC helpers (`can`, `canAny`, `is`, `canAccessRoute`, …) come from `@ovds/shared`.

### Security invariants (regression-guarded — see §5)
1. **pos-pwa sync:** `POST /sync/batch-ingest` requires `M2mApiKeyGuard` + `sync:write`; `tenantId` always comes from the authenticated key, never the request body.
2. **VAT routes:** `VatController` owns all `tax/vat/*`; `TaxController` must not duplicate them. `GET /tax/vat/dashboard` must allow `TAXPAYER`/`VERIFIED_TAXPAYER`; portal hook calls `/tax/vat/dashboard`, never `/vat/dashboard`.
3. **Install:** production/staging must set `INSTALL_SECRET`; `POST /install/setup` checks it before creating the SUPERADMIN.
4. **Realtime:** every `socket.emit('joinRoom', ...)` uses `{ room: '<name>' }` — a bare string is silently dropped. Mobile `realtime.ts` uses a top-level ESM `socket.io-client` import, not a `require()` stub; call `connectRealtime(token, userId)` after login.
5. **oRPC:** `POST /rpc` is always JWT-guarded; non-admins are pinned to their token `companyId` (client: `apps/frontend/src/lib/orpc.ts`).

### RBAC & tenancy
- Canonical roles: `Role` const in `packages/shared/src/types/roles.ts` (Prisma `Role` enum mirrors it for persistence only). **Never** use the Prisma enum for app-level routing/guards. `@Roles(...)` uses string literals matching those keys; hierarchy `SPURADMIN > SUPERADMIN > ADMIN > … > GUEST_PENDING_VERIFICATION` is `ROLE_HIERARCHY` in `@ovds/shared`.
- Tenancy is hybrid: `companyId` on most models (primary), `tenantId` on a few, `TenantModule`/`CompanyModule` for enablement, `TaxpayerTenant` for MoR/M2M sync. Always scope queries by tenant; never trust a client-supplied company/tenant id.
- Network zones (`ZoneIsolationGuard`, `@Zone(...)`): `OVDS` (taxpayer/app roles) · `MOR` (MOR_COLLECTOR/OFFICER, COMPLIANCE, auditors, SECURITY…) · `M2M` (POS_SYNC_MACHINE, VERIFIED_POS_SYNC, DEVELOPER) · `UNKNOWN` (localhost/IPs — guard passes; in prod rely on Host headers + explicit `@Zone`).
- Mobile allows only `TAXPAYER`, `VERIFIED_TAXPAYER`, `GUEST_PENDING_VERIFICATION` (others → `WrongRoleScreen`). Offline queue: `apps/mobile/src/services/offlineQueue.ts`. TOT deep link `ovds://tot/filing` → `GET/POST /tax/tot/filings`, `POST /tax/tot/filings/:id/submit`.

### Mobile env (`.env` in `apps/mobile/`)

| Variable | Android emulator | iOS simulator |
|---|---|---|
| `API_URL` | `http://10.0.2.2:3000` | `http://localhost:3000` |
| `WS_URL` | `ws://10.0.2.2:3000` | `ws://localhost:3000` |
| `APP_ENV` | `development` \| `staging` \| `production` | same |

Android emulator reaches the host only via `10.0.2.2`; `localhost` there fails.

## 2. Repository map

### Apps (`apps/`)

| App | What | Port |
|---|---|---|
| `backend` | NestJS API (`/api`) | 3000 |
| `frontend` | Main SPA | 5174 |
| `portal` | Taxpayer self-service | 4200 |
| `ovds-mor` | MoR officer dashboard | 4201 |
| `bank` | Bank integration portal | 4202 |
| `external-auditor` | Auditor admin panel | 4203 |
| `developer` | Developer portal (OIDC `developer`, invite-only, `DEVELOPER`) | 4204 |
| `pos-pwa` | Offline-sync service (`SYNC_MODE=worker` for Redis transport) | 3002 |
| `ovds-sync` | Offline sync processor | see `project.json` |
| `public` | Public marketing site | see `project.json` |
| `mobile` | React Native (iOS/Android) | Metro |

### Packages (`packages/`)

| Package | Role |
|---|---|
| `core` (`@ovds/core`) | `ModuleRegistry`, `ModuleBootstrap`, `ModuleApp`, event bus, CQRS primitives |
| `modules/` | The 20 `ModuleApp`s (accounting, auth, banking, common, compliance, hr, items, ledger, maintaining, maintenance, ovds, platform, projects, purchases, reports, sales, security, settings, support, tax) |
| `database` | Prisma schema + migrations; zod types generated to `packages/contracts/src/prisma-zod` |
| `shared` | Types, RBAC constants; re-exports core/tax-engine/ledger |
| `ui` / `design-system` / `design-tokens` | Design system (design-system is token source of truth) |
| `tax-engine` | Pure tax computation — **backend-only, never import from frontend/features** |
| `contracts` | Generated zod schemas, router types |
| `features` | React UI feature packages (no `@ovds/tax-engine`) |
| `ledger`, `banking`, `declaration`, `integration`, `audit-trail` | Domain engines (ledger exports `LedgerEngineService` + `PRISMA_CLIENT`) |
| `accounting` (`@ovds/accounting`) | Standalone accounting library — **not** `@ovds/modules-accounting` |
| `shared-domains` (`@ovds/infra`) | Tenant sharding, auth strategies, guards/interceptors, crypto |
| `codename-suite`, `ovds-mcp` | Dev tooling only — never imported by production runtime |

Backend `AppModule` imports the feature modules (Auth, Settings, Sales, Purchases, Banking, Items, Hr, Crm, Compliance, Eims, Tax, Accounting, Ledger, Platform, Security, Notifications, OvdsFacade, …); don't duplicate a controller when adding one. Orphaned (do not wire up / don't copy): `OvdsCoreModule`, `ApiV1Module`, `AdminApiModule`, `AdminSetupModule`, `FiscalInvoiceModule` (service only).

## 3. Commands

```sh
# Dev (single app, or everything)
pnpm nx serve backend            # 3000
pnpm nx serve frontend           # 5173 (portal 4200, ovds-mor 4201, bank 4202, external-auditor 4203, developer 4204, pos-pwa 3002)
pnpm nx start mobile             # Metro; run-android (10.0.2.2) / run-ios (localhost)
pnpm nx run-many --target=serve --all --parallel

# Checks (all apps, or one: pnpm nx <target> <app>)
pnpm nx run-many --target=typecheck --all
pnpm nx run-many --target=lint --all
pnpm nx run-many --target=build --all --parallel=8

# Prisma (build client before app builds)
pnpm nx run database:build
pnpm prisma generate --schema=packages/database/prisma/schema.prisma
pnpm nx run database:migrate:dev   # or :prod; db:push for quick dev sync; database:seed; database:studio

# Tests
pnpm nx test backend               # or frontend/portal/…
pnpm nx run-many --target=test --all
pnpm e2e                           # = nx run-many --target=e2e --all

# Mobile release
pnpm nx build-android mobile --variant=release
pnpm nx build-ios mobile --configuration=Release
```

Backend e2e split (`apps/backend/test/`): in-process Nest + supertest specs via `pnpm nx e2e backend` (`vitest.config.e2e.ts`, needs reachable MySQL — default `mysql://root@127.0.0.1:3306/usc`, override `PRISMA_DATABASE_URL`); API-level Playwright specs via `pnpm exec playwright test --config=apps/backend/playwright.config.ts` (needs running backend + seed; `OVDS_TEST_PASS` ≥6 chars mandatory; `PLAYWRIGHT_BASE_URL` defaults to `http://localhost:3000`).

Offline work (external APIs unreachable, sync queues touched): follow `.agents/skills/offline-project-work/SKILL.md`; prefer local binaries (`./node_modules/.bin/nx`) and caches over network commands.

## 4. Validation before saying done

Run the smallest checks that cover what you touched; fix failures you introduced, or state exactly what still fails / couldn't run.

```sh
pnpm nx typecheck <app> && pnpm nx lint <app> && pnpm nx test <app>
```

After Prisma schema changes: `pnpm nx run database:build`, then typecheck consumers. After moving files/imports: lint the touched app. Never claim green without running it.

## 5. Regression ratchet (run after significant backend/client changes)

```sh
pnpm vitest run \
  apps/backend/src/route-registry.spec.ts \
  apps/pos-pwa/src/__tests__/sync-auth.spec.ts \
  apps/frontend/src/test/ci-ratchet.test.ts \
  apps/frontend/src/test/realtime-contract.test.ts \
  apps/mobile/src/services/__tests__/realtime.test.ts \
  apps/mobile/src/services/__tests__/endpoints.test.ts
```

Covers: duplicate-route/VAT ownership, pos-pwa tenant isolation, all resolved audit invariants (upload/export/bulk/session/zone, throttle decorator, EventEmitter catalog), `joinRoom` payload contract, mobile endpoint paths. If you touch any §1 security invariant, these must pass.

## 6. Code style

- Prefer `const`, early returns over `else`, avoid `try/catch` unless handling/rethrowing/logging — never an empty `catch`.
- No `any`; rely on inference; avoid unnecessary destructuring (`obj.a` over `const { a } = obj`); use `array.at(-1)` not `array[array.length - 1]`; `ref == null` for null-or-undefined.
- Single-word names by default (`err`, `cfg`, `opts`, `dir`, `child`); multi-word only when genuinely ambiguous. Keep things in one function unless reusable.
- Tests exercise the real implementation — no mocks duplicating logic under test; add/update tests for changed code.
- Commits/PRs: conventional `type(scope): summary` (feat|fix|docs|chore|refactor|test). Markdown tables: compact, unpadded cells (padding rewrites whole tables).

## 7. Known debt & doc pointers

- `PrismaService` is also declared locally in Hr/Ledger/Settings/Install/Platform modules beside the global `PrismaModule` — divergent instances; prefer the global one in new code.
- Guard duplication across the orphaned entry-point modules above (§2) — don't add new `APP_GUARD` registrations there.
- Docs: `docs/ARCHITECTURE.md` (canonical), `docs/COMPANIES-MODULES.md`, `docs/MODULES-BLUEPRINT.md`, `docs/TESTING_CHECKLIST.md`. Verify a doc exists before citing it — several older hybrid docs were removed.

---
name: akaunting-ui-ux
description: Design and build clean, bookkeeping-focused UI/UX inspired by Akaunting with clear financial hierarchy, scannable tables/grids, side-panel favorites, and predictable invoice/transaction workflows.
---

# Akaunting-Style UI/UX Skill

## Layout & Navigation
- Use a structured sidebar with quick access/favorites for high-frequency accounting tasks.
- Prefer dense, scannable tables or responsive grids with clear alignment for amounts, dates, statuses, and actions.
- Keep one primary call-to-action per view and tuck secondary record actions (PDF, print, share, email, delete) into a clean menu.

## Financial & Workflow UX
- Support hover previews or quick summary drawers for invoices, bills, and transactions without forcing full page reloads.
- Make status badges, partial payments, linked/split transactions, and parent-child categories unmistakable.
- Include clear empty states, loading skeletons, and inline form feedback before submitting financial records.

## Stack & Polish
- Build responsive, accessible components using Tailwind CSS and clean semantic markup.
- Avoid decorative clutter or unnecessary motion that slows down data entry and review.

To give your AI agent the exact domain knowledge and architectural rules it needs to build an Akaunting-style accounting system in an Nx monorepo (React, NestJS, Prisma), you should create a dedicated System Prompt / Agent Skill File (e.g., SKILL.md or .cursorrules / CLAUDE.md).
Below is a structured, production-ready skill specification covering the core accounting logic, Prisma database schema rules, NestJS service invariants, React UI patterns, and Nx workspace boundaries.

1. Core Accounting Logic & Domain Rules (Akaunting Model)

Instruct the agent to strictly enforce double-entry bookkeeping principles alongside Akaunting’s simplified operational layer (Documents, Transactions, and Ledger Entries).
• Double-Entry Invariant: Every financial event must generate a balanced JournalEntry where \(\sum \text{Debits} = \sum \text{Credits}\). Never allow single-sided balance updates.
• Multi-Tenancy (Company Isolation): Every single table (except User and Company) must include a companyId foreign key. All Prisma queries must enforce tenant scoping.
• Immutable Ledger: Posted journal entries and finalized transactions cannot be edited or deleted. Corrections must be made via reversing entries or credit notes.
• Document vs. Transaction Separation:
	• Documents (Invoice, Bill): Track commercial intent, line items, taxes, and payment status (DRAFT, SENT, PARTIAL, PAID, OVERDUE, CANCELLED). Creating a DRAFT does not hit the general ledger. Moving to SENT/RECEIVED posts to Accounts Receivable (AR) or Accounts Payable (AP).
	• Transactions (Income, Expense, Transfer): Track actual cash/bank movement against a BankAccount. Recording a payment against an Invoice creates a Transaction, reduces AR, and increases Cash.
• Precision & Currency: Never use floating-point numbers (Float) for money. Use Decimal(19, 4) in Prisma and decimal.js in NestJS/React. Store currencyCode and currencyRate (exchange rate to the company's base currency) on every document and transaction.

2. Prisma Data Model Blueprint

Give the agent these core entity relationships to build inside packages/backend/prisma:
• Chart of Accounts (Account): Categorized by AccountType (ASSET, LIABILITY, EQUITY, INCOME, EXPENSE). Includes code (e.g., 1000, 4000), name, and isSystem (protects core accounts like AR, AP, and Retained Earnings from deletion).
• Banking (BankAccount): Linked 1-to-1 with an ASSET account in the Chart of Accounts. Tracks openingBalance, currencyCode, and isActive.
• Contacts (Contact): Unified table for CUSTOMER and VENDOR (or BOTH), storing billing details, tax number, and default currency.
• Items & Taxes (Item, TaxRate): Reusable products/services with default sale/purchase prices and compound/inclusive/exclusive tax rules.
• Documents (Document, DocumentItem, DocumentItemTax): Unified model for Invoices (type: INVOICE) and Bills (type: BILL).
• Transactions (Transaction): Links BankAccount, optional Document, Contact, and Category (mapped to an INCOME or EXPENSE account).
• General Ledger (JournalEntry, LedgerLine): The source of truth for financial reports (Trial Balance, P&L, Balance Sheet).

3. Nx Monorepo Architecture & Boundaries

Define clear boundaries so the agent generates clean, modular code across the workspace:
• packages/shared/types (or contracts): Shared TypeScript interfaces, Zod validation schemas, and accounting enums (DocumentStatus, AccountType, TaxType).
• packages/shared/math: Pure TypeScript utility functions using decimal.js for tax calculations, line-item totals, currency conversion, and balance assertions.
• packages/backend/prisma: Prisma schema, migrations, seeders (default Chart of Accounts), and a tenant-scoped PrismaService.
• packages/accounting: Core NestJS domain services (LedgerService, DocumentPostingService, ReconciliationService, ReportingService).
• apps/api (NestJS): Thin REST/GraphQL controllers, DTO validation, RBAC guards, and Swagger decorators.
• apps/web (React): Feature-based folders (features/invoices, features/banking, features/reports) using TanStack Query, React Hook Form + Zod, and shared types.

4. Ready-to-Use Agent Skill File (ACCOUNTING_SKILL.md)

You can copy and paste this directly into your AI coding agent's instructions or skill directory:
markdown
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
- **Nx Structure:** Place shared DTOs/Zod schemas in `packages/shared/contracts`, financial calculation helpers in `packages/shared/math`, database access in `packages/backend/prisma`, and domain business logic in `packages/backend/accounting`.
- **NestJS Transactions:** Wrap all multi-table mutations (e.g., creating a Transaction + updating Invoice balance + posting LedgerLines) inside `prisma.$transaction(async (tx) => { ... })`.
- **React Forms:** Build dynamic line-item forms (Invoices/Bills) using `useFieldArray` from `react-hook-form`. Calculate live subtotals, discounts, and taxes on the client using `packages/shared/math`, and always recalculate/verify on the NestJS backend before persisting.
- **Reports:** Derive Profit & Loss, Balance Sheet, and Trial Balance strictly by aggregating `LedgerLine` records grouped by `Account` and `AccountType` over a date range—never by summing `Invoice` or `Transaction` tables directly.
Use code with caution.

5. Recommended Build Order for the Agent

When prompting the agent to start coding, break the execution into these sequential phases:
1. Phase 1 (Foundation): Generate the Prisma schema, multi-tenant middleware/extension, and a default Chart of Accounts seeder.
2. Phase 2 (Core Engine): Build packages/shared/math (tax & total calculators) and NestJS LedgerService with unit tests verifying debit/credit balance assertions.
3. Phase 3 (Documents & Banking): Implement Contacts, Items, TaxRates, BankAccounts, Invoices, Bills, and Transaction payment allocation.
4. Phase 4 (Reporting & Dashboards): Build SQL/Prisma aggregations on LedgerLine for Cash Flow, Trial Balance, Profit & Loss, and Balance Sheet.
Here is the complete technical implementation package for your AI coding agent, covering the Prisma Schema, Shared Decimal Math Library, NestJS Core Accounting Services, and React Invoice Builder patterns.

1. Complete Prisma Schema (packages/backend/prisma/schema.prisma)

This schema implements multi-tenant isolation, Decimal(19, 4) monetary precision, unified Documents (Invoices/Bills), Banking Transactions, and an immutable Double-Entry General Ledger.
prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ==========================================
// ENUMS
// ==========================================

enum AccountType {
  ASSET
  LIABILITY
  EQUITY
  INCOME
  EXPENSE
}

enum ContactType {
  CUSTOMER
  VENDOR
  BOTH
}

enum DocumentType {
  INVOICE
  BILL
}

enum DocumentStatus {
  DRAFT
  SENT
  RECEIVED
  PARTIAL
  PAID
  OVERDUE
  CANCELLED
}

enum TransactionType {
  INCOME
  EXPENSE
  TRANSFER
}

enum TaxType {
  NORMAL      // Added on top of line subtotal
  INCLUSIVE   // Extracted from line price
  COMPOUND    // Calculated after normal taxes
}

// ==========================================
// MULTI-TENANCY & AUTH
// ==========================================

model Company {
  id           String   @id @default(uuid())
  name         String
  taxNumber    String?
  baseCurrency String   @default("USD")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  accounts       Account[]
  bankAccounts   BankAccount[]
  contacts       Contact[]
  items          Item[]
  taxRates       TaxRate[]
  documents      Document[]
  transactions   Transaction[]
  journalEntries JournalEntry[]
}

// ==========================================
// CHART OF ACCOUNTS & BANKING
// ==========================================

model Account {
  id          String      @id @default(uuid())
  companyId   String
  company     Company     @relation(fields: [companyId], references: [id], onDelete: Cascade)
  code        String
  name        String
  type        AccountType
  isSystem    Boolean     @default(false) // Protects AR, AP, Retained Earnings, Tax Payable
  systemCode  String?     // e.g., "AR", "AP", "SALES_TAX", "PURCHASE_TAX", "RETAINED_EARNINGS"
  isActive    Boolean     @default(true)
  createdAt   DateTime    @default(now())

  bankAccount BankAccount?
  ledgerLines LedgerLine[]
  itemsSale   Item[]       @relation("ItemSaleAccount")
  itemsBuy    Item[]       @relation("ItemPurchaseAccount")

  @@unique([companyId, code])
  @@index([companyId, systemCode])
}

model BankAccount {
  id             String   @id @default(uuid())
  companyId      String
  company        Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  accountId      String   @unique // 1-to-1 link to Chart of Accounts (ASSET)
  account        Account  @relation(fields: [accountId], references: [id])
  name           String
  accountNumber  String?
  bankName       String?
  currencyCode   String   @default("USD")
  openingBalance Decimal  @default(0) @db.Decimal(19, 4)
  isActive       Boolean  @default(true)
  createdAt      DateTime @default(now())

  transactions   Transaction[]
}

// ==========================================
// CONTACTS, ITEMS & TAXES
// ==========================================

model Contact {
  id           String      @id @default(uuid())
  companyId    String
  company      Company     @relation(fields: [companyId], references: [id], onDelete: Cascade)
  type         ContactType
  name         String
  email        String?
  phone        String?
  taxNumber    String?
  currencyCode String      @default("USD")
  address      String?
  createdAt    DateTime    @default(now())

  documents    Document[]
  transactions Transaction[]

  @@index([companyId, type])
}

model TaxRate {
  id        String   @id @default(uuid())
  companyId String
  company   Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  name      String   // e.g., "VAT 15%"
  rate      Decimal  @db.Decimal(8, 4) // e.g., 15.0000
  type      TaxType  @default(NORMAL)
  isActive  Boolean  @default(true)

  documentItemTaxes DocumentItemTax[]
}

model Item {
  id                String   @id @default(uuid())
  companyId         String
  company           Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  name              String
  sku               String?
  description       String?
  salePrice         Decimal  @default(0) @db.Decimal(19, 4)
  purchasePrice     Decimal  @default(0) @db.Decimal(19, 4)
  saleAccountId     String?
  saleAccount       Account? @relation("ItemSaleAccount", fields: [saleAccountId], references: [id])
  purchaseAccountId String?
  purchaseAccount   Account? @relation("ItemPurchaseAccount", fields: [purchaseAccountId], references: [id])

  documentItems     DocumentItem[]
}

// ==========================================
// DOCUMENTS (INVOICES & BILLS)
// ==========================================

model Document {
  id             String         @id @default(uuid())
  companyId      String
  company        Company        @relation(fields: [companyId], references: [id], onDelete: Cascade)
  type           DocumentType
  documentNumber String         // e.g., "INV-0001" or "BILL-0001"
  status         DocumentStatus @default(DRAFT)
  contactId      String
  contact        Contact        @relation(fields: [contactId], references: [id])
  issueDate      DateTime
  dueDate        DateTime
  currencyCode   String         @default("USD")
  currencyRate   Decimal        @default(1) @db.Decimal(19, 6)
  subtotal       Decimal        @db.Decimal(19, 4)
  discountTotal  Decimal        @default(0) @db.Decimal(19, 4)
  taxTotal       Decimal        @default(0) @db.Decimal(19, 4)
  totalAmount    Decimal        @db.Decimal(19, 4)
  amountPaid     Decimal        @default(0) @db.Decimal(19, 4)
  notes          String?
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt

  items          DocumentItem[]
  transactions   Transaction[]
  journalEntries JournalEntry[]

  @@unique([companyId, type, documentNumber])
  @@index([companyId, type, status])
}

model DocumentItem {
  id          String   @id @default(uuid())
  documentId  String
  document    Document @relation(fields: [documentId], references: [id], onDelete: Cascade)
  itemId      String?
  item        Item?    @relation(fields: [itemId], references: [id])
  accountId   String   // Income account for Invoices, Expense account for Bills
  name        String
  description String?
  quantity    Decimal  @db.Decimal(19, 4)
  unitPrice   Decimal  @db.Decimal(19, 4)
  discount    Decimal  @default(0) @db.Decimal(19, 4)
  taxAmount   Decimal  @default(0) @db.Decimal(19, 4)
  lineTotal   Decimal  @db.Decimal(19, 4)

  taxes       DocumentItemTax[]
}

model DocumentItemTax {
  id             String       @id @default(uuid())
  documentItemId String
  documentItem   DocumentItem @relation(fields: [documentItemId], references: [id], onDelete: Cascade)
  taxRateId      String
  taxRate        TaxRate      @relation(fields: [taxRateId], references: [id])
  name           String
  amount         Decimal      @db.Decimal(19, 4)
}

// ==========================================
// CASH & BANK TRANSACTIONS
// ==========================================

model Transaction {
  id            String          @id @default(uuid())
  companyId     String
  company       Company         @relation(fields: [companyId], references: [id], onDelete: Cascade)
  type          TransactionType
  bankAccountId String
  bankAccount   BankAccount     @relation(fields: [bankAccountId], references: [id])
  documentId    String?
  document      Document?       @relation(fields: [documentId], references: [id])
  contactId     String?
  contact       Contact?        @relation(fields: [contactId], references: [id])
  paidAt        DateTime
  amount        Decimal         @db.Decimal(19, 4)
  currencyCode  String          @default("USD")
  currencyRate  Decimal         @default(1) @db.Decimal(19, 6)
  reference     String?
  description   String?
  createdAt     DateTime        @default(now())

  journalEntries JournalEntry[]

  @@index([companyId, paidAt])
}

// ==========================================
// DOUBLE-ENTRY GENERAL LEDGER (IMMUTABLE)
// ==========================================

model JournalEntry {
  id            String       @id @default(uuid())
  companyId     String
  company       Company      @relation(fields: [companyId], references: [id], onDelete: Cascade)
  date          DateTime
  description   String
  reference     String?
  documentId    String?
  document      Document?    @relation(fields: [documentId], references: [id])
  transactionId String?
  transaction   Transaction? @relation(fields: [transactionId], references: [id])
  isReversal    Boolean      @default(false)
  reversedId    String?      // Points to original JournalEntry if voided
  createdAt     DateTime     @default(now())

  lines         LedgerLine[]

  @@index([companyId, date])
}

model LedgerLine {
  id             String       @id @default(uuid())
  journalEntryId String
  journalEntry   JournalEntry @relation(fields: [journalEntryId], references: [id], onDelete: Cascade)
  accountId      String
  account        Account      @relation(fields: [accountId], references: [id])
  debit          Decimal      @default(0) @db.Decimal(19, 4)
  credit         Decimal      @default(0) @db.Decimal(19, 4)
  description    String?

  @@index([accountId])
}
Use code with caution.

2. Shared Math & Tax Engine (packages/shared/math/src/accounting-math.ts)

Both React and NestJS import this module so client previews and server validations produce identical figures to the fourth decimal place.
typescript
import Decimal from 'decimal.js';

// Configure global financial precision
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export interface TaxInput {
  id: string;
  name: string;
  rate: string | number;
  type: 'NORMAL' | 'INCLUSIVE' | 'COMPOUND';
}

export interface LineItemInput {
  quantity: string | number;
  unitPrice: string | number;
  discount?: string | number;
  taxes: TaxInput[];
}

export function calculateLineItem(input: LineItemInput) {
  const qty = new Decimal(input.quantity || 0);
  const price = new Decimal(input.unitPrice || 0);
  const discount = new Decimal(input.discount || 0);

  const gross = qty.mul(price);
  const netAfterDiscount = Decimal.max(0, gross.sub(discount));

  let baseAmount = netAfterDiscount;
  let totalTax = new Decimal(0);
  const taxBreakdown: { taxRateId: string; name: string; amount: string }[] = [];

  // 1. Handle INCLUSIVE taxes first (extract from price)
  const inclusiveTaxes = input.taxes.filter((t) => t.type === 'INCLUSIVE');
  if (inclusiveTaxes.length > 0) {
    const totalInclusiveRate = inclusiveTaxes.reduce(
      (sum, t) => sum.add(new Decimal(t.rate).div(100)),
      new Decimal(0)
    );
    baseAmount = netAfterDiscount.div(new Decimal(1).add(totalInclusiveRate));

    for (const tax of inclusiveTaxes) {
      const amt = baseAmount.mul(new Decimal(tax.rate).div(100)).toDecimalPlaces(4);
      totalTax = totalTax.add(amt);
      taxBreakdown.push({ taxRateId: tax.id, name: tax.name, amount: amt.toFixed(4) });
    }
  }

  // 2. Handle NORMAL taxes (applied on baseAmount)
  const normalTaxes = input.taxes.filter((t) => t.type === 'NORMAL');
  for (const tax of normalTaxes) {
    const amt = baseAmount.mul(new Decimal(tax.rate).div(100)).toDecimalPlaces(4);
    totalTax = totalTax.add(amt);
    taxBreakdown.push({ taxRateId: tax.id, name: tax.name, amount: amt.toFixed(4) });
  }

  // 3. Handle COMPOUND taxes (applied on baseAmount + prior taxes)
  const compoundTaxes = input.taxes.filter((t) => t.type === 'COMPOUND');
  for (const tax of compoundTaxes) {
    const compoundingBase = baseAmount.add(totalTax);
    const amt = compoundingBase.mul(new Decimal(tax.rate).div(100)).toDecimalPlaces(4);
    totalTax = totalTax.add(amt);
    taxBreakdown.push({ taxRateId: tax.id, name: tax.name, amount: amt.toFixed(4) });
  }

  const lineTotal = baseAmount.add(totalTax).toDecimalPlaces(4);

  return {
    subtotal: baseAmount.toDecimalPlaces(4).toFixed(4),
    taxAmount: totalTax.toDecimalPlaces(4).toFixed(4),
    lineTotal: lineTotal.toFixed(4),
    taxBreakdown,
  };
}

export function toBaseCurrency(amount: string | number, exchangeRate: string | number): string {
  return new Decimal(amount).mul(new Decimal(exchangeRate)).toDecimalPlaces(4).toFixed(4);
}
Use code with caution.

3. NestJS Core Accounting Services (packages/accounting)


A. LedgerService (Enforces Double-Entry Balance)

typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';

export interface JournalLineInput {
  accountId: string;
  debit: string | Decimal;
  credit: string | Decimal;
  description?: string;
}

export interface PostJournalInput {
  companyId: string;
  date: Date;
  description: string;
  reference?: string;
  documentId?: string;
  transactionId?: string;
  lines: JournalLineInput[];
}

@Injectable()
export class LedgerService {
  /**
   * Must be executed inside an active Prisma transaction client (tx)
   */
  async postEntry(tx: Prisma.TransactionClient, input: PostJournalInput) {
    if (!input.lines || input.lines.length < 2) {
      throw new BadRequestException('A journal entry requires at least two ledger lines.');
    }

    let totalDebit = new Decimal(0);
    let totalCredit = new Decimal(0);

    const formattedLines = input.lines.map((line) => {
      const debit = new Decimal(line.debit || 0).toDecimalPlaces(4);
      const credit = new Decimal(line.credit || 0).toDecimalPlaces(4);

      if (debit.lt(0) || credit.lt(0)) {
        throw new BadRequestException('Debit and credit amounts cannot be negative.');
      }
      if (debit.gt(0) && credit.gt(0)) {
        throw new BadRequestException('A single ledger line cannot have both debit and credit.');
      }

      totalDebit = totalDebit.add(debit);
      totalCredit = totalCredit.add(credit);

      return {
        accountId: line.accountId,
        debit: debit.toFixed(4),
        credit: credit.toFixed(4),
        description: line.description,
      };
    });

    if (!totalDebit.equals(totalCredit)) {
      throw new BadRequestException(
        `Unbalanced Journal Entry: Debits (${totalDebit.toFixed(4)}) != Credits (${totalCredit.toFixed(4)})`
      );
    }

    if (totalDebit.equals(0)) {
      throw new BadRequestException('Journal entry total cannot be zero.');
    }

    return tx.journalEntry.create({
      data: {
        companyId: input.companyId,
        date: input.date,
        description: input.description,
        reference: input.reference,
        documentId: input.documentId,
        transactionId: input.transactionId,
        lines: {
          create: formattedLines,
        },
      },
      include: { lines: true },
    });
  }
}
Use code with caution.

B. DocumentPostingService (Handles Invoice Approval & Payment Allocation)

typescript
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@my-org/backend/prisma';
import { LedgerService, JournalLineInput } from './ledger.service';
import { toBaseCurrency } from '@my-org/shared/math';
import Decimal from 'decimal.js';

@Injectable()
export class DocumentPostingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService
  ) {}

  /**
   * Transitions an Invoice from DRAFT -> SENT and posts to General Ledger
   */
  async markInvoiceSent(companyId: string, documentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.document.findFirst({
        where: { id: documentId, companyId, type: 'INVOICE' },
        include: { items: true },
      });

      if (!doc) throw new NotFoundException('Invoice not found.');
      if (doc.status !== 'DRAFT') {
        throw new BadRequestException('Only DRAFT invoices can be marked as SENT.');
      }

      // Fetch System Accounts (Accounts Receivable & Sales Tax Payable)
      const [arAccount, taxAccount] = await Promise.all([
        tx.account.findFirstOrThrow({ where: { companyId, systemCode: 'AR' } }),
        tx.account.findFirstOrThrow({ where: { companyId, systemCode: 'SALES_TAX' } }),
      ]);

      const rate = doc.currencyRate;
      const lines: JournalLineInput[] = [];

      // 1. Debit Accounts Receivable for full total in base currency
      const baseTotal = toBaseCurrency(doc.totalAmount.toString(), rate.toString());
      lines.push({
        accountId: arAccount.id,
        debit: baseTotal,
        credit: '0',
        description: `Invoice ${doc.documentNumber} Receivable`,
      });

      // 2. Credit Sales Revenue per line item account
      for (const item of doc.items) {
        const netRevenue = new Decimal(item.lineTotal.toString()).sub(item.taxAmount.toString());
        const baseRevenue = toBaseCurrency(netRevenue.toString(), rate.toString());
        if (new Decimal(baseRevenue).gt(0)) {
          lines.push({
            accountId: item.accountId,
            debit: '0',
            credit: baseRevenue,
            description: item.name,
          });
        }
      }

      // 3. Credit Tax Payable if taxTotal > 0
      const baseTax = toBaseCurrency(doc.taxTotal.toString(), rate.toString());
      if (new Decimal(baseTax).gt(0)) {
        lines.push({
          accountId: taxAccount.id,
          debit: '0',
          credit: baseTax,
          description: `Tax on Invoice ${doc.documentNumber}`,
        });
      }

      // Post balanced entry & update document status
      await this.ledger.postEntry(tx, {
        companyId,
        date: doc.issueDate,
        description: `Invoice ${doc.documentNumber} issued`,
        reference: doc.documentNumber,
        documentId: doc.id,
        lines,
      });

      return tx.document.update({
        where: { id: doc.id },
        data: { status: 'SENT' },
      });
    });
  }

  /**
   * Records a customer payment against an Invoice
   */
  async recordInvoicePayment(
    companyId: string,
    documentId: string,
    payload: { bankAccountId: string; amount: string; paidAt: Date; reference?: string }
  ) {
    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.document.findFirst({
        where: { id: documentId, companyId, type: 'INVOICE' },
      });
      if (!doc) throw new NotFoundException('Invoice not found.');
      if (['DRAFT', 'PAID', 'CANCELLED'].includes(doc.status)) {
        throw new BadRequestException(`Cannot record payment for invoice in ${doc.status} state.`);
      }

      const bankAccount = await tx.bankAccount.findFirstOrThrow({
        where: { id: payload.bankAccountId, companyId },
      });
      const arAccount = await tx.account.findFirstOrThrow({
        where: { companyId, systemCode: 'AR' },
      });

      const paymentAmt = new Decimal(payload.amount);
      const currentPaid = new Decimal(doc.amountPaid.toString());
      const docTotal = new Decimal(doc.totalAmount.toString());
      const newPaidTotal = currentPaid.add(paymentAmt);

      if (newPaidTotal.gt(docTotal)) {
        throw new BadRequestException('Payment exceeds remaining invoice balance.');
      }

      // 1. Create Bank Transaction
      const transaction = await tx.transaction.create({
        data: {
          companyId,
          type: 'INCOME',
          bankAccountId: bankAccount.id,
          documentId: doc.id,
          contactId: doc.contactId,
          paidAt: payload.paidAt,
          amount: paymentAmt.toFixed(4),
          currencyCode: doc.currencyCode,
          currencyRate: doc.currencyRate,
          reference: payload.reference,
          description: `Payment for ${doc.documentNumber}`,
        },
      });

      // 2. Post Double-Entry (Debit Bank Asset, Credit AR)
      const basePayment = toBaseCurrency(paymentAmt.toString(), doc.currencyRate.toString());
      await this.ledger.postEntry(tx, {
        companyId,
        date: payload.paidAt,
        description: `Payment received for ${doc.documentNumber}`,
        reference: payload.reference || doc.documentNumber,
        documentId: doc.id,
        transactionId: transaction.id,
        lines: [
          { accountId: bankAccount.accountId, debit: basePayment, credit: '0' },
          { accountId: arAccount.id, debit: '0', credit: basePayment },
        ],
      });

      // 3. Update Invoice Paid Amount & Status
      const newStatus = newPaidTotal.equals(docTotal) ? 'PAID' : 'PARTIAL';
      return tx.document.update({
        where: { id: doc.id },
        data: {
          amountPaid: newPaidTotal.toFixed(4),
          status: newStatus,
        },
      });
    });
  }
}
Use code with caution.

4. React Frontend Architecture (apps/frontend/src/features/invoices)

Guide your agent to follow these UI rules so the frontend stays fast, type-safe, and free of floating-point drift:
• Dynamic Line-Item Form (InvoiceForm.tsx):
	• Use react-hook-form with useFieldArray({ control, name: 'items' }) to add, remove, and reorder invoice rows.
	• Watch form values (useWatch) and pass each line item through calculateLineItem() from @my-org/shared/math inside a useMemo hook to render live row subtotals, tax breakdowns, and grand totals.
• Server State & Optimistic Updates:
	• Use TanStack Query (useMutation) for POST /invoices, PATCH /invoices/:id/send, and POST /invoices/:id/payments.
	• On mutation success, invalidate ['invoices'], ['bank-accounts'], and ['reports'] query keys simultaneously so dashboard balances stay synchronized.
• Status-Driven Action Bar (InvoiceDetail.tsx):
	• If status === 'DRAFT': Show Edit, Delete, and Mark as Sent buttons.
	• If status === 'SENT' || status === 'PARTIAL' || status === 'OVERDUE': Lock line-item editing; show Record Payment modal trigger and Void / Create Credit Note action.

5. Default Chart of Accounts Seeder (packages/backend/prisma/seed.ts)

Provide this initial seed list so every newly created Company immediately has the required system accounts:

Code	Account Name	Type	systemCode	isSystem
1000	Cash on Hand	ASSET	CASH	true
1100	Accounts Receivable	ASSET	AR	true
1200	Purchase Tax Recoverable	ASSET	PURCHASE_TAX	true
2000	Accounts Payable	LIABILITY	AP	true
2100	Sales Tax Payable	LIABILITY	SALES_TAX	true
3000	Owner's Equity	EQUITY	OWNER_EQUITY	true
3100	Retained Earnings	EQUITY	RETAINED_EARNINGS	true
4000	Sales Revenue	INCOME	DEFAULT_SALES	false
5000	General Expenses	EXPENSE	DEFAULT_EXPENSE	false

Here are the remaining two pillars of the architecture: the NestJS Financial Reporting Engine (deriving Trial Balance, Profit & Loss, and Balance Sheet directly from LedgerLine aggregations) and the React InvoiceForm Component powered by @my-org/shared/math.

1. NestJS Financial Reporting Service (packages/accounting/src/reporting.service.ts)

Financial statements must never be calculated by summing Invoice or Transaction rows. Instead, they aggregate LedgerLine debits and credits grouped by Account and AccountType.
• Normal Balance Rules:
	• ASSET and EXPENSE accounts carry a Debit balance (Net = Debits - Credits).
	• LIABILITY, EQUITY, and INCOME accounts carry a Credit balance (Net = Credits - Debits).
typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '@my-org/backend/prisma';
import { AccountType } from '@prisma/client';
import Decimal from 'decimal.js';

export interface AccountBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  totalDebit: string;
  totalCredit: string;
  netBalance: string;
}

@Injectable()
export class ReportingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Core aggregation helper across LedgerLine records
   */
  private async getAccountBalances(
    companyId: string,
    options: { startDate?: Date; endDate: Date; types?: AccountType[] }
  ): Promise<AccountBalanceRow[]> {
    const accounts = await this.prisma.account.findMany({
      where: {
        companyId,
        ...(options.types ? { type: { in: options.types } } : {}),
      },
      orderBy: { code: 'asc' },
    });

    const sums = await this.prisma.ledgerLine.groupBy({
      by: ['accountId'],
      where: {
        journalEntry: {
          companyId,
          date: {
            ...(options.startDate ? { gte: options.startDate } : {}),
            lte: options.endDate,
          },
        },
        account: {
          companyId,
          ...(options.types ? { type: { in: options.types } } : {}),
        },
      },
      _sum: {
        debit: true,
        credit: true,
      },
    });

    const sumMap = new Map(
      sums.map((s) => [
        s.accountId,
        {
          debit: new Decimal(s._sum.debit?.toString() || 0),
          credit: new Decimal(s._sum.credit?.toString() || 0),
        },
      ])
    );

    return accounts.map((acc) => {
      const totals = sumMap.get(acc.id) || { debit: new Decimal(0), credit: new Decimal(0) };
      const isDebitNormal = acc.type === 'ASSET' || acc.type === 'EXPENSE';
      const net = isDebitNormal
        ? totals.debit.sub(totals.credit)
        : totals.credit.sub(totals.debit);

      return {
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        totalDebit: totals.debit.toFixed(4),
        totalCredit: totals.credit.toFixed(4),
        netBalance: net.toFixed(4),
      };
    });
  }

  /**
   * 1. Trial Balance (As of a specific date)
   */
  async getTrialBalance(companyId: string, asOfDate: Date) {
    const rows = await this.getAccountBalances(companyId, { endDate: asOfDate });
    const activeRows = rows.filter(
      (r) => !new Decimal(r.totalDebit).equals(0) || !new Decimal(r.totalCredit).equals(0)
    );

    const totalDebits = activeRows.reduce(
      (sum, r) => sum.add(r.totalDebit),
      new Decimal(0)
    );
    const totalCredits = activeRows.reduce(
      (sum, r) => sum.add(r.totalCredit),
      new Decimal(0)
    );

    return {
      asOfDate,
      accounts: activeRows,
      totalDebits: totalDebits.toFixed(4),
      totalCredits: totalCredits.toFixed(4),
      isBalanced: totalDebits.equals(totalCredits),
    };
  }

  /**
   * 2. Profit & Loss / Income Statement (Date Range)
   */
  async getProfitAndLoss(companyId: string, startDate: Date, endDate: Date) {
    const rows = await this.getAccountBalances(companyId, {
      startDate,
      endDate,
      types: ['INCOME', 'EXPENSE'],
    });

    const income = rows.filter((r) => r.type === 'INCOME');
    const expenses = rows.filter((r) => r.type === 'EXPENSE');

    const totalIncome = income.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const totalExpenses = expenses.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const netProfit = totalIncome.sub(totalExpenses);

    return {
      startDate,
      endDate,
      income,
      expenses,
      totalIncome: totalIncome.toFixed(4),
      totalExpenses: totalExpenses.toFixed(4),
      netProfit: netProfit.toFixed(4),
    };
  }

  /**
   * 3. Balance Sheet (Cumulative as of endDate)
   */
  async getBalanceSheet(companyId: string, asOfDate: Date) {
    const [bsRows, pnl] = await Promise.all([
      this.getAccountBalances(companyId, {
        endDate: asOfDate,
        types: ['ASSET', 'LIABILITY', 'EQUITY'],
      }),
      // Calculate cumulative net earnings up to asOfDate to balance Equity
      this.getProfitAndLoss(companyId, new Date(0), asOfDate),
    ]);

    const assets = bsRows.filter((r) => r.type === 'ASSET');
    const liabilities = bsRows.filter((r) => r.type === 'LIABILITY');
    const equity = bsRows.filter((r) => r.type === 'EQUITY');

    const totalAssets = assets.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const totalLiabilities = liabilities.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const baseEquity = equity.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const totalEquity = baseEquity.add(pnl.netProfit);

    return {
      asOfDate,
      assets,
      liabilities,
      equity,
      currentYearEarnings: pnl.netProfit,
      totalAssets: totalAssets.toFixed(4),
      totalLiabilities: totalLiabilities.toFixed(4),
      totalEquity: totalEquity.toFixed(4),
      isBalanced: totalAssets.equals(totalLiabilities.add(totalEquity)),
    };
  }
}
Use code with caution.

2. React Invoice Builder Component (apps/frontend/src/features/invoices/InvoiceForm.tsx)

This component uses react-hook-form, zod, and @my-org/shared/math to provide real-time line item tax calculations with zero floating-point drift.
tsx
import React, { useMemo } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Decimal from 'decimal.js';
import { calculateLineItem, TaxInput } from '@my-org/shared/math';

const invoiceSchema = z.object({
  contactId: z.string().min(1, 'Customer is required'),
  documentNumber: z.string().min(1, 'Invoice number is required'),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  currencyCode: z.string().default('USD'),
  currencyRate: z.string().default('1'),
  items: z
    .array(
      z.object({
        itemId: z.string().optional(),
        accountId: z.string().min(1, 'Income account required'),
        name: z.string().min(1, 'Item name required'),
        quantity: z.string().min(1),
        unitPrice: z.string().min(1),
        discount: z.string().default('0'),
        taxRateIds: z.array(z.string()).default([]),
      })
    )
    .min(1, 'At least one line item is required'),
  notes: z.string().optional(),
});

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

interface InvoiceFormProps {
  customers: { id: string; name: string }[];
  incomeAccounts: { id: string; code: string; name: string }[];
  taxRates: TaxInput[];
  onSubmit: (data: InvoiceFormValues) => void;
  isSubmitting?: boolean;
}

export function InvoiceForm({
  customers,
  incomeAccounts,
  taxRates,
  onSubmit,
  isSubmitting = false,
}: InvoiceFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      currencyCode: 'USD',
      currencyRate: '1',
      items: [
        {
          accountId: incomeAccounts[0]?.id || '',
          name: '',
          quantity: '1',
          unitPrice: '0.00',
          discount: '0',
          taxRateIds: [],
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchedItems = useWatch({ control, name: 'items' });

  // Live financial calculations using shared Decimal.js math engine
  const summary = useMemo(() => {
    let subtotal = new Decimal(0);
    let taxTotal = new Decimal(0);
    let grandTotal = new Decimal(0);

    const lineResults = (watchedItems || []).map((item) => {
      const appliedTaxes = taxRates.filter((t) => item.taxRateIds?.includes(t.id));
      const calc = calculateLineItem({
        quantity: item.quantity || '0',
        unitPrice: item.unitPrice || '0',
        discount: item.discount || '0',
        taxes: appliedTaxes,
      });

      subtotal = subtotal.add(calc.subtotal);
      taxTotal = taxTotal.add(calc.taxAmount);
      grandTotal = grandTotal.add(calc.lineTotal);

      return calc;
    });

    return {
      lineResults,
      subtotal: subtotal.toFixed(2),
      taxTotal: taxTotal.toFixed(2),
      grandTotal: grandTotal.toFixed(2),
    };
  }, [watchedItems, taxRates]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Header Fields */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-sm font-medium">Customer</label>
          <select {...register('contactId')} className="mt-1 block w-full rounded border p-2">
            <option value="">Select Customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {errors.contactId && <p className="text-red-500 text-xs">{errors.contactId.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium">Invoice #</label>
          <input {...register('documentNumber')} placeholder="INV-0001" className="mt-1 block w-full rounded border p-2" />
        </div>

        <div>
          <label className="block text-sm font-medium">Issue Date</label>
          <input type="date" {...register('issueDate')} className="mt-1 block w-full rounded border p-2" />
        </div>

        <div>
          <label className="block text-sm font-medium">Due Date</label>
          <input type="date" {...register('dueDate')} className="mt-1 block w-full rounded border p-2" />
        </div>
      </div>

      {/* Line Items Table */}
      <div className="overflow-x-auto border rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-medium uppercase">Item</th>
              <th className="px-3 py-2 text-left text-xs font-medium uppercase">Account</th>
              <th className="px-3 py-2 text-right text-xs font-medium uppercase">Qty</th>
              <th className="px-3 py-2 text-right text-xs font-medium uppercase">Price</th>
              <th className="px-3 py-2 text-left text-xs font-medium uppercase">Tax</th>
              <th className="px-3 py-2 text-right text-xs font-medium uppercase">Total</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {fields.map((field, index) => (
              <tr key={field.id}>
                <td className="p-2">
                  <input
                    {...register(`items.${index}.name`)}
                    placeholder="Service or product"
                    className="w-full rounded border p-1.5 text-sm"
                  />
                </td>
                <td className="p-2">
                  <select {...register(`items.${index}.accountId`)} className="w-full rounded border p-1.5 text-sm">
                    {incomeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.code} - {acc.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-2">
                  <input
                    type="number"
                    step="0.01"
                    {...register(`items.${index}.quantity`)}
                    className="w-20 rounded border p-1.5 text-right text-sm"
                  />
                </td>
                <td className="p-2">
                  <input
                    type="number"
                    step="0.01"
                    {...register(`items.${index}.unitPrice`)}
                    className="w-28 rounded border p-1.5 text-right text-sm"
                  />
                </td>
                <td className="p-2">
                  <select
                    multiple
                    {...register(`items.${index}.taxRateIds`)}
                    className="w-32 rounded border p-1 text-xs h-12"
                  >
                    {taxRates.map((tax) => (
                      <option key={tax.id} value={tax.id}>
                        {tax.name} ({tax.rate}%)
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-2 text-right font-mono text-sm">
                  {summary.lineResults[index]?.lineTotal || '0.0000'}
                </td>
                <td className="p-2 text-center">
                  {fields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={() =>
          append({
            accountId: incomeAccounts[0]?.id || '',
            name: '',
            quantity: '1',
            unitPrice: '0.00',
            discount: '0',
            taxRateIds: [],
          })
        }
        className="rounded border border-gray-300 px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
      >
        + Add Line Item
      </button>

      {/* Totals Summary */}
      <div className="flex justify-end">
        <div className="w-64 space-y-2 border-t pt-4 text-sm">
          <div className="flex justify-between">
            <span>Subtotal:</span>
            <span className="font-mono">{summary.subtotal}</span>
          </div>
          <div className="flex justify-between">
            <span>Tax:</span>
            <span className="font-mono">{summary.taxTotal}</span>
          </div>
          <div className="flex justify-between border-t pt-2 font-bold text-base">
            <span>Total:</span>
            <span className="font-mono">{summary.grandTotal}</span>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded bg-blue-600 px-5 py-2 text-white font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Saving...' : 'Save as Draft'}
        </button>
      </div>
    </form>
  );
}
Use code with caution.

3. Voiding & Reversal Rules for the Agent

To preserve the Immutable Ledger invariant when a user cancels a SENT invoice or reverses an erroneous payment, instruct the agent to implement a voidJournalEntry method in LedgerService:
1. Never DELETE or UPDATE existing JournalEntry or LedgerLine records.
2. Create a new JournalEntry with isReversal: true and reversedId: originalEntry.id.
3. Clone every LedgerLine from the original entry, swapping debit and credit values (newDebit = originalCredit, newCredit = originalDebit).
4. Update the parent Document.status to CANCELLED.

Here are the final security and ledger-integrity components for your AI coding agent: the Multi-Tenant Prisma Extension (preventing accidental cross-company data leaks) and the Immutable Void & Reversal Engine (handling invoice cancellations and payment reversals cleanly).

1. Multi-Tenant Prisma Extension (packages/backend/prisma/src/tenant-prisma.service.ts)

Instead of relying on developers or the AI agent to remember where: { companyId } on every single query, use a Prisma Client Extension ($extends) combined with NestJS AsyncLocalStorage to inject tenant isolation automatically.
typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { AsyncLocalStorage } from 'async_hooks';

export const tenantStorage = new AsyncLocalStorage<{ companyId: string }>();

// Models that strictly require companyId scoping
const TENANT_MODELS: Prisma.ModelName[] = [
  'Account',
  'BankAccount',
  'Contact',
  'TaxRate',
  'Item',
  'Document',
  'Transaction',
  'JournalEntry',
];

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }

  /**
   * Returns a tenant-scoped Prisma client instance
   */
  get tenantClient() {
    return this.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            const store = tenantStorage.getStore();
            if (!store?.companyId || !TENANT_MODELS.includes(model as Prisma.ModelName)) {
              return query(args);
            }

            const companyId = store.companyId;

            if (
              ['findFirst', 'findMany', 'count', 'aggregate', 'groupBy', 'updateMany', 'deleteMany'].includes(
                operation
              )
            ) {
              args.where = { ...args.where, companyId };
            }

            if (operation === 'create') {
              args.data = { ...args.data, companyId };
            }

            return query(args);
          },
        },
      },
    });
  }
}
Use code with caution.

NestJS Tenant Interceptor (apps/api/src/common/interceptors/tenant.interceptor.ts)

Attach this globally in AppModule so every authenticated HTTP request binds req.user.companyId into tenantStorage.
typescript
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, UnauthorizedException } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tenantStorage } from '@my-org/backend/prisma';

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const companyId = request.user?.companyId || request.headers['x-company-id'];

    if (!companyId) {
      throw new UnauthorizedException('Tenant company context is missing.');
    }

    return new Observable((subscriber) => {
      tenantStorage.run({ companyId }, () => {
        next.handle().subscribe(subscriber);
      });
    });
  }
}
Use code with caution.

2. Void & Reversal Engine (packages/accounting/src/reversal.service.ts)

When a user voids an approved SENT invoice or reverses a posted transaction, the ledger must remain append-only. This service creates an exact mirror image of the original JournalEntry and blocks cancellations if active payments still exist.
typescript
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@my-org/backend/prisma';
import { LedgerService } from './ledger.service';
import Decimal from 'decimal.js';

@Injectable()
export class ReversalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService
  ) {}

  /**
   * Reverses a single JournalEntry by swapping debits and credits
   */
  async reverseJournalEntry(
    tx: Prisma.TransactionClient,
    companyId: string,
    journalEntryId: string,
    reversalDate: Date,
    reason: string
  ) {
    const original = await tx.journalEntry.findFirst({
      where: { id: journalEntryId, companyId },
      include: { lines: true },
    });

    if (!original) {
      throw new NotFoundException('Original journal entry not found.');
    }

    if (original.isReversal) {
      throw new BadRequestException('Cannot reverse a reversal entry.');
    }

    const alreadyReversed = await tx.journalEntry.findFirst({
      where: { companyId, reversedId: original.id },
    });

    if (alreadyReversed) {
      throw new BadRequestException('This journal entry has already been reversed.');
    }

    // Swap debits and credits on every line
    const reversedLines = original.lines.map((line) => ({
      accountId: line.accountId,
      debit: line.credit.toString(),
      credit: line.debit.toString(),
      description: `Reversal: ${line.description || original.description}`,
    }));

    const reversalEntry = await this.ledger.postEntry(tx, {
      companyId,
      date: reversalDate,
      description: `VOID (${reason}): ${original.description}`,
      reference: original.reference ? `REV-${original.reference}` : undefined,
      documentId: original.documentId || undefined,
      transactionId: original.transactionId || undefined,
      lines: reversedLines,
    });

    return tx.journalEntry.update({
      where: { id: reversalEntry.id },
      data: {
        isReversal: true,
        reversedId: original.id,
      },
    });
  }

  /**
   * Cancels a SENT/OVERDUE Invoice and reverses its General Ledger posting
   */
  async cancelInvoice(companyId: string, documentId: string, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.document.findFirst({
        where: { id: documentId, companyId, type: 'INVOICE' },
        include: { journalEntries: true },
      });

      if (!doc) throw new NotFoundException('Invoice not found.');

      if (doc.status === 'DRAFT') {
        return tx.document.update({
          where: { id: doc.id },
          data: { status: 'CANCELLED' },
        });
      }

      if (doc.status === 'CANCELLED') {
        throw new BadRequestException('Invoice is already cancelled.');
      }

      if (new Decimal(doc.amountPaid.toString()).gt(0)) {
        throw new BadRequestException(
          'Cannot cancel an invoice with recorded payments. Reverse the payments first.'
        );
      }

      // Find the original posting journal entry (non-reversal)
      const postingEntry = doc.journalEntries.find((je) => !je.isReversal && !je.transactionId);
      if (postingEntry) {
        await this.reverseJournalEntry(tx, companyId, postingEntry.id, new Date(), reason);
      }

      return tx.document.update({
        where: { id: doc.id },
        data: { status: 'CANCELLED' },
      });
    });
  }
}
Use code with caution.

3. Complete Nx Workspace Verification Checklist for Your Agent

Add this verification checklist to the end of your ACCOUNTING_SKILL.md so the agent self-audits its generated code before finishing a task:
• Schema Check: Every monetary field uses @db.Decimal(19, 4) and every exchange rate uses @db.Decimal(19, 6).
• Service Check: Every multi-step accounting mutation (markInvoiceSent, recordInvoicePayment, cancelInvoice) runs inside prisma.$transaction.
• Reporting Check: Trial Balance isBalanced equals true, and Balance Sheet totalAssets equals totalLiabilities + totalEquity.
• Nx Boundary Check: apps/web never imports directly from packages/backend/*; shared schemas and math utilities live strictly inside packages/shared/*.

Here is the Jest Unit Test Suite for your accounting engine (packages/accounting) along with the Nx Module Boundary ESLint Configuration (eslint.config.mjs) so your AI coding agent automatically enforces architectural rules and verifies every double-entry invariant.

1. Jest Unit Tests (packages/accounting/src/accounting-engine.spec.ts)

Give your agent this test suite to validate LedgerService, DocumentPostingService, and ReversalService against balance assertions, currency conversion, partial payments, and double-reversal protection.
typescript
import { BadRequestException } from '@nestjs/common';
import { LedgerService } from './ledger.service';
import { DocumentPostingService } from './document-posting.service';
import { ReversalService } from './reversal.service';
import { calculateLineItem } from '@my-org/shared/math';

describe('Accounting Engine Core Invariants', () => {
  let ledgerService: LedgerService;
  let postingService: DocumentPostingService;
  let reversalService: ReversalService;
  let mockTx: any;
  let mockPrisma: any;

  const companyId = 'comp-123';

  beforeEach(() => {
    ledgerService = new LedgerService();

    mockTx = {
      journalEntry: {
        create: jest.fn().mockImplementation(({ data }) => ({
          id: 'je-1',
          ...data,
          lines: data.lines.create,
        })),
        findFirst: jest.fn(),
        update: jest.fn().mockImplementation(({ where, data }) => ({ id: where.id, ...data })),
      },
      document: {
        findFirst: jest.fn(),
        update: jest.fn().mockImplementation(({ where, data }) => ({ id: where.id, ...data })),
      },
      account: {
        findFirstOrThrow: jest.fn(),
      },
      bankAccount: {
        findFirstOrThrow: jest.fn(),
      },
      transaction: {
        create: jest.fn().mockResolvedValue({ id: 'tx-1' }),
      },
    };

    mockPrisma = {
      $transaction: jest.fn().mockImplementation((cb) => cb(mockTx)),
    };

    postingService = new DocumentPostingService(mockPrisma, ledgerService);
    reversalService = new ReversalService(mockPrisma, ledgerService);
  });

  describe('Shared Math Engine', () => {
    it('calculates exclusive, inclusive, and compound taxes to 4 decimal places', () => {
      const result = calculateLineItem({
        quantity: '2',
        unitPrice: '100.00',
        discount: '20.00', // Net = 180.00
        taxes: [
          { id: 't1', name: 'VAT 15%', rate: '15', type: 'NORMAL' }, // 27.00
          { id: 't2', name: 'Surcharge 5%', rate: '5', type: 'COMPOUND' }, // 5% of 207 = 10.35
        ],
      });

      expect(result.subtotal).toBe('180.0000');
      expect(result.taxAmount).toBe('37.3500');
      expect(result.lineTotal).toBe('217.3500');
    });
  });

  describe('LedgerService', () => {
    it('rejects an unbalanced journal entry', async () => {
      await expect(
        ledgerService.postEntry(mockTx, {
          companyId,
          date: new Date(),
          description: 'Unbalanced test',
          lines: [
            { accountId: 'acc-1', debit: '100.00', credit: '0' },
            { accountId: 'acc-2', debit: '0', credit: '99.99' },
          ],
        })
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a single line containing both debit and credit', async () => {
      await expect(
        ledgerService.postEntry(mockTx, {
          companyId,
          date: new Date(),
          description: 'Invalid dual-sided line',
          lines: [
            { accountId: 'acc-1', debit: '50.00', credit: '50.00' },
            { accountId: 'acc-2', debit: '0', credit: '0' },
          ],
        })
      ).rejects.toThrow(BadRequestException);
    });

    it('posts a balanced multi-line entry cleanly', async () => {
      const entry = await ledgerService.postEntry(mockTx, {
        companyId,
        date: new Date(),
        description: 'Balanced invoice post',
        lines: [
          { accountId: 'acc-ar', debit: '115.00', credit: '0' },
          { accountId: 'acc-sales', debit: '0', credit: '100.00' },
          { accountId: 'acc-tax', debit: '0', credit: '15.00' },
        ],
      });

      expect(entry.lines).toHaveLength(3);
      expect(mockTx.journalEntry.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('DocumentPostingService', () => {
    it('posts AR debit and Revenue/Tax credits in base currency when marking Invoice SENT', async () => {
      mockTx.document.findFirst.mockResolvedValue({
        id: 'doc-1',
        companyId,
        type: 'INVOICE',
        status: 'DRAFT',
        documentNumber: 'INV-001',
        issueDate: new Date('2026-01-15'),
        currencyCode: 'EUR',
        currencyRate: '1.100000',
        totalAmount: '115.0000',
        taxTotal: '15.0000',
        items: [
          {
            name: 'Consulting',
            accountId: 'acc-sales',
            lineTotal: '115.0000',
            taxAmount: '15.0000',
          },
        ],
      });

      mockTx.account.findFirstOrThrow
        .mockResolvedValueOnce({ id: 'acc-ar' })
        .mockResolvedValueOnce({ id: 'acc-tax' });

      await postingService.markInvoiceSent(companyId, 'doc-1');

      const createdEntry = mockTx.journalEntry.create.mock.calls[0][0].data;
      expect(createdEntry.lines.create).toEqual([
        expect.objectContaining({ accountId: 'acc-ar', debit: '126.5000', credit: '0.0000' }),
        expect.objectContaining({ accountId: 'acc-sales', debit: '0.0000', credit: '110.0000' }),
        expect.objectContaining({ accountId: 'acc-tax', debit: '0.0000', credit: '16.5000' }),
      ]);
      expect(mockTx.document.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: { status: 'SENT' },
      });
    });

    it('blocks overpayments exceeding remaining invoice balance', async () => {
      mockTx.document.findFirst.mockResolvedValue({
        id: 'doc-1',
        status: 'PARTIAL',
        totalAmount: '100.0000',
        amountPaid: '60.0000',
      });
      mockTx.bankAccount.findFirstOrThrow.mockResolvedValue({ id: 'bank-1', accountId: 'acc-bank' });
      mockTx.account.findFirstOrThrow.mockResolvedValue({ id: 'acc-ar' });

      await expect(
        postingService.recordInvoicePayment(companyId, 'doc-1', {
          bankAccountId: 'bank-1',
          amount: '45.00',
          paidAt: new Date(),
        })
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('ReversalService', () => {
    it('prevents cancelling an invoice that has recorded payments', async () => {
      mockTx.document.findFirst.mockResolvedValue({
        id: 'doc-1',
        status: 'PARTIAL',
        amountPaid: '50.0000',
        journalEntries: [],
      });

      await expect(
        reversalService.cancelInvoice(companyId, 'doc-1', 'Customer cancelled')
      ).rejects.toThrow(BadRequestException);
    });

    it('swaps debits and credits when reversing a posted journal entry', async () => {
      mockTx.journalEntry.findFirst
        .mockResolvedValueOnce({
          id: 'je-orig',
          description: 'Invoice INV-001 issued',
          isReversal: false,
          lines: [
            { accountId: 'acc-ar', debit: '100.0000', credit: '0.0000', description: 'AR' },
            { accountId: 'acc-sales', debit: '0.0000', credit: '100.0000', description: 'Sales' },
          ],
        })
        .mockResolvedValueOnce(null); // Not yet reversed

      await reversalService.reverseJournalEntry(
        mockTx,
        companyId,
        'je-orig',
        new Date(),
        'Duplicate invoice'
      );

      const reversalCall = mockTx.journalEntry.create.mock.calls[0][0].data;
      expect(reversalCall.lines.create[0]).toEqual(
        expect.objectContaining({ accountId: 'acc-ar', debit: '0.0000', credit: '100.0000' })
      );
      expect(reversalCall.lines.create[1]).toEqual(
        expect.objectContaining({ accountId: 'acc-sales', debit: '100.0000', credit: '0.0000' })
      );
    });
  });
});
Use code with caution.

2. Nx Module Boundary Rules (eslint.config.mjs)

Configure @nx/enforce-module-boundaries in your root ESLint config and tag each project.json so the AI agent cannot leak backend Prisma types or NestJS services into the React frontend.

Project Tags (project.json per library/app)

• apps/web: "tags": ["scope:frontend", "type:app"]
• apps/api: "tags": ["scope:backend", "type:app"]
• packages/backend/prisma: "tags": ["scope:backend", "type:data-access"]
• packages/accounting: "tags": ["scope:backend", "type:domain"]
• packages/shared/math: "tags": ["scope:shared", "type:util"]
• packages/shared/contracts: "tags": ["scope:shared", "type:contracts"]

Root ESLint Boundary Rule

javascript
// eslint.config.mjs
export default [
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: [],
          depConstraints: [
            {
              sourceTag: 'scope:frontend',
              onlyDependOnpackagesWithTags: ['scope:frontend', 'scope:shared'],
            },
            {
              sourceTag: 'scope:backend',
              onlyDependOnpackagesWithTags: ['scope:backend', 'scope:shared'],
            },
            {
              sourceTag: 'scope:shared',
              onlyDependOnpackagesWithTags: ['scope:shared'],
            },
            {
              sourceTag: 'type:domain',
              onlyDependOnpackagesWithTags: ['type:data-access', 'type:util', 'type:contracts'],
            },
          ],
        },
      ],
    },
  },
];
Use code with caution.

3. Recommended Master Prompt to Kick Off the Agent

When you start your coding session, pass the ACCOUNTING_SKILL.md file alongside this prompt:
"Read ACCOUNTING_SKILL.md carefully. Using Nx generators, scaffold packages/shared/contracts, packages/shared/math, packages/backend/prisma, and packages/accounting. Implement the Prisma schema, default Chart of Accounts seeder, tenant-scoped Prisma extension, LedgerService, DocumentPostingService, ReversalService, and ReportingService. Run nx test accounting-engine and nx lint to verify all double-entry assertions and Nx module boundaries pass."

Here are the remaining two pieces to make the accounting system complete on both sides of the ledger: Vendor Bills & Expense Posting (packages/accounting) and the NestJS REST Controllers with Swagger/Zod DTOs (apps/api).

1. Vendor Bills & Expense Posting (packages/accounting/src/bill-posting.service.ts)

While Invoices debit Accounts Receivable and credit Income, Vendor Bills mirror the flow on the payable side by debiting Expense/Asset accounts and PURCHASE_TAX (Tax Recoverable), while crediting Accounts Payable (AP).
typescript
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@my-org/backend/prisma';
import { LedgerService, JournalLineInput } from './ledger.service';
import { toBaseCurrency } from '@my-org/shared/math';
import Decimal from 'decimal.js';

@Injectable()
export class BillPostingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService
  ) {}

  /**
   * Transitions a Vendor Bill from DRAFT -> RECEIVED and posts to General Ledger
   */
  async markBillReceived(companyId: string, documentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const bill = await tx.document.findFirst({
        where: { id: documentId, companyId, type: 'BILL' },
        include: { items: true },
      });

      if (!bill) throw new NotFoundException('Bill not found.');
      if (bill.status !== 'DRAFT') {
        throw new BadRequestException('Only DRAFT bills can be marked as RECEIVED.');
      }

      const [apAccount, purchaseTaxAccount] = await Promise.all([
        tx.account.findFirstOrThrow({ where: { companyId, systemCode: 'AP' } }),
        tx.account.findFirstOrThrow({ where: { companyId, systemCode: 'PURCHASE_TAX' } }),
      ]);

      const rate = bill.currencyRate.toString();
      const lines: JournalLineInput[] = [];

      // 1. Debit Expense/Asset accounts per line item
      for (const item of bill.items) {
        const netExpense = new Decimal(item.lineTotal.toString()).sub(item.taxAmount.toString());
        const baseExpense = toBaseCurrency(netExpense.toString(), rate);
        if (new Decimal(baseExpense).gt(0)) {
          lines.push({
            accountId: item.accountId,
            debit: baseExpense,
            credit: '0',
            description: item.name,
          });
        }
      }

      // 2. Debit Purchase Tax Recoverable if taxTotal > 0
      const baseTax = toBaseCurrency(bill.taxTotal.toString(), rate);
      if (new Decimal(baseTax).gt(0)) {
        lines.push({
          accountId: purchaseTaxAccount.id,
          debit: baseTax,
          credit: '0',
          description: `Input tax on Bill ${bill.documentNumber}`,
        });
      }

      // 3. Credit Accounts Payable for full bill total
      const baseTotal = toBaseCurrency(bill.totalAmount.toString(), rate);
      lines.push({
        accountId: apAccount.id,
        debit: '0',
        credit: baseTotal,
        description: `Bill ${bill.documentNumber} Payable`,
      });

      await this.ledger.postEntry(tx, {
        companyId,
        date: bill.issueDate,
        description: `Vendor Bill ${bill.documentNumber} recorded`,
        reference: bill.documentNumber,
        documentId: bill.id,
        lines,
      });

      return tx.document.update({
        where: { id: bill.id },
        data: { status: 'RECEIVED' },
      });
    });
  }

  /**
   * Records an outgoing payment to a Vendor against a Bill
   */
  async recordBillPayment(
    companyId: string,
    documentId: string,
    payload: { bankAccountId: string; amount: string; paidAt: Date; reference?: string }
  ) {
    return this.prisma.$transaction(async (tx) => {
      const bill = await tx.document.findFirst({
        where: { id: documentId, companyId, type: 'BILL' },
      });
      if (!bill) throw new NotFoundException('Bill not found.');
      if (['DRAFT', 'PAID', 'CANCELLED'].includes(bill.status)) {
        throw new BadRequestException(`Cannot pay bill in ${bill.status} state.`);
      }

      const bankAccount = await tx.bankAccount.findFirstOrThrow({
        where: { id: payload.bankAccountId, companyId },
      });
      const apAccount = await tx.account.findFirstOrThrow({
        where: { companyId, systemCode: 'AP' },
      });

      const paymentAmt = new Decimal(payload.amount);
      const newPaidTotal = new Decimal(bill.amountPaid.toString()).add(paymentAmt);
      const billTotal = new Decimal(bill.totalAmount.toString());

      if (newPaidTotal.gt(billTotal)) {
        throw new BadRequestException('Payment exceeds remaining bill balance.');
      }

      // 1. Create Outgoing Bank Transaction
      const transaction = await tx.transaction.create({
        data: {
          companyId,
          type: 'EXPENSE',
          bankAccountId: bankAccount.id,
          documentId: bill.id,
          contactId: bill.contactId,
          paidAt: payload.paidAt,
          amount: paymentAmt.toFixed(4),
          currencyCode: bill.currencyCode,
          currencyRate: bill.currencyRate,
          reference: payload.reference,
          description: `Payment for Bill ${bill.documentNumber}`,
        },
      });

      // 2. Post Double-Entry (Debit AP Liability, Credit Bank Asset)
      const basePayment = toBaseCurrency(paymentAmt.toString(), bill.currencyRate.toString());
      await this.ledger.postEntry(tx, {
        companyId,
        date: payload.paidAt,
        description: `Payment made for Bill ${bill.documentNumber}`,
        reference: payload.reference || bill.documentNumber,
        documentId: bill.id,
        transactionId: transaction.id,
        lines: [
          { accountId: apAccount.id, debit: basePayment, credit: '0' },
          { accountId: bankAccount.accountId, debit: '0', credit: basePayment },
        ],
      });

      const newStatus = newPaidTotal.equals(billTotal) ? 'PAID' : 'PARTIAL';
      return tx.document.update({
        where: { id: bill.id },
        data: {
          amountPaid: newPaidTotal.toFixed(4),
          status: newStatus,
        },
      });
    });
  }
}
Use code with caution.

2. Shared Contracts & Zod DTOs (packages/shared/contracts/src/document.contracts.ts)

Keep request validation inside packages/shared/contracts so both React forms and NestJS controllers validate identical payloads.
typescript
import { z } from 'zod';

export const DocumentItemDtoSchema = z.object({
  itemId: z.string().uuid().optional(),
  accountId: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,4})?$/),
  unitPrice: z.string().regex(/^\d+(\.\d{1,4})?$/),
  discount: z.string().regex(/^\d+(\.\d{1,4})?$/).default('0'),
  taxRateIds: z.array(z.string().uuid()).default([]),
});

export const CreateDocumentDtoSchema = z.object({
  type: z.enum(['INVOICE', 'BILL']),
  contactId: z.string().uuid(),
  documentNumber: z.string().min(1),
  issueDate: z.string().datetime(),
  dueDate: z.string().datetime(),
  currencyCode: z.string().length(3).default('USD'),
  currencyRate: z.string().regex(/^\d+(\.\d{1,6})?$/).default('1'),
  items: z.array(DocumentItemDtoSchema).min(1),
  notes: z.string().optional(),
});

export const RecordPaymentDtoSchema = z.object({
  bankAccountId: z.string().uuid(),
  amount: z.string().regex(/^\d+(\.\d{1,4})?$/),
  paidAt: z.string().datetime(),
  reference: z.string().optional(),
});

export type CreateDocumentDto = z.infer<typeof CreateDocumentDtoSchema>;
export type RecordPaymentDto = z.infer<typeof RecordPaymentDtoSchema>;
Use code with caution.

3. NestJS REST Controllers (apps/api/src/modules/accounting)

Keep controllers thin: validate incoming DTOs, extract companyId from the authenticated user context, and delegate immediately to the domain services.

A. DocumentsController (invoices.controller.ts / documents.controller.ts)

typescript
import { Controller, Post, Patch, Body, Param, Req, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  DocumentPostingService,
  BillPostingService,
  ReversalService,
} from '@my-org/backend/accounting-engine';
import { RecordPaymentDto } from '@my-org/shared/contracts';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';

@ApiTags('Documents')
@ApiBearerAuth()
@UseInterceptors(TenantInterceptor)
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly invoicePosting: DocumentPostingService,
    private readonly billPosting: BillPostingService,
    private readonly reversalService: ReversalService
  ) {}

  @Post(':id/send')
  @ApiOperation({ summary: 'Approve a DRAFT invoice and post to General Ledger' })
  sendInvoice(@Req() req: any, @Param('id') id: string) {
    return this.invoicePosting.markInvoiceSent(req.user.companyId, id);
  }

  @Post(':id/receive')
  @ApiOperation({ summary: 'Approve a DRAFT vendor bill and post to General Ledger' })
  receiveBill(@Req() req: any, @Param('id') id: string) {
    return this.billPosting.markBillReceived(req.user.companyId, id);
  }

  @Post(':id/payments/receive')
  @ApiOperation({ summary: 'Record customer payment against an Invoice' })
  receivePayment(@Req() req: any, @Param('id') id: string, @Body() dto: RecordPaymentDto) {
    return this.invoicePosting.recordInvoicePayment(req.user.companyId, id, {
      ...dto,
      paidAt: new Date(dto.paidAt),
    });
  }

  @Post(':id/payments/pay')
  @ApiOperation({ summary: 'Record vendor payment against a Bill' })
  payBill(@Req() req: any, @Param('id') id: string, @Body() dto: RecordPaymentDto) {
    return this.billPosting.recordBillPayment(req.user.companyId, id, {
      ...dto,
      paidAt: new Date(dto.paidAt),
    });
  }

  @Patch(':id/void')
  @ApiOperation({ summary: 'Void an invoice and create a reversing journal entry' })
  voidInvoice(@Req() req: any, @Param('id') id: string, @Body('reason') reason: string) {
    return this.reversalService.cancelInvoice(req.user.companyId, id, reason || 'Voided by user');
  }
}
Use code with caution.

B. ReportsController (reports.controller.ts)

typescript
import { Controller, Get, Query, Req, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReportingService } from '@my-org/backend/accounting-engine';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';

@ApiTags('Financial Reports')
@ApiBearerAuth()
@UseInterceptors(TenantInterceptor)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reporting: ReportingService) {}

  @Get('trial-balance')
  @ApiOperation({ summary: 'Generate Trial Balance as of a given date' })
  getTrialBalance(@Req() req: any, @Query('asOfDate') asOfDate?: string) {
    const date = asOfDate ? new Date(asOfDate) : new Date();
    return this.reporting.getTrialBalance(req.user.companyId, date);
  }

  @Get('profit-loss')
  @ApiOperation({ summary: 'Generate Income Statement (P&L) for a date range' })
  getProfitAndLoss(
    @Req() req: any,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string
  ) {
    return this.reporting.getProfitAndLoss(
      req.user.companyId,
      new Date(startDate),
      new Date(endDate)
    );
  }

  @Get('balance-sheet')
  @ApiOperation({ summary: 'Generate Balance Sheet as of a given date' })
  getBalanceSheet(@Req() req: any, @Query('asOfDate') asOfDate?: string) {
    const date = asOfDate ? new Date(asOfDate) : new Date();
    return this.reporting.getBalanceSheet(req.user.companyId, date);
  }
}
Use code with caution.

Here is the Bank Account Transfers & Reconciliation Engine (packages/accounting) along with the Master ACCOUNTING_SKILL.md File ready to drop into your repository so your AI agent has the entire specification in one place.

1. Bank Transfers & Reconciliation (packages/accounting/src/banking.service.ts)

In Akaunting-style workflows, users regularly move money between internal bank accounts (e.g., Checking to Savings or Petty Cash) and reconcile bank statements against recorded transactions.
• Inter-Account Transfer Rules:
	• Must create two linked Transaction records (one EXPENSE out of the source bank account and one INCOME into the destination bank account) so each bank register stays accurate.
	• Must post one balanced JournalEntry debiting the destination BankAccount.accountId (ASSET) and crediting the source BankAccount.accountId (ASSET).
	• If currencies differ, convert both sides to the company's baseCurrency and post any exchange difference to a FX_GAIN_LOSS account so debits equal credits.
typescript
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@my-org/backend/prisma';
import { LedgerService } from './ledger.service';
import { toBaseCurrency } from '@my-org/shared/math';
import Decimal from 'decimal.js';

export interface CreateTransferInput {
  fromBankAccountId: string;
  toBankAccountId: string;
  amount: string;
  exchangeRate?: string; // Rate to base currency
  transferredAt: Date;
  reference?: string;
  description?: string;
}

@Injectable()
export class BankingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService
  ) {}

  /**
   * Executes an internal transfer between two BankAccounts
   */
  async createTransfer(companyId: string, input: CreateTransferInput) {
    if (input.fromBankAccountId === input.toBankAccountId) {
      throw new BadRequestException('Source and destination bank accounts must be different.');
    }

    const amount = new Decimal(input.amount);
    if (amount.lte(0)) {
      throw new BadRequestException('Transfer amount must be greater than zero.');
    }

    return this.prisma.$transaction(async (tx) => {
      const [fromBank, toBank] = await Promise.all([
        tx.bankAccount.findFirst({ where: { id: input.fromBankAccountId, companyId } }),
        tx.bankAccount.findFirst({ where: { id: input.toBankAccountId, companyId } }),
      ]);

      if (!fromBank || !toBank) {
        throw new NotFoundException('One or both bank accounts were not found.');
      }

      const rate = input.exchangeRate || '1';
      const baseAmount = toBaseCurrency(amount.toString(), rate);
      const desc = input.description || `Transfer from ${fromBank.name} to ${toBank.name}`;

      // 1. Outgoing transaction on source bank
      const outTx = await tx.transaction.create({
        data: {
          companyId,
          type: 'TRANSFER',
          bankAccountId: fromBank.id,
          paidAt: input.transferredAt,
          amount: amount.negated().toFixed(4),
          currencyCode: fromBank.currencyCode,
          currencyRate: rate,
          reference: input.reference,
          description: desc,
        },
      });

      // 2. Incoming transaction on destination bank
      await tx.transaction.create({
        data: {
          companyId,
          type: 'TRANSFER',
          bankAccountId: toBank.id,
          paidAt: input.transferredAt,
          amount: amount.toFixed(4),
          currencyCode: toBank.currencyCode,
          currencyRate: rate,
          reference: input.reference,
          description: desc,
        },
      });

      // 3. Single balanced Double-Entry Journal Entry
      return this.ledger.postEntry(tx, {
        companyId,
        date: input.transferredAt,
        description: desc,
        reference: input.reference,
        transactionId: outTx.id,
        lines: [
          {
            accountId: toBank.accountId,
            debit: baseAmount,
            credit: '0',
            description: `Transfer in: ${toBank.name}`,
          },
          {
            accountId: fromBank.accountId,
            debit: '0',
            credit: baseAmount,
            description: `Transfer out: ${fromBank.name}`,
          },
        ],
      });
    });
  }

  /**
   * Computes live book balance for a BankAccount from its linked LedgerLines + Opening Balance
   */
  async getBankAccountBalance(companyId: string, bankAccountId: string, asOfDate?: Date) {
    const bank = await this.prisma.bankAccount.findFirst({
      where: { id: bankAccountId, companyId },
    });
    if (!bank) throw new NotFoundException('Bank account not found.');

    const sums = await this.prisma.ledgerLine.aggregate({
      where: {
        accountId: bank.accountId,
        journalEntry: {
          companyId,
          ...(asOfDate ? { date: { lte: asOfDate } } : {}),
        },
      },
      _sum: { debit: true, credit: true },
    });

    const opening = new Decimal(bank.openingBalance.toString());
    const debits = new Decimal(sums._sum.debit?.toString() || 0);
    const credits = new Decimal(sums._sum.credit?.toString() || 0);

    // Bank accounts are ASSET accounts (Debit increases balance, Credit decreases)
    const currentBalance = opening.add(debits).sub(credits);

    return {
      bankAccountId: bank.id,
      name: bank.name,
      currencyCode: bank.currencyCode,
      openingBalance: opening.toFixed(4),
      currentBalance: currentBalance.toFixed(4),
    };
  }
}
Use code with caution.

2. Master ACCOUNTING_SKILL.md File (Copy-Paste Ready)

Save this file at the root of your Nx workspace (or in .cursor/rules/accounting.mdc / .claude/skills/accounting/SKILL.md). It consolidates every architectural rule, database rule, and workflow boundary we designed.
markdown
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
- `packages/accounting` (`scope:backend`, `type:domain`): Core NestJS domain services (`LedgerService`, `DocumentPostingService`, `BillPostingService`, `BankingService`, `ReversalService`, `ReportingService`).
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
Use code with caution.

Here are the final two modules to round out your full-stack Akaunting system: the React Financial Reports Dashboard (apps/frontend/src/features/reports) for rendering Trial Balance, Profit & Loss, and Balance Sheet statements, and the Recurring Invoices & Scheduled Billing Engine (packages/accounting) using @nestjs/schedule.

1. React Financial Reports UI (apps/frontend/src/features/reports/FinancialReportsPage.tsx)

Instruct your agent to render financial statements strictly from the ReportingService API endpoints using TanStack Query, displaying accounting balance verification badges (Balanced vs. Out of Balance) and tabular formatting.
tsx
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

type ReportTab = 'trial-balance' | 'profit-loss' | 'balance-sheet';

interface AccountRow {
  accountId: string;
  code: string;
  name: string;
  type: string;
  totalDebit: string;
  totalCredit: string;
  netBalance: string;
}

export function FinancialReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>('profit-loss');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), 0, 1).toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['reports', activeTab, startDate, endDate],
    queryFn: async () => {
      const params =
        activeTab === 'profit-loss'
          ? `startDate=${startDate}&endDate=${endDate}`
          : `asOfDate=${endDate}`;
      const res = await fetch(`/api/reports/${activeTab}?${params}`);
      if (!res.ok) throw new Error('Failed to load financial report');
      return res.json();
    },
  });

  return (
    <div className="space-y-6 p-6">
      {/* Header & Date Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('profit-loss')}
            className={`rounded px-4 py-2 text-sm font-medium ${
              activeTab === 'profit-loss' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Profit & Loss
          </button>
          <button
            onClick={() => setActiveTab('balance-sheet')}
            className={`rounded px-4 py-2 text-sm font-medium ${
              activeTab === 'balance-sheet' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Balance Sheet
          </button>
          <button
            onClick={() => setActiveTab('trial-balance')}
            className={`rounded px-4 py-2 text-sm font-medium ${
              activeTab === 'trial-balance' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Trial Balance
          </button>
        </div>

        <div className="flex items-center gap-3 text-sm">
          {activeTab === 'profit-loss' && (
            <label className="flex items-center gap-1.5">
              <span>From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded border p-1.5"
              />
            </label>
          )}
          <label className="flex items-center gap-1.5">
            <span>{activeTab === 'profit-loss' ? 'To:' : 'As of:'}</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded border p-1.5"
            />
          </label>
        </div>
      </div>

      {isLoading && <p className="text-sm text-gray-500">Calculating ledger balances...</p>}
      {error && <p className="text-sm text-red-600">Error loading financial report.</p>}

      {/* 1. Profit & Loss View */}
      {data && activeTab === 'profit-loss' && (
        <div className="space-y-6 rounded-lg border bg-white p-6">
          <SectionTable title="Income" rows={data.income} totalLabel="Total Income" totalValue={data.totalIncome} />
          <SectionTable title="Expenses" rows={data.expenses} totalLabel="Total Expenses" totalValue={data.totalExpenses} />
          <div className="flex justify-between border-t-2 border-gray-800 pt-3 text-lg font-bold">
            <span>Net Profit</span>
            <span className="font-mono">{data.netProfit}</span>
          </div>
        </div>
      )}

      {/* 2. Balance Sheet View */}
      {data && activeTab === 'balance-sheet' && (
        <div className="space-y-6 rounded-lg border bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Balance Sheet</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                data.isBalanced ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}
            >
              {data.isBalanced ? 'Assets = Liabilities + Equity' : 'Unbalanced'}
            </span>
          </div>
          <SectionTable title="Assets" rows={data.assets} totalLabel="Total Assets" totalValue={data.totalAssets} />
          <SectionTable title="Liabilities" rows={data.liabilities} totalLabel="Total Liabilities" totalValue={data.totalLiabilities} />
          <SectionTable
            title="Equity"
            rows={[
              ...data.equity,
              {
                accountId: 'current-earnings',
                code: '3999',
                name: 'Current Period Earnings',
                type: 'EQUITY',
                totalDebit: '0',
                totalCredit: '0',
                netBalance: data.currentYearEarnings,
              },
            ]}
            totalLabel="Total Equity"
            totalValue={data.totalEquity}
          />
        </div>
      )}

      {/* 3. Trial Balance View */}
      {data && activeTab === 'trial-balance' && (
        <div className="rounded-lg border bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Trial Balance</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                data.isBalanced ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}
            >
              {data.isBalanced ? 'Debits = Credits' : 'Out of Balance'}
            </span>
          </div>
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-gray-500">
                <th className="py-2">Code</th>
                <th className="py-2">Account</th>
                <th className="py-2 text-right">Debit</th>
                <th className="py-2 text-right">Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.accounts.map((acc: AccountRow) => (
                <tr key={acc.accountId}>
                  <td className="py-2 font-mono text-gray-600">{acc.code}</td>
                  <td className="py-2">{acc.name}</td>
                  <td className="py-2 text-right font-mono">{acc.totalDebit}</td>
                  <td className="py-2 text-right font-mono">{acc.totalCredit}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-800 font-bold">
                <td colSpan={2} className="py-2">Totals</td>
                <td className="py-2 text-right font-mono">{data.totalDebits}</td>
                <td className="py-2 text-right font-mono">{data.totalCredits}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function SectionTable({
  title,
  rows,
  totalLabel,
  totalValue,
}: {
  title: string;
  rows: AccountRow[];
  totalLabel: string;
  totalValue: string;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">{title}</h3>
      <div className="divide-y divide-gray-100 border-t border-b">
        {rows.map((row) => (
          <div key={row.accountId} className="flex justify-between py-2 text-sm">
            <span>
              <span className="mr-2 font-mono text-gray-500">{row.code}</span>
              {row.name}
            </span>
            <span className="font-mono">{row.netBalance}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between pt-2 text-sm font-semibold">
        <span>{totalLabel}</span>
        <span className="font-mono">{totalValue}</span>
      </div>
    </div>
  );
}
Use code with caution.

2. Recurring Invoices & Cron Scheduler (packages/accounting/src/recurring.service.ts)

Akaunting supports automated recurring schedules for subscriptions and retainers. Add a RecurringSchedule model to Prisma and run a daily NestJS cron job that clones templates into DRAFT or auto-SENT documents.

Prisma Schema Addition

prisma
enum RecurringFrequency {
  WEEKLY
  MONTHLY
  QUARTERLY
  YEARLY
}

model RecurringSchedule {
  id           String             @id @default(uuid())
  companyId    String
  company      Company            @relation(fields: [companyId], references: [id], onDelete: Cascade)
  templateDocId String            // Points to a template Document
  frequency    RecurringFrequency
  nextRunDate  DateTime
  endDate      DateTime?
  autoSend     Boolean            @default(false)
  isActive     Boolean            @default(true)
  createdAt    DateTime           @default(now())

  @@index([isActive, nextRunDate])
}
Use code with caution.

NestJS Cron Service (recurring.service.ts)

typescript
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@my-org/backend/prisma';
import { DocumentPostingService } from './document-posting.service';

@Injectable()
export class RecurringService {
  private readonly logger = new Logger(RecurringService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly invoicePosting: DocumentPostingService
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async processDueSchedules() {
    const now = new Date();
    const dueSchedules = await this.prisma.recurringSchedule.findMany({
      where: {
        isActive: true,
        nextRunDate: { lte: now },
      },
    });

    for (const schedule of dueSchedules) {
      try {
        await this.generateFromSchedule(schedule.id, now);
      } catch (err) {
        this.logger.error(`Failed recurring schedule ${schedule.id}`, err);
      }
    }
  }

  async generateFromSchedule(scheduleId: string, runDate: Date) {
    const newDoc = await this.prisma.$transaction(async (tx) => {
      const schedule = await tx.recurringSchedule.findUniqueOrThrow({
        where: { id: scheduleId },
      });

      const template = await tx.document.findFirstOrThrow({
        where: { id: schedule.templateDocId, companyId: schedule.companyId },
        include: { items: { include: { taxes: true } } },
      });

      const docCount = await tx.document.count({
        where: { companyId: schedule.companyId, type: template.type },
      });
      const prefix = template.type === 'INVOICE' ? 'INV' : 'BILL';
      const documentNumber = `${prefix}-${String(docCount + 1).padStart(5, '0')}`;

      const termMs = template.dueDate.getTime() - template.issueDate.getTime();
      const dueDate = new Date(runDate.getTime() + Math.max(0, termMs));

      const created = await tx.document.create({
        data: {
          companyId: template.companyId,
          type: template.type,
          documentNumber,
          status: 'DRAFT',
          contactId: template.contactId,
          issueDate: runDate,
          dueDate,
          currencyCode: template.currencyCode,
          currencyRate: template.currencyRate,
          subtotal: template.subtotal,
          discountTotal: template.discountTotal,
          taxTotal: template.taxTotal,
          totalAmount: template.totalAmount,
          notes: template.notes,
          items: {
            create: template.items.map((item) => ({
              itemId: item.itemId,
              accountId: item.accountId,
              name: item.name,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              discount: item.discount,
              taxAmount: item.taxAmount,
              lineTotal: item.lineTotal,
              taxes: {
                create: item.taxes.map((t) => ({
                  taxRateId: t.taxRateId,
                  name: t.name,
                  amount: t.amount,
                })),
              },
            })),
          },
        },
      });

      const nextRunDate = this.advanceDate(schedule.nextRunDate, schedule.frequency);
      const isStillActive = !schedule.endDate || nextRunDate <= schedule.endDate;

      await tx.recurringSchedule.update({
        where: { id: schedule.id },
        data: {
          nextRunDate,
          isActive: isStillActive,
        },
      });

      return { created, autoSend: schedule.autoSend, companyId: schedule.companyId };
    });

    // Automatically post to General Ledger if autoSend is enabled
    if (newDoc.autoSend && newDoc.created.type === 'INVOICE') {
      await this.invoicePosting.markInvoiceSent(newDoc.companyId, newDoc.created.id);
    }

    return newDoc.created;
  }

  private advanceDate(date: Date, frequency: 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY'): Date {
    const next = new Date(date);
    if (frequency === 'WEEKLY') next.setDate(next.getDate() + 7);
    if (frequency === 'MONTHLY') next.setMonth(next.getMonth() + 1);
    if (frequency === 'QUARTERLY') next.setMonth(next.getMonth() + 3);
    if (frequency === 'YEARLY') next.setFullYear(next.getFullYear() + 1);
    return next;
  }
}
Use code with caution.

Here are the final two enterprise layers for your Akaunting-style Nx monorepo: Role-Based Access Control (RBAC) for multi-user companies (Owner, Accountant, Bookkeeper, Viewer) and PDF Invoice Generation & Email Dispatch (apps/api/src/modules/documents).

1. Role-Based Access Control (RBAC)

In multi-user accounting software, bookkeepers can draft invoices and record daily receipts, while only Accountants or Owners can approve journal entries, void posted documents, or modify the Chart of Accounts.

A. Prisma Schema Addition (packages/backend/prisma/schema.prisma)

prisma
enum CompanyRole {
  OWNER       // Full access including billing, company settings, and user management
  ACCOUNTANT  // Full ledger access, approving/voiding documents, Chart of Accounts, reports
  BOOKKEEPER  // Create DRAFT invoices/bills, record payments, manage contacts/items
  VIEWER      // Read-only access to dashboards and financial reports
}

model User {
  id        String        @id @default(uuid())
  email     String        @unique
  name      String
  password  String
  createdAt DateTime      @default(now())
  companies CompanyUser[]
}

model CompanyUser {
  id        String      @id @default(uuid())
  userId    String
  user      User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  companyId String
  company   Company     @relation(fields: [companyId], references: [id], onDelete: Cascade)
  role      CompanyRole @default(BOOKKEEPER)

  @@unique([userId, companyId])
}
Use code with caution.

B. NestJS Roles Decorator & Guard (apps/api/src/common/guards/roles.guard.ts)

typescript
import { SetMetadata, Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CompanyRole } from '@prisma/client';

export const ROLES_KEY = 'company_roles';
export const RequireRoles = (...roles: CompanyRole[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class CompanyRolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<CompanyRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const userRole: CompanyRole | undefined = request.user?.role;

    if (!userRole || !requiredRoles.includes(userRole)) {
      throw new ForbiddenException(
        `Action requires one of the following roles: ${requiredRoles.join(', ')}`
      );
    }

    return true;
  }
}
Use code with caution.

C. Permission Matrix for the AI Agent

Instruct the agent to decorate controller endpoints using this matrix:

Action / Endpoint	OWNER	ACCOUNTANT	BOOKKEEPER	VIEWER
View Reports (P&L, Balance Sheet)	Yes	Yes	Yes	Yes
Create / Edit DRAFT Invoice or Bill	Yes	Yes	Yes	No
Record Customer/Vendor Payment	Yes	Yes	Yes	No
Approve (SENT/RECEIVED) & Post to Ledger	Yes	Yes	No	No
Void / Reverse Posted Entry	Yes	Yes	No	No
Edit Chart of Accounts or Tax Rates	Yes	Yes	No	No
Manage Company Settings & Users	Yes	No	No	No


2. PDF Generation & Email Dispatch (packages/backend/documents-export)

Keep PDF generation deterministic on the backend using pdfkit (zero browser/Chromium overhead in Docker containers) so invoices, receipts, and financial reports render identically across environments.

A. InvoicePdfService (packages/backend/documents-export/src/invoice-pdf.service.ts)

typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@my-org/backend/prisma';
import PDFDocument from 'pdfkit';

@Injectable()
export class InvoicePdfService {
  constructor(private readonly prisma: PrismaService) {}

  async generateInvoiceBuffer(companyId: string, documentId: string): Promise<Buffer> {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, companyId },
      include: {
        company: true,
        contact: true,
        items: true,
      },
    });

    if (!doc) throw new NotFoundException('Document not found.');

    return new Promise((resolve, reject) => {
      const pdf = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];

      pdf.on('data', (chunk) => chunks.push(chunk));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);

      // 1. Company & Document Header
      pdf.fontSize(20).font('Helvetica-Bold').text(doc.company.name, 50, 50);
      if (doc.company.taxNumber) {
        pdf.fontSize(10).font('Helvetica').text(`Tax ID: ${doc.company.taxNumber}`, 50, 75);
      }

      pdf.fontSize(18).font('Helvetica-Bold').text(doc.type, 400, 50, { align: 'right' });
      pdf.fontSize(10).font('Helvetica').text(`# ${doc.documentNumber}`, 400, 75, { align: 'right' });
      pdf.text(`Status: ${doc.status}`, 400, 90, { align: 'right' });

      // 2. Billing Info & Dates
      pdf.moveDown(3);
      const infoTop = 130;
      pdf.font('Helvetica-Bold').text('Bill To:', 50, infoTop);
      pdf.font('Helvetica').text(doc.contact.name, 50, infoTop + 15);
      if (doc.contact.email) pdf.text(doc.contact.email, 50, infoTop + 30);
      if (doc.contact.address) pdf.text(doc.contact.address, 50, infoTop + 45);

      pdf.text(`Issue Date: ${doc.issueDate.toISOString().split('T')[0]}`, 350, infoTop, { align: 'right' });
      pdf.text(`Due Date: ${doc.dueDate.toISOString().split('T')[0]}`, 350, infoTop + 15, { align: 'right' });
      pdf.text(`Currency: ${doc.currencyCode}`, 350, infoTop + 30, { align: 'right' });

      // 3. Line Items Table Header
      let y = 220;
      pdf.font('Helvetica-Bold');
      pdf.text('Item', 50, y);
      pdf.text('Qty', 280, y, { width: 50, align: 'right' });
      pdf.text('Price', 340, y, { width: 80, align: 'right' });
      pdf.text('Total', 430, y, { width: 110, align: 'right' });
      pdf.moveTo(50, y + 15).lineTo(540, y + 15).stroke();

      // 4. Line Item Rows
      y += 25;
      pdf.font('Helvetica');
      for (const item of doc.items) {
        pdf.text(item.name, 50, y, { width: 220 });
        pdf.text(item.quantity.toFixed(2), 280, y, { width: 50, align: 'right' });
        pdf.text(item.unitPrice.toFixed(2), 340, y, { width: 80, align: 'right' });
        pdf.text(item.lineTotal.toFixed(2), 430, y, { width: 110, align: 'right' });
        y += 22;
      }

      // 5. Totals Block
      pdf.moveTo(320, y + 5).lineTo(540, y + 5).stroke();
      y += 15;
      pdf.text('Subtotal:', 320, y, { width: 100, align: 'right' });
      pdf.text(`${doc.currencyCode} ${doc.subtotal.toFixed(2)}`, 430, y, { width: 110, align: 'right' });

      y += 18;
      pdf.text('Tax:', 320, y, { width: 100, align: 'right' });
      pdf.text(`${doc.currencyCode} ${doc.taxTotal.toFixed(2)}`, 430, y, { width: 110, align: 'right' });

      y += 20;
      pdf.font('Helvetica-Bold').fontSize(12);
      pdf.text('Total:', 320, y, { width: 100, align: 'right' });
      pdf.text(`${doc.currencyCode} ${doc.totalAmount.toFixed(2)}`, 430, y, { width: 110, align: 'right' });

      if (doc.notes) {
        pdf.fontSize(9).font('Helvetica').text(`Notes: ${doc.notes}`, 50, y + 50);
      }

      pdf.end();
    });
  }
}
Use code with caution.

B. Controller Download Endpoint (apps/api/src/modules/accounting/documents.controller.ts)

typescript
@Get(':id/pdf')
@ApiOperation({ summary: 'Download Invoice or Bill as a PDF document' })
async downloadPdf(@Req() req: any, @Param('id') id: string, @Res() res: Response) {
  const buffer = await this.pdfService.generateInvoiceBuffer(req.user.companyId, id);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="document-${id}.pdf"`,
    'Content-Length': buffer.length,
  });
  res.end(buffer);
}
Use code with caution.

3. Complete End-to-End Architecture Summary

Your agent now has a complete, end-to-end blueprint across the entire Nx workspace:
1. Database & Multi-Tenancy (packages/backend/prisma): Decimal(19, 4) financial columns, Chart of Accounts seeder, RBAC CompanyUser roles, and automatic AsyncLocalStorage tenant filtering.
2. Shared Math & Contracts (packages/shared/*): Zero-float decimal.js tax/total calculator and Zod validation schemas shared between client and server.
3. Double-Entry Core (packages/accounting): Balanced LedgerService, Invoice & Bill posting triggers, Bank Transfers, Immutable Reversals, Cron Recurring Billing, and Ledger-derived Financial Reports.
4. API & Frontend (apps/api & apps/web): Guarded NestJS controllers, PDF generation, dynamic React line-item forms, and Financial Statement views.
