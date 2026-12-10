# OVDS — Companies & Modules/Apps: Dashboard + CLI Management

> **Status:** Gap analysis completed against the live codebase, with the
> safe fixes applied (see §7). Supersedes the Tigrinya working note
> `docs/ኣብ Akaunting ካምፓኒታት (Companies) ከምኡ’ውን ሞ.md` as the English
> reference. Akaunting terms are used only as a comparison baseline;
> OVDS already implements most of the same concepts under its own names.

## 0. Quick start

### Dashboard (web UI)

| Task | Where |
|---|---|
| Create / edit / delete a company | **Settings → Companies** (`/companies`, alias `/settings/companies`) → *New Company* |
| Switch active company | Sidebar company block → pick a company (or *Manage Companies*) |
| Company general settings (logo, TIN, address, fiscal year) | **Settings → Company Profile** (`/settings/company-profile`) and **Settings** (`/settings`) |
| Enable / disable system modules per company | **Settings → Modules** (`/settings/modules`) |
| Install / uninstall marketplace apps | **Settings → App Store** (`/settings/app-store`, alias `/app-store`) |
| Country VAT modules | **Tax → VAT → Module Store** (`/tax/vat/store`) |
| License status | **Settings → License** (`/settings/license`) |

### CLI (terminal)

```bash
# 1. Get a JWT for an ADMIN / SUPERADMIN user, then export it
export OVDS_API_URL=http://localhost:4000/api   # backend global prefix is `api`, default port 4000
export OVDS_TOKEN=<access-token>

node scripts/ovds-cli.mjs company list
node scripts/ovds-cli.mjs company create --name "Acme Trading PLC" --type PLC --tin 0001234567 --currency ETB
node scripts/ovds-cli.mjs module list
node scripts/ovds-cli.mjs module:enable payroll --company-id <company-uuid>   # super-admin only to target another tenant
node scripts/ovds-cli.mjs app list --free
node scripts/ovds-cli.mjs license status
```

Or via the root script: `pnpm ovds:cli company list`. Run
`node scripts/ovds-cli.mjs --help` for the full command list. The CLI is
zero-dependency (Node ≥ 18 global `fetch`) and also accepts artisan-style
commands (`module:enable`, `module:disable`, `company:list`, …).

---

## 1. Architecture as-is (Akaunting concept → OVDS reality)

OVDS is a **Hybrid Multi-Tenant Modular** system — the same shape as
Akaunting (you operate it as a SaaS service provider; clients may also
download and self-host it), built with Nx + React + NestJS + Prisma:

| Akaunting concept | OVDS equivalent | Evidence |
|---|---|---|
| Company (tenant) | `Company` model (MySQL main schema) | `packages/database/prisma/schema.prisma:869` |
| User belongs to many companies (`CompanyUser`) | ❌ Not yet — single `User.companyId` FK (gap G1) | `schema.prisma` `model User` (line 2859) |
| Tenant isolation via `x-company-id` | `TenantContextInterceptor` + `TENANT_CONTEXT` AsyncLocalStorage; frontend injects the header from `localStorage` | `apps/backend/src/common/tenant-context.middleware.ts`, `apps/frontend/src/services/api.ts:161-172` |
| Module catalog (`Module.alias`) | `Module.key` + hardcoded manifest in `SystemModulesController` | `schema.prisma` `model Module`; `apps/backend/src/platform/system-modules.controller.ts:22-39` |
| Per-company module toggle (`CompanyModule.isEnabled`) | `CompanyModule` (`@@unique([companyId, moduleKey])`) + `ModuleActivationService` (dependency validation + events) | `schema.prisma:3768`; `apps/backend/src/core/module-activation.service.ts` |
| App Store apps | Separate `App` + `AppInstallation` models + on-premise ZIP download pipeline | `apps/backend/src/platform/appstore.controller.ts`, `module-download.service.ts` |
| Country/regional modules | `TenantVatModule` + `VatModuleGuard` | `apps/backend/src/ovds/vat/guards/vat-module.guard.ts` |
| API key / license for on-premise | RSA-signed offline license (`LicenseActivation`, `AirGappedLicenseService`) + `scripts/sign-license.mjs` | `apps/backend/src/settings/licensing/licensing.controller.ts:230-301` |
| Subscription billing | `MonetizationProduct` / `MonetizationSubscription`; Chapa + Telebirr services in `payment-gateway/` | `apps/backend/src/settings/licensing/licensing.controller.ts` |
| `php artisan module:*` | `scripts/ovds-cli.mjs` (this change) | `scripts/ovds-cli.mjs` |

**Canonical decision (read this before adding code):** OVDS has *three*
parallel module systems. Do not add a fourth.

1. **System modules** — `Module` + `CompanyModule`, toggled via
   `/api/system/modules/toggle`. This is the Akaunting "Apps enabled for
   this company" concept. ✅ Canonical for built-in features.
2. **Marketplace apps** — `App` + `AppInstallation`, browsed in the App
   Store page, installed via `/api/appstore/installations` (cloud) or the
   module-download ZIP pipeline (on-premise, requires a marketplace API
   key). ✅ Canonical for downloadable add-ons.
3. **Country VAT modules** — `TenantVatModule`, enforced by
   `VatModuleGuard`. ✅ Canonical for VAT jurisdictions only.

The legacy duplicate `POST /api/settings/modules/enable|disable`
(`SettingsService.enableModule`) writes the same `CompanyModule` table —
prefer `/api/system/modules/toggle` (it validates dependencies and emits
events) and treat the settings pair as deprecated.

---

## 2. Managing Companies

### 2.1 Data model

