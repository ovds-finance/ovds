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

