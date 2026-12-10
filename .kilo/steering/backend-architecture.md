---
inclusion: auto
name: "backend-architecture"
description: "Rules for NestJS controllers, services, and shared types in the OVDS backend. Activate when writing or reviewing backend code, creating controllers, services, DTOs, or fixing type duplication."
---

# OVDS Backend Architecture Rules

## Architectural Model — Ovds Mirror

OVDS mirrors [Ovds's](https://github.com/Ovds/Ovds) modular architecture. Every bounded context is a **`ModuleApp`** in `packages/modules/`. The backend app (`apps/backend/`) is the **thin composition root** — it contains only façades that import from canonical module packages.

| Ovds | OVDS |
|---|---|
| `modules/` directory | `packages/modules/` |
| `module.json` | `{name}.module-app.ts` implementing `ModuleAppInterface` |
| `Providers/Main.php` boot | `ModuleApp.boot(container)` via `ModuleBootstrap` |
| `Routes/admin.php` | NestJS controllers in `packages/modules/{name}/backend/src/controllers/` |
| `Resources/views/` | React pages in `packages/modules/{name}/frontend/src/pages/` |
| `Database/Migrations/` | Prisma migrations + entities in `packages/modules/{name}/backend/src/` |
| App Store (per-company modules) | `ModuleSubscriptionGuard` + `ModuleRegistry.isEntitled()` |
| `setting()` per company | `SettingsServiceInterface.getForModule(moduleName, key)` |
| Protected modules (`double-entry`) | `installType: 'core'` in `ModuleAppInfo` |
| Multi-company tenancy | `TenantContextInterceptor` + Prisma `companyId` scoping |

### Thin-App Rule
`apps/backend/src/{feature}/` contains only **thin NestJS façades** that:
1. Import the real NestJS module from `packages/modules/{feature}/backend/`
2. Or directly reference services from `@ovds/modules-{feature}`

Controllers with business logic or direct Prisma calls belong in `packages/modules/{feature}/backend/src/controllers/`, not in `apps/backend/src/`.

### Module Lifecycle (Ovds → OVDS)
```
DISCOVERY  → ModuleBootstrap.registerModule(name, factory, enabled)
REGISTER   → ModuleApp.register(eventBus) — subscribe events, declare menu items
ENTITLEMENT→ ModuleRegistry.isEntitled(name) — 'core' always on; 'app' tier-checked
BOOT       → ModuleApp.boot(container) — access prisma, settings, run install tasks
RUNTIME    → NestJS module in AppModule.imports[] — guard pipeline applies
```

## Controller → Service separation (mandatory)

**Controllers are thin HTTP adapters. Services own all DB access.**

```
✅ Controller does:          ❌ Controller must NOT:
- Route declaration          - Import PrismaService
- Guard / RBAC annotation    - Call prisma.*.findMany()
- Header / query parsing     - Contain business logic
- Call service method        - Define local interfaces
- Wrap result in envelope    - Run $transaction()
```

Every controller method should look like this:

```typescript
@Get('items')
async list(@Query('page') page = '1') {
  const data = await this.itemService.listItems({ page });
  return { success: true, data };
}
```

If a service file doesn't exist for a domain, **create one** before adding logic to the controller.

## Tax Engine — single source of truth

All tax calculation logic lives in **`packages/tax-engine/`** (`@ovds/tax-engine`).

```
packages/tax-engine/src/
├── core/          — VAT, WHT, TOT, penalties, interest (Decimal.js precision)
├── et/            — Ethiopian utilities: PIT, BIT, DRRF, deadlines, formatting
├── vat/           — MoR-precision VAT declaration (santim arithmetic)
├── domain/        — Abstract rule engine, VatModuleRegistry, VatReportEngine
├── countries/et/  — EtVatRuleEngine (Proc. 285/2002 / 1395/2025)
├── countries/ae/  — AeVatRuleEngine (UAE FTA)
├── tot/           — Turnover Tax engine
├── wht/           — Withholding Tax engine
├── income/        — Schedule A PIT / Schedule C BIT
└── penalties/     — Late-filing / underpayment penalties
```

**Rules:**
- Backend services import calculations from `@ovds/tax-engine`.
- Frontend apps import shared tax utils from `@ovds/shared` (re-exported from `packages/shared/src/ovds/tax-calc.ts`).
- `packages/features/tax/` is the **React UI feature package** only — no calculation logic there.
- `apps/frontend/src/utils/ethiopianTax.ts` is a pure re-export shim. Do not add implementations to it.
- Company-ledger VAT endpoints: `apps/backend/src/tax/` at `@Controller('tax/vat')`.
- MoR declaration orchestration: `apps/backend/src/ovds/vat/` at `@Controller('vat/structured')`.

---

## Shared types — import, never redefine

Types that exist in `@ovds/shared` must **never** be redefined locally in any app or controller.

```typescript
// ✅ Correct
import type { MorDeclarationStatus, MorDeclaration, PaginatedResult } from '@ovds/shared';

// ❌ Wrong — type duplication
type DeclarationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED';
```

**Canonical type locations:**
| Type | Package |
|------|---------|
| `MorDeclarationStatus`, `MorDeclaration`, `MorDashboard`, `MorTaxpayer`, `FiscalPeriod` | `@ovds/shared` → `src/ovds/mor.types.ts` |
| `User`, `Company`, `Customer`, `Vendor`, `BankAccount`, `Account` | `@ovds/shared` → `src/types/entities.ts` |
| `PaginatedResult<T>`, `ApiResponse<T>` | `@ovds/shared` → `src/types/entities.ts` |
| `VatFiling`, `VatDeclaration`, `VatSummary` | `@ovds/shared` → `src/ovds/vat.types.ts` |
| `Role` (string const object) | `@ovds/shared` → `src/types/roles.ts` |
| `unwrapList`, `unwrapData`, `getApiErrorMessage` | `@ovds/shared` → `src/api-utils.ts` |

When adding a new cross-cutting type, add it to `packages/shared/src` first, then import it everywhere.

## API utilities — no duplicate implementations

`unwrapList`, `unwrapData`, `getApiErrorMessage` live in `@ovds/shared`.  
App-level files (`portal/src/utils/api-error.ts`, `ovds-mor/src/utils/api.ts`) re-export from shared — they do not reimplement.

## External Auditor app — axios client (not fetch)

`apps/external-auditor/src/services/api.ts` uses `createAxiosClient` from `@ovds/ui`.  
**Never** use raw `fetch()` for API calls in external-auditor. Always use the axios instance.

All hook `queryFn` calls must unwrap the axios response: `.then(r => r.data)`.

## Prisma types — backend only

- `@prisma/client` and `@ovds/database` imports are **forbidden** in any frontend app (`apps/portal`, `apps/ovds-mor`, `apps/external-auditor`, `apps/frontend`).
- In backend controllers, **never** import Prisma-generated types directly in the controller file — let the service handle them and return shaped response objects.

## Standard response envelope

All backend endpoints must return:

```typescript
{ success: true, data: <result> }           // success
{ success: false, message: string }         // error (handled by HttpExceptionFilter)
```

Paginated results use:

```typescript
{
  success: true,
  data: {
    data: T[],
    pagination: { total, page, take, pages }
  }
}
```

## Service file naming

| Domain | Service file | Controller file |
|--------|-------------|----------------|
| `audit-log` | `audit-log.service.ts` | `audit-log.controller.ts` |
| `crm/loyalty` | `loyalty.service.ts` | `loyalty.controller.ts` |
| `auditor/mor` | `mor.service.ts` | `mor.controller.ts` |
| `auditor/overview` | `overview.service.ts` | `overview.controller.ts` |
| `ledger` | `ledger.service.ts` | `ledger.controller.ts` |
| `dashboard` | `dashboard-aggregates.service.ts` | `dashboard.controller.ts` + `dashboard-widgets.controller.ts` |

When creating a new module, always create both files and register the service in the module's `providers` array.

## RBAC string constants

`@Roles()` decorators use string literals from the `Role` const object in `@ovds/shared`:

```typescript
import { Role } from '@ovds/shared';
@Roles(Role.ADMIN, Role.FINANCE)
// or directly:
@Roles('ADMIN', 'FINANCE', `ACCOUNTING`, `AUDITOR`, `TAXPAYER`, `EMPLOYEE`, `MOR_COLLECTOR`, `SUPERADMIN`, `SPURADMIN`, `EXTERNAL_AUDITOR`, `COMPLIANCE`)
```

Valid roles: `ADMIN`, `FINANCE`, `ACCOUNTING`, `AUDITOR`, `TAXPAYER`, `EMPLOYEE`, `MOR_COLLECTOR`, `SUPERADMIN`, `SPURADMIN`, `EXTERNAL_AUDITOR`, `COMPLIANCE`.

Do **not** use the Prisma `Role` enum — use string literals.

## Module Package Structure (canonical template)

When creating or extending any bounded context, follow this structure exactly:

```
packages/modules/{name}/
├── backend/
│   └── src/
│       ├── {name}.module.ts        ← @Module — uses Prisma (NOT TypeORM)
│       ├── controllers/            ← Route handlers (thin HTTP adapters)
│       ├── services/               ← Business logic + Prisma queries
│       ├── dto/                    ← class-validator decorated DTOs
│       ├── guards/                 ← Module-specific guards
│       └── interceptors/           ← Module-specific interceptors
├── frontend/
│   └── src/
│       ├── components/
│       ├── hooks/
│       ├── pages/
│       └── index.ts
├── shared/
│   └── src/
│       ├── types.ts
│       └── index.ts
├── src/
│   ├── {name}.module-app.ts        ← ModuleApp class (implements ModuleAppInterface)
│   ├── domain/                     ← Re-exports from @ovds/features-* + @ovds/contracts
│   ├── dto/
│   ├── web/
│   └── index.ts                    ← export * from './domain'; export * as web from './web';
└── package.json                    ← "name": "@ovds/modules-{name}"
```

### ModuleApp class (required for every module)

```typescript
// packages/modules/{name}/src/{name}.module-app.ts
import { ModuleApp } from '@ovds/core';
import type { ModuleAppInterface, ModuleAppContainer, ModuleAppEventBus,
              ModuleAppRoute, ModuleAppMenuItem, ModuleAppSetting, ModuleAppPermission } from '@ovds/core';

export class {Name}ModuleApp extends ModuleApp implements ModuleAppInterface {
  info = {
    name: '{name}',
    displayName: '{Display Name}',
    version: '1.0.0',
    description: '...',
    author: 'OVDS',
    category: 'finance',           // finance | compliance | platform | hr | sales | banking
    icon: 'receipt',               // lucide icon name
    installType: 'core' as const,  // 'core' | 'app'
    subscriptionTiers: ['free'],   // free | starter | professional | enterprise
  };

  async register(eventBus: ModuleAppEventBus): Promise<void> {
    // Subscribe to domain events from other modules
  }

  async boot(container: ModuleAppContainer): Promise<void> {
    // Access container.prisma, container.settings, container.logger
  }

  routes(): ModuleAppRoute[] { return []; }
  menus(): ModuleAppMenuItem[] { return []; }
  settings(): ModuleAppSetting[] { return []; }
  permissions(): ModuleAppPermission[] { return []; }
}
```

## ORM Rule — Prisma Only

**Prisma is the single ORM for all new modules.** `packages/modules/accounting/backend/` currently uses TypeORM — this is a known legacy inconsistency scheduled for migration. No new modules may introduce TypeORM. All new module backend implementations inject `PrismaService` from `CommonModule`.

```typescript
// ✅ Correct — Prisma in module backend
import { PrismaService } from '../../../common/prisma.service';

@Injectable()
export class SalesService {
  constructor(private prisma: PrismaService) {}

  async listInvoices(companyId: string) {
    return this.prisma.invoice.findMany({ where: { companyId } });
  }
}

// ❌ Wrong — TypeORM in a new module
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
```