`Company` (`packages/database/prisma/schema.prisma:869`) already carries
everything Akaunting's company settings need: `name` (unique),
`subdomain`, `type` (PLC / SOLE_PROPRIETOR / PARTNERSHIP / NGO /
GOVERNMENT / SHARE_COMPANY), `tin`, `vatNumber`, `language` (default
`en`), `location`, `currencyCode` (default `ETB`), `logoUrl`,
`fiscalYearStart`, `industry`, `apiKey`, `sectorTemplateId`,
`environment`, `autoUpdate`, `currentVersion`, plus JSON `settings`.
Every transactional table is scoped by `companyId`.

> There is **no `isActive`/status column** — see gap G4. Companies can
> currently only be hard-deleted, never disabled.

### 2.2 Dashboard flows

- **Create:** Sidebar → company block → *Add Company*, or
  Settings → Companies → *New Company* → name, type, TIN, currency,
  environment → *Create Company*. The backend seeds the default module
  catalog for the new company (`ModuleBootstrapService.seedDefaultModules`).
- **Switch:** Sidebar → company block lists your companies with TIN;
  clicking sets the active company (stored in `localStorage`, sent as
  `x-company-id` on every API call). ⚠️ Today this only fully works for
  **super-admins** — normal users belong to one company (gap G1), so the
  interceptor rejects a mismatched `x-company-id` with 403 and data
  stays scoped to the JWT company.
- **Edit / delete:** Settings → Companies table → Edit (pencil) / Delete
  (trash, with confirmation). Delete is permanent and cascades.
- **Settings:** Settings → Company Profile edits logo, TIN/VAT, address,
  fiscal settings for the active company.

Frontend pieces: `apps/frontend/src/pages/Companies.tsx` (CRUD page),
`apps/frontend/src/components/sidebar/CompanySwitcher.tsx` (switcher
panel), `apps/frontend/src/context/businessContext.tsx` (state +
`GET /ovds/companies` bootstrap), routes in `apps/frontend/src/app.tsx`.

### 2.3 API

| Endpoint | Roles | Notes |
|---|---|---|
| `GET /api/companies` | ADMIN, SUPERADMIN, SPURADMIN, FINANCE, EMPLOYEE, ACCOUNTANT | **Canonical (new).** Super-admins see all; others only their own company. `?page&limit&search` |
| `GET /api/companies/:id` | same | Own company or super-admin; 404 across tenants (no existence leak) |
| `POST /api/companies` | ADMIN, SUPERADMIN, SPURADMIN | Whitelisted fields; seeds default modules |
| `PATCH /api/companies/:id` | ADMIN, SUPERADMIN, SPURADMIN | Whitelisted fields |
| `DELETE /api/companies/:id` | SUPERADMIN, SPURADMIN | Hard delete (super-admin only on the canonical surface) |
| `GET/POST/PATCH/DELETE /api/ovds/companies…` | ADMIN / EMPLOYEE | **Legacy** CRM-embedded surface (`OvdsController.ts:766-800` → `CrmService`). Still used by the current frontend page. Its list returns *all* companies to any ADMIN/EMPLOYEE — do not reuse for tenant-scoped work (gap G4) |

### 2.4 CLI

```bash
node scripts/ovds-cli.mjs company list [--search <text>] [--page 1] [--limit 25]
node scripts/ovds-cli.mjs company show <id>
node scripts/ovds-cli.mjs company create --name "Acme Trading PLC" --type PLC --tin 0001234567 --currency ETB
node scripts/ovds-cli.mjs company update <id> --location "Addis Ababa"
node scripts/ovds-cli.mjs company delete <id> --yes     # super-admin token required
```

---

## 3. Managing Modules / Apps

### 3.1 System modules (built-in features)

Dashboard: **Settings → Modules** (`/settings/modules`). API (all under
`JwtAuthGuard`):

| Endpoint | Roles | Purpose |
|---|---|---|
| `GET /api/system/modules` | ADMIN, FINANCE, EMPLOYEE | Catalog + per-company `isEnabled` state (16 manifested modules: sales, purchases, banking, items, double-entry, tax, hr, crm, employees, payroll, compliance, …) |
| `GET /api/system/modules/:name` | same | One module + company state |
| `POST /api/system/modules/toggle` | ADMIN | `{ moduleName, enabled, settings? }` — validates dependencies via `ModuleBootstrapService`, then `ModuleActivationService.activate/deactivateModule` (emits `module.activated` / `module.deactivated`) |
| `GET /api/system/modules/company/:companyId` | ADMIN | All module states for a specific company (super-admin workflow) |
| `POST /api/system/modules/:name/configure` | ADMIN | Update per-company module settings JSON |
| `POST /api/system/modules/register` | ADMIN | Upsert a module catalog row by key/alias (`{key, displayName?, description?, icon?, isCore?}`) — used by `ovds-cli module create/register` |

````
node scripts/ovds-cli.mjs module list
node scripts/ovds-cli.mjs module enable payroll            # for your JWT company
node scripts/ovds-cli.mjs module:enable payroll <companyId> # artisan-style, super-admin
node scripts/ovds-cli.mjs module check payroll
````

> ⚠️ **Enforcement gap (G5):** enabling/disabling currently gates the
> *UI* (menus, pages, RBAC). Except for VAT country modules
> (`VatModuleGuard`), a disabled module's API endpoints remain callable
> by anyone authenticated. `ModuleGuard` + `@RequireModule('<key>')`
> now exist for opt-in rollout — see §3.4.

### 3.2 Marketplace apps (App Store)

Dashboard: **Settings → App Store**. Two data sources are blended on
that page and must not be confused:

- **Hardcoded presentation catalog** (`CATALOG_APPS` in
  `apps/frontend/src/pages/AppStore.tsx:85` — ratings, featured strips,
  marketing copy). Display only.
- **Real backend state** — `App` rows from `GET /api/appstore/apps` and
  this company's `AppInstallation` rows from
  `GET /api/appstore/installations`.

| Endpoint | Purpose |
|---|---|
| `GET /api/appstore/apps?category&search&free` | Browse active catalog apps |
| `GET /api/appstore/apps/:id` | App by id or slug |
| `GET /api/appstore/installations` | Installed apps for `x-company-id` company |
| `POST /api/appstore/installations` | Install `{ appId }` (id or slug) → status `ACTIVE` |
| `PATCH /api/appstore/installations/:id/config` | Per-installation config JSON |
| `DELETE /api/appstore/installations/:id` | Uninstall = soft-disable (`status: DISABLED`, audit preserved) |

On-premise installs stream the module ZIP to the server
(`ModuleDownloadService`, extracted under `OVDS_MODULES_PATH/<alias>/`)
after the user pastes a marketplace API key (see the *On-Premises
Installation* modal in `AppStore.tsx`).

Paid apps (SaaS): `POST /api/payments/chapa/module-checkout`
(ADMIN/FINANCE, `{appSlug, customerPhone, firstName, lastName, email, companyId?}`)
starts a Chapa checkout priced from `App.price`; on completion the
webhook activates the installation automatically (see gap G9c).
Free apps skip checkout and use `POST /appstore/installations` directly.
**App Store "Buy" button — landed (real-price seed remaining):** the
page's `CATALOG_APPS` entries carry presentation-only price tiers
(`'Free' | 'Pro' | 'Enterprise'`); backend `App` rows now reconcile via
`POST /appstore/apps` (platform super-admin only — App rows are global;
upsert by slug) +
`scripts/seed-app-catalog.mjs` (all 20 entries; dry-run by default).
The page fetches `GET /appstore/apps`, merges ETB `price` by slug into
the cards, and paid apps render **Buy ETB …** → checkout modal
(Chapa/Telebirr, phone/name/email) → `module-checkout` → redirect to
`checkoutUrl`. Remaining: run the seed `--apply` with real ETB
`--pro-price`/`--enterprise-price` values.

````bash
node scripts/ovds-cli.mjs app list --free
node scripts/ovds-cli.mjs app install telebirr-pay --company-id <company-uuid>
node scripts/ovds-cli.mjs app buy telebirr-pay --phone +251911234567 --first Abebe --last Kebede --email abebe@example.com [--gateway telebirr]
node scripts/ovds-cli.mjs app installations
node scripts/ovds-cli.mjs app uninstall <installationId>
node scripts/ovds-cli.mjs company modules <company-uuid>
node scripts/ovds-cli.mjs license refresh
node scripts/ovds-cli.mjs doctor
node scripts/seed-app-catalog.mjs [--apply] [--pro-price 1500 --enterprise-price 5000]
````

### 3.3 Per-company reminder

Modules are enabled **per company**. Enabling *Payroll* for company A
does nothing for company B — switch company (or, as super-admin, pass
`--company-id`) and enable it there too. This matches Akaunting.

### 3.4 Enforcing modules on the API (new `ModuleGuard`)

`apps/backend/src/common/guards/module.guard.ts` +
`apps/backend/src/common/decorators/require-module.decorator.ts`
(registered/exported by `CommonModule`). Opt-in per controller:

```ts
@Controller('inventory')
@UseGuards(JwtAuthGuard, ModuleGuard)
@RequireModule('items')
export class InventoryController { /* … */ }
```

Semantics: no metadata → allow (core routes); super-admin → allow;
otherwise the active company must have `CompanyModule.isEnabled = true`
for the key, else `403 Module "<key>" is not enabled for this company`.
Roll out controller-by-controller behind the existing test suite.
**Pilot landed:** `ItemsController` (`@RequireModule('items')`) with
`ModuleGuard` registered as a provider in `ItemsModule` (required for
DI — `PrismaModule` is global, `CommonModule` is not). Registration
pattern per feature module:
`providers: [..., ModuleGuard]` + `@UseGuards(..., ModuleGuard)`.
**Wave 2 landed (core):** `PurchasesController`, `ProcurementController`,
`ExpenseClaimsController` → `@RequireModule('purchases')`;
`BankingController`, `BankAccountsController`, `BankTransactionsController`,
`ReconciliationController` → `@RequireModule('banking')` (providers in
`PurchasesModule`/`BankingModule`). Run
`scripts/backfill-module-entitlements.mjs` before deploying wave 2 to
any environment with pre-seeding companies.
**Wave 3 landed (HR):** `seedDefaultModules` creates non-core rows with
`isEnabled: false` (`module-bootstrap.service.ts:62`), so the guard now
fails **open** when no `CompanyModule` row exists for the alias (legacy
pre-bootstrap companies) and 403s only on an existing disabled row —
making wave 3 safe to deploy before backfill. Applied:
`@RequireModule('hr')` on hr/employees/departments/attendance/leaves/
shifts/holidays/biometrics/disaster-fund controllers and
`@RequireModule('payroll')` on payroll (provider in `HrModule`); still
run `scripts/backfill-module-entitlements.mjs --modules hr,payroll`
to close legacy tenants (new companies are gated via seeded rows).
**Backfill tooling landed:** `scripts/backfill-module-entitlements.mjs`
(super-admin token, **dry-run by default**, `--apply` to write) ensures
the core set (`sales, purchases, banking, items, double-entry, tax`)
is enabled for every company via `POST /system/modules/toggle`;
run it before guarding core-backed controllers, and extend its
`CORE_MODULES` list per module as each rollout wave lands. The
`--modules a,b,c` flag overrides the target list for non-core waves.

---

## 4. SaaS vs Self-Hosted (one codebase)

| Feature | SaaS (you host) | Self-Hosted (client hosts) |
|---|---|---|
| Compose file | `docker-compose.cloud.yml` (+ scale/shards/security overlays) | `docker-compose.onpremise.yml` (single-tenant, SQLite volume, port 8080→3001) |
| Database | MariaDB/MySQL (`schema.prisma`, `@prisma/adapter-mariadb`) | SQLite (`schema.sqlite.prisma`) — **schema drift is gap G8** |
| Mode flag | `DEPLOYMENT_MODE` (cloud default) | `DEPLOYMENT_MODE=ON_PREMISE_SINGLE` |
| Company limits | Subscription products (`MonetizationProduct`) | Offline RSA license key (`POST /api/licensing/offline-activate`) |
| Module unlock | Payment success → subscription (Chapa/Telebirr in `payment-gateway/`) — auto-enable hook is gap G9 | License payload `registeredModules` auto-enabled on activation |
| Schema variants | 5 Prisma schemas exist (mysql/postgresql/sqlite/base/main) — see G8 | Same |

Reverse proxy: `infra/nginx/nginx.conf`. Release pipeline:
`.github/workflows/cloud-deploy.yml`, `.github/workflows/onpremise-build.yml`
(publish images on tags; clients upgrade with `docker compose pull && docker compose up -d`).

---

## 5. Gap register

Severity: 🔴 blocks Akaunting-parity · 🟠 serious · 🟡 manageable.
Status: **Fixed** = applied in this change · **Migration** = needs a
Prisma schema change + data backfill (specified, intentionally not
applied to the dirty tree blind) · **Roadmap** = planned work.

### G1 🔴 No multi-company membership (`CompanyUser`) — **Fixed (membership resolution landed; per-company roles next)**
`User.companyId` is a single FK (`schema.prisma`, `model User:2859`).
A normal user can belong to exactly one company, so company switching
works fully only for super-admins; everyone else gets 403 from
`TenantContextInterceptor` (`tenant-context.middleware.ts:25-28`) when
the frontend sends a different `x-company-id`, while the UI still
offers the switch.
*Landed:* `CompanyUser` model in canonical `schema.prisma`
(`@@id([userId, companyId])`, `@@map("company_user")`, relations on
`User`/`Company` as `companyUsers`); migration
`20261209000001_add_companyuser_and_company_active` applied to the local
`usc` DB and recorded via `prisma migrate resolve --applied` (table +
backfill from `user.companyId`), client regenerated. The four small
schema variants are legacy Tenant/User stubs with no `Company` model and
are not referenced by `prisma.config.js` — main schema only (see G8).
`TenantContextInterceptor` — previously defined but **never registered**,
now wired globally in `AppModule` — resolves `x-company-id` through
membership rows for non-super-admins (legacy fallback: JWT primary
company when no rows exist); `GET /api/companies` scopes to
primary ∪ memberships; `GET/POST/DELETE /api/companies/:id/members`
manage rows. CLI: `company members <id> [--add <userId> [--role <R>] |
--remove <userId>]`.
*Remaining:* enforce per-company `role` in JWT/guards (rows store it;
global `User.role` still drives RBAC) and surface memberships in the
frontend company switcher (backend list already returns them).

### G2 🟠 `@CompanyId()` ignored the active tenant — **Fixed**
The decorator returned only the JWT company, so e.g.
`SystemModulesController.toggle` for a super-admin operating on a
selected tenant silently acted on their own company. Now resolves
`TENANT_CONTEXT` first, then `x-company-id` for super-admins, then JWT
(`apps/backend/src/common/decorators/company-id.decorator.ts`).

### G3 🟠 Dead "Manage Companies" route — **Fixed**
Sidebar *Manage Companies* / *Add Company* navigated to
`/settings/companies`, which had no route (real routes were
`/companies`, `/settings/multi-company`). Added the
`/settings/companies` alias to the Companies page in
`apps/frontend/src/app.tsx`.

### G4 🟠 No canonical companies API; no disable/bulk — **Fixed**
Companies CRUD existed only inside the CRM-embedded
`/api/ovds/companies` (`OvdsController.ts:766-800`, `CrmService.ts:220-253`):
the list returns **every** company to any ADMIN/EMPLOYEE, payloads are
mass-assigned (`data as any`), and delete is an unconditional hard
delete. `Company` has no enabled/status flag, so Akaunting-style
*Disable* and bulk enable/disable/delete are impossible today.
*Fixed now:* canonical, tenant-scoped, whitelisted
`CompaniesController` at `/api/companies` (§2.3) + CLI; the frontend
(`businessContext.tsx`, `Companies.tsx`) now consumes `/companies`
(legacy `/ovds/companies` retained for other CRM consumers).
*Landed:* `Company.isActive`/`disabledAt` in canonical `schema.prisma`,
shipped in the same migration as G1 (applied locally + recorded via
`migrate resolve`, client regenerated). Endpoints:
`POST /api/companies/:id/disable|enable` and
`POST /api/companies/bulk {ids, isActive}` (super-admin only; `isActive`
is deliberately **not** PATCH-writable, so company admins cannot bypass
the disable gate via `PATCH /companies/:id`); `TenantContextInterceptor` rejects
disabled tenants with 403 for non-super-admins (super-admins bypass so
they can re-enable); on pre-migration DBs it skips the check on P2022,
but other unfiltered Prisma queries still require the migration first —
deploy order in the SQL artifact header stands.

### G5 🟠 Disabled modules are not enforced server-side — **Fixed for core+HR+CRM (compliance/inventory/appstore next)**
No generic `ModuleGuard` existed; only `VatModuleGuard` (country VAT)
checks activation. UI hiding is not enforcement.
*Now:* `ModuleGuard` + `@RequireModule` (§3.4), registered in
`CommonModule`. Applied to items (pilot), purchases ×3 + banking ×4
(core wave), HR wave 3: `hr.controller`, employees, departments,
attendance, leaves, shifts, holidays, biometrics, disaster-fund →
`@RequireModule('hr')`; payroll → `@RequireModule('payroll')`
(provider registered in `HrModule`); and the CRM wave: `CrmController`
+ `LoyaltyController` → `@RequireModule('crm')` (provider registered
in `CrmModule`). `module.guard.spec.ts` covers no-metadata, super-admin
bypass, enabled/disabled rows, missing-row fail-open, strict mode, and
membership-header resolution (8 tests).
*Migration path:* the guard fails **open** when a company has no
`CompanyModule` row for the alias (legacy pre-bootstrap companies) and
403s only when a row exists and is disabled — so waves are safe to
deploy before backfill. New companies always get rows from
`seedDefaultModules` and stay gated; run
`scripts/backfill-module-entitlements.mjs` (core set, or
`--modules hr,payroll,crm`) to close legacy tenants.
*Remaining:* compliance/inventory/appstore controller waves.

### G6 🟠 Three module systems + duplicate toggle path — **Documented + deprecated markers**
`Module/CompanyModule` vs `App/AppInstallation` vs `TenantVatModule`,
plus legacy `SettingsService.enableModule` duplicating the toggle.
Canonical decision in §1. The legacy settings toggle is now marked
`@deprecated` (service JSDoc + Swagger `deprecated: true` on
`POST /api/settings/modules/enable|disable`); removal is a follow-up
once callers migrate. *Next:* feed the
App Store page from backend `App` rows instead of the hardcoded
`CATALOG_APPS` presentation list (keep it only as marketing fallback).

### G7 🟡 No unified CLI — **Fixed (+ module scaffolder)**
Only one-off scripts existed (`sign-license.mjs`,
`generate-license-keys.mjs`, `seed-e2e-tenants.mjs`,
`scaffold-domain.mjs`). *Now:* `scripts/ovds-cli.mjs` (+ `pnpm ovds:cli`)
covering companies, modules, apps, license, health (§0/§2.4/§3), plus
`module register <alias>` (upserts the `Module` catalog row via the new
ADMIN-only `POST /api/system/modules/register`) and
`module create <alias> "<Display Name>" [--execute]` (prints — or with
`--execute` runs — the Nx Nest/React library scaffold commands for
`packages/modules/<alias>-{api,ui}`, then registers the module).

### G8 🟡 Five drifting Prisma schemas — **Roadmap (drift check now runs vs DB; usc drift found)**
`schema.prisma` (MySQL, live), `schema.mysql.prisma`,
`schema.postgresql.prisma`, `schema.sqlite.prisma` (on-premise),
`schema.base.prisma`, plus `generated/client/schema.prisma`. The four
small variants hold only legacy Tenant/User stubs (no `Company` model)
and are not referenced by `prisma.config.js` — `schema.prisma` is
canonical; treat the stubs as deprecated. Any model
change (G1, G4) must land in all variants or on-premise silently
diverges. *Now:* `scripts/check-migration-drift.mjs` is repaired
(it previously contained TypeScript syntax in a `.mjs` file and would
have false-reported drift): it lists the 44 on-disk Prisma migrations
and honestly exits `2` (incomplete) when no `DATABASE_URL` is provided
instead of reporting every migration as unapplied.
*DB run (local `usc`):* the check now resolves the generated client via
`packages/database/node_modules` (pnpm store copy — the root copy is a
different, ungenerated instance) and constructs it with the
`PrismaMariaDb` adapter (Prisma 7 requirement, same as backend
`PrismaService`), so the DB comparison completes. Result: 45 migrations
on disk, 71 applied rows in `_prisma_migrations`, **1 on disk not
applied** (`20260816_tenant_scoping_extended`), **26 applied-but-missing-
from-disk** entries (incl. duplicate rows) — the `usc` DB was built by
`db push` + ad-hoc resolves, not `migrate deploy`, so its history
drifted from the migration folders.
*Next:* baseline the DB (rebuild via `migrate deploy` on a fresh DB or
reconcile `_prisma_migrations`), generate dialect variants from one base
in CI and fail on drift; run the check in release pipelines.

### G9 🟡 Licensing/payment wiring incomplete — **Roadmap (verify + refresh + Chapa/Telebirr purchase fixed)**
(a) ~~`GET /api/platform/license/verify` reports only whether
`OFFLINE_PUBLIC_KEY` is set~~ — **fixed:** it now runs real RSA-SHA256
verification via `AirGappedLicenseService.verifyLicense` against the
stored key's bound company and reports `verified`/`isExpired`/
`registeredModules` (note: the service caches successful verifications
per company for the process lifetime). (b) No central "refresh token" endpoint or 14-day offline grace cache
on the API side (activation is stored, expiry checked, but entitlements
are only applied at activation time in `licensing.controller.ts:278-289`).
**Partially fixed:** `POST /api/platform/license/refresh` now re-verifies
the stored key offline and re-applies entitlements (idempotent
`CompanyModule` upserts); when `CENTRAL_SAAS_URL` is set it also
phone-homes `POST {CENTRAL_SAAS_URL}/v1/licensing/refresh-token`
(5s timeout, fail-soft to local grace entitlements) and merges any
`unlockedModules[]` into the stored license. **Central side landed:**
`POST /api/v1/licensing/refresh-token`
(`CentralLicenseController`, no user JWT — the license key is the
credential, but its RSA signature is fully verified and the bound
company must match) returns `{companyId, unlockedModules, expiresAt,
signedToken}`; `signedToken` is a 14-day RS256 entitlement JWT when
`LICENSE_SIGNING_PRIVATE_KEY` is configured centrally, else `null`.
Deploy the cloud with `CENTRAL_SAAS_URL=https://<cloud-host>/api` on
self-hosted instances. **Client grace validation landed:**
`AirGappedLicenseService.verifySignedToken()` (RS256 + `exp` + `iss`
checks, `LICENSE_PUBLIC_KEY` falling back to `OFFLINE_PUBLIC_KEY`) and
`POST /api/licensing/offline-activate` now also accepts
`{ signedToken }` — a verified central token activates entitlements
for its bound company during outages, complementing the static
license-key path. (c) ~~Chapa/Telebirr checkout success does not auto-enable the purchased
module~~ — **fixed for Chapa App purchases:**
`POST /api/payments/chapa/module-checkout` `{companyId?, appSlug, customer…}`
prices from `App.price`, encodes tx `MOD-<companyId>-<appSlug>`, and on
webhook `payment.completed` the `PaymentEventListener` MOD branch
verifies amount vs catalog price, then upserts `AppInstallation`
`ACTIVE` (and `CompanyModule` enabled when the slug is also a system
module key) and notifies the company owner. Free apps still use
`POST /api/appstore/installations`. **Telebirr parity landed:**
`POST /api/payments/telebirr/module-checkout` (same pricing/guards;
company TIN required; `SERVICE_FEE` type) — the listener's MOD branch
is gateway-agnostic and now fail-closed on non-`COMPLETED` statuses
(Telebirr callbacks emit for every verified status).
*Storefront landed:* the App Store page now fetches the real catalogue
from `GET /appstore/apps` (the old `/apps?take=50` path 404'd, so the
slug merge never ran), merges backend ETB `price` into catalog cards,
and paid apps show **Buy ETB …**, opening a checkout modal (gateway
Chapa/Telebirr; phone/name/email) → `module-checkout` → redirect to
`checkoutUrl`.
*Remaining:* operator runs `scripts/seed-app-catalog.mjs --apply` with
real ETB prices so Pro/Enterprise cards become purchasable. Signature
verification in `/verify` (a) and signed entitlement JWT grace (b) are done.

### G10 🟡 Frontend module loading is registry-static — **Roadmap (core-group gating landed)**
Routes are a large static table in `app.tsx` (lazy-loaded per route —
good for bundle size) with visibility governed by RBAC, not by the
company's enabled-module list from `GET /api/system/modules`.
*Now:* `businessContext` fetches enabled module keys for the selected
company (`enabledModuleKeys`, `null` = fail-open) and the sidebar hides
a nav group only when it is mapped (`sales→sales`,
`purchases→purchases`, `inventory→items`, `banking→banking`,
`tax_compliance→tax`, `accounting→double-entry` — all seeded enabled via
`DEFAULT_MODULES.isCore` — plus `crm→crm` and `hr_payroll→[hr,payroll]`;
there is no `employees` catalog key, so HR maps to those two), none of
its mapped modules is enabled, and the enabled list loaded non-empty
(legacy tenants with no entitlement rows stay fail-open). Server-side, the dynamic nav path
(`DynamicNavigationService.getNavTreeForCompany`) already builds items
from enabled `CompanyModule` keys — the frontend gating covers the
static fallback tree and consolidated parents. `ModuleProvider` remains
an empty registry (the main route table does not go through
`ModuleRouter`; VAT has its own bridge).
*Next:* run the G5 backfill (`--modules hr,payroll,crm`) for active
users, drop the non-empty-list guard once every tenant has entitlement
rows; optionally gate route registration the same way.

### G11 🟡 Docs/stack drift — **Roadmap**
`docs/README.md` advertises stack versions that no longer match
`package.json` (e.g. Nx 23/React 19 vs installed Nx 21/React 18), and
there was no English Companies/Modules operator guide — this file.
*Next:* regenerate the stack line from `package.json` in docs CI.

### G12 🟡 Tenant-scoped Prisma is opt-in, not automatic — **Roadmap**
`createTenantSafeClient`/`withCompanyWhere` helpers exist
(`packages/database/src/tenant-scoped.ts`) and `node scripts/audit-tenant-isolation.mjs`
/ `audit-tenant-scoping.mjs` guard regressions, but most services still
pass `companyId` manually. *Next:* finish the `$extends` client rollout
(`tenant-prisma.client.ts`) module by module.

---

## 6. Double-entry, payroll, POS, reports, backup, audit (blueprint cross-check)

Already present in OVDS (not gaps): chart of accounts + journal entries
with balanced debit/credit enforcement in the ledger/accounting
domains; Ethiopian payroll/PIT/pension types and calculators under
`packages/shared/src/hr/` and the `hr` backend module; receipt/POS
pieces in `apps/backend/src/sales/receipt.service.ts`; financial
reports (trial balance / P&L / balance sheet) in
`packages/shared-domains/accounting/`; `AuditLog` model + audit
interceptors; settings export (`GET /api/settings/export`) and
on-premise volume backups. Treat the earlier generic blueprint snippets
(Postgres-flavoured) as reference only — OVDS runs MariaDB/SQLite.

## 7. Changes applied with this document

| # | Change | Files |
|---|---|---|
| 1 | `@CompanyId()` honours validated tenant context | `apps/backend/src/common/decorators/company-id.decorator.ts` |
| 2 | `/settings/companies` route alias (fixes dead sidebar links) | `apps/frontend/src/app.tsx` |
| 3 | Generic `ModuleGuard` + `@RequireModule()` | `apps/backend/src/common/guards/module.guard.ts`, `…/decorators/require-module.decorator.ts`, registered in `common/common.module.ts` |
| 4 | Canonical tenant-scoped `CompaniesController` (`/api/companies`) | `apps/backend/src/platform/companies.controller.ts`, registered in `platform/platform.module.ts` |
| 5 | Unified CLI (`company`/`module`/`app`/`license`/`health`, artisan-style aliases) | `scripts/ovds-cli.mjs`, `pnpm ovds:cli` in `package.json` |
| 6 | This gap document + index row | `docs/COMPANIES-MODULES.md`, `docs/README.md` |
| 7 | Repair of one-character working-tree corruption blocking all typechecks (`=x-engine';` fragment in excise types) | `packages/shared/src/ovds/excise-tax.types.ts` |
| 8 | Real RSA-SHA256 license verification on `GET /api/platform/license/verify` (G9a) | `apps/backend/src/platform/license.controller.ts`, `platform.module.ts` |
| 9 | Duplicate settings module toggle marked `@deprecated` (G6) | `apps/backend/src/settings/settings.service.ts`, `settings.controller.ts` |
| 10 | `POST /api/system/modules/register` + CLI `module register` / `module create [--execute]` scaffolder (G7) | `apps/backend/src/platform/system-modules.controller.ts`, `scripts/ovds-cli.mjs` |
| 11 | Frontend moved to canonical `/companies` (dual-shape parse in `businessContext`, bootstrap-header exclusion in `api.ts`); canonical list aligned to house `paginated()` shape (G4) | `apps/frontend/src/context/businessContext.tsx`, `pages/Companies.tsx`, `services/api.ts`; `apps/backend/src/platform/companies.controller.ts` |
| 12 | `check-migration-drift.mjs` repaired: TS syntax removed, full migration folder names compared, honest exit 2 without `DATABASE_URL` (G8) | `scripts/check-migration-drift.mjs` |
| 13 | Chapa module purchase flow: `POST /payments/chapa/module-checkout` + `MOD-` branch in `PaymentEventListener` (amount-verified activation of `AppInstallation`/`CompanyModule` + owner notification) (G9c) | `apps/backend/src/payment-gateway/chapa.controller.ts`, `payment-event.listener.ts` |
| 14 | Telebirr module-checkout parity + fail-closed `COMPLETED` guard on the MOD branch (G9c) | `apps/backend/src/payment-gateway/telebirr.controller.ts`, `payment-event.listener.ts` |
| 15 | `POST /platform/license/refresh`: offline re-verify + entitlement re-apply + optional central sync merge, fail-soft (G9b) | `apps/backend/src/platform/license.controller.ts` |
| 16 | G1/G4 migration SQL artifact prepared (not applied): `company_user` table + backfill, `company.isActive/disabledAt`, dialect notes + rollback | `packages/database/migrations/20261209000001_add_companyuser_and_company_active.sql` |
| 17 | Central license refresh endpoint `POST /api/v1/licensing/refresh-token` (signature-verified entitlements + optional 14-day RS256 signed token) (G9b) | `apps/backend/src/settings/licensing/central-license.controller.ts`, `settings.module.ts`; client merge accepts nested shape (`license.controller.ts`) |
| 18 | Sidebar module gating for core-mapped groups + `enabledModuleKeys` fetch in `businessContext` (fail-open) (G10) | `apps/frontend/src/context/businessContext.tsx`, `components/sidebar/index.tsx` |
| 19 | Dry-run core-entitlement backfill script (G5 rollout tooling); same TS-in-.mjs repair applied to `seed-e2e-tenants.mjs` | `scripts/backfill-module-entitlements.mjs`, `scripts/seed-e2e-tenants.mjs` |
| 20 | `ModuleGuard` pilot on `ItemsController` (`@RequireModule('items')`, provider registered in `ItemsModule`) (G5) | `apps/backend/src/items/items.controller.ts`, `items.module.ts` |
| 21 | G10 clarified: backend dynamic nav already module-aware (`DynamicNavigationService`); App Store Buy button blocker documented (catalog tiers ≠ backend slugs/prices) | `docs/COMPANIES-MODULES.md` (§3.2, G10) |
| 22 | `ModuleGuard` wave 2 (core): purchases ×3 + banking ×4 controllers, providers in `PurchasesModule`/`BankingModule` (G5) | `apps/backend/src/purchases/*`, `apps/backend/src/banking/*` |
| 23 | Signed-token grace validation: `verifySignedToken()` + `{signedToken}` offline-activate path (G9b) | `apps/backend/src/core/licensing/air-gapped-license.service.ts`, `settings/licensing/licensing.controller.ts` |
| 24 | CLI: `license refresh`, `app buy <slug>` (Chapa/Telebirr checkout), `company modules <id>` | `scripts/ovds-cli.mjs` |
| 25 | CLI: `doctor` (node/api/token checks, JWT role/expiry hint, health + companies + modules probes, exit 1 on failure) + `module list --enabled-only` client filter | `scripts/ovds-cli.mjs` |
| 26 | App catalogue upsert `POST /appstore/apps` (platform super-admin only — App rows are global;
upsert by slug) + catalog seed script: dry-run default, `--apply`, `--pro-price`/`--enterprise-price` ETB placeholders (12 Free / 7 Pro / 1 Enterprise) (G9 catalog half) | `apps/backend/src/platform/appstore.controller.ts`, `scripts/seed-app-catalog.mjs` |
| 27 | Backfill script gains `--modules a,b,c` override → non-core waves (e.g. `hr,payroll,employees`) before `ModuleGuard` wave 3 (G5) | `scripts/backfill-module-entitlements.mjs` |
| 28 | G1+G4 schema in canonical `schema.prisma` (`Company.isActive/disabledAt`, `CompanyUser`); migration `20261209000001_...` applied to local `usc` DB + recorded (`migrate resolve --applied`), Prisma client regenerated (G1/G4) | `packages/database/prisma/schema.prisma`, `prisma/migrations/20261209000001_add_companyuser_and_company_active/`, `migrations/20261209000001_...sql` |
| 29 | `TenantContextInterceptor` registered globally (was never wired); membership-aware `x-company-id` resolution + disabled-tenant 403 (P2022 pre-migration skip) (G1/G4) | `apps/backend/src/common/tenant-context.middleware.ts`, `apps/backend/src/app.module.ts` |
| 30 | Companies API: `POST /:id/disable|enable`, `POST /bulk`, `GET/POST/DELETE /:id/members`; membership-scoped list + `assertOwnOrSuper` (G1/G4) | `apps/backend/src/platform/companies.controller.ts` |
| 31 | CLI: `company disable|enable|bulk|members` | `scripts/ovds-cli.mjs` |
| 32 | `ModuleGuard` wave 3 (HR): 9 controllers → `@RequireModule('hr')`, payroll → `'payroll'`, provider in `HrModule`; guard now fails open when no entitlement row exists (legacy migration path) (G5) | `apps/backend/src/hr/**`, `apps/backend/src/hr/hr.module.ts`, `apps/backend/src/common/guards/module.guard.ts` |
| 33 | App Store Buy UI: real `/appstore/apps` catalogue fetch (old `/apps` path 404'd), ETB price merge by slug, **Buy ETB …** checkout modal (Chapa/Telebirr) → gateway redirect (G9) | `apps/frontend/src/pages/AppStore.tsx` |
| 34 | Drift check DB comparison repaired (generated-client resolution via `packages/database` + `PrismaMariaDb` adapter); `usc` result: 45 disk / 71 applied rows / 1 unapplied / 26 ghosts (G8) | `scripts/check-migration-drift.mjs` |
| 35 | Post-review hardening: paid-app install paywall in `POST /appstore/installations`; catalogue writes super-admin-only; `isActive` removed from PATCH-writable fields; interceptor 403s authenticated no-company users instead of null/unscoped context; zod generator restored to schema + contracts regenerated (shim had deleted them on generate); idempotent migration DDL (`IF NOT EXISTS`); P2022-tolerant company list/get reads; `ModuleGuard` missing-row warn + `MODULE_GUARD_STRICT`; `isFree` derived from effective price; shared `company-membership.ts` resolver for interceptor/guard/controller; 30s tenant-check caches with write invalidation; `GET /:id/members` pagination; storefront purchase gate aligned to ADMIN/FINANCE | `appstore.controller.ts`, `companies.controller.ts`, `tenant-context.middleware.ts`, `company-membership.ts`, `module.guard.ts`, `packages/database/prisma/schema.prisma`, `packages/contracts/src/prisma-zod/index.ts`, migration SQL files, `AppStore.tsx` |
| 36 | CRM guard wave (`@RequireModule('crm')` on Crm+Loyalty, provider in `CrmModule`); sidebar `crm`/`hr_payroll` mappings (G10); Companies page super-admin enable/disable toggle + Disabled badge (G4 UI); `module.guard.spec.ts` (8 tests); boot-smoke cycle repairs: lazy `getTenantContext` require in `PrismaService`, `forwardRef` on bootstrap↔sector↔activation injections, `forwardRef` Core↔Settings module imports, dead `sectorConfig` injection removed from `ModuleBootstrapService`, `.js` extensions + dist entry for `@ovds/shared-domains-accounting` and `@ovds/accounting` | `apps/backend/src/crm/*`, `apps/frontend/src/components/sidebar/index.tsx`, `apps/frontend/src/pages/Companies.tsx`, `apps/backend/src/common/guards/module.guard.spec.ts`, `prisma.service.ts`, `core/{module-bootstrap,module-activation,sector-configuration}.service.ts`, `core/core.module.ts`, `settings/settings.module.ts`, `packages/shared-domains/accounting/**`, `packages/accounting/**` |

Verification: `node --check` + `--help`/error-path runs of the CLI;
`tsc -p apps/backend/tsconfig.app.json` and `tsc -p
apps/frontend/tsconfig.json` both exit 0 with zero errors;
`module.guard.spec.ts` passes 8/8. Backend boot smoke test
(`nest start --watch --builder swc`) now gets past module loading and
Nest DI for core modules, then stops on a pre-existing workspace issue
unrelated to this gap: multiple `@nestjs/core` copies in the pnpm
store (10.4.22 and 12.0.2) make `DiscoveryService`/`ModulesContainer`
tokens mismatch for `@ovds` packages built against core 10 — aligning
`@nestjs/*` versions across workspace `package.json` files is a
separate follow-up. Full `nx typecheck backend` additionally fails
building 3 unrelated dirty packages (`@ovds/integration`,
`domains-accounting`, `domains-vat`).

## Appendix — environment variables

| Variable | Used by |
|---|---|
| `OVDS_API_URL` | CLI base URL incl. `/api` (default `http://localhost:4000/api`) |
| `OVDS_TOKEN` | CLI Bearer JWT (ADMIN+; SUPERADMIN to act across tenants) |
| `OVDS_COMPANY_ID` | CLI `x-company-id` header |
| `DEPLOYMENT_MODE` | `ON_PREMISE_SINGLE` vs cloud |
| `OFFLINE_PUBLIC_KEY` | Offline license verification (vendor-provided) |
| `OVDS_MODULES_PATH` | On-premise module ZIP extraction root |
| `PORT` | Backend listen port (default 4000) |
