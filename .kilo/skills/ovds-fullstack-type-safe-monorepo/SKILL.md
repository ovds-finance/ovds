---
name: ovds-fullstack-type-safe-monorepo
description: Unified core concept tying Nx, React, NestJS, and Prisma into one type-safe monorepo application. Nx is the central nervous system; Prisma is the single source of truth for schema/types; NestJS is the API layer; React is the client layer; shared packages bridge them with identical types and validation.
triggers:
  - full-stack type-safe monorepo
  - Nx React NestJS Prisma
  - shared types across frontend and backend
  - end-to-end type safety
  - unified monorepo architecture
---

# Unified Core Concept: Full-Stack Type-Safe Monorepo Application

This skill defines the single unifying mental model for the OVDS Nx monorepo: **Nx, React, NestJS, and Prisma are not four separate stacks—they are one integrated system.**

- **Nx** is the central nervous system: task orchestration, project graph, caching, affected commands, module boundaries, and scaffolding.
- **Prisma** is the single source of truth: one schema defines the database and generates the types, Zod contracts, and Prisma client shared across the stack.
- **NestJS** is the API layer: thin controllers, domain services, guards/interceptors, and ModuleApp lifecycle served over `/api` (plus `@orpc` for typed RPC).
- **React** is the client layer: feature slices consuming shared types/contracts via TanStack Query, react-hook-form + Zod, and Tailwind.

## 1. The Unified Mental Model

```
┌─────────────────────────────────────────────────────────────┐
│                    Nx (central nervous system)              │
│  task graph · caching · affected · boundaries · scaffolding  │
└──────────────┬──────────────┬──────────────┬──────────────┘
               │              │              │
      ┌────────▼─────┐ ┌──────▼──────┐ ┌────▼──────┐
      │   Prisma     │ │   NestJS    │ │   React   │
      │ single source│ │   API layer │ │ client layer│
      │ of truth     │ │  (/api)     │ │ (Vite)    │
      └──────┬───────┘ └──────┬──────┘ └──────┬────┘
             │                 │             │
             └────────┬────────┴─────────────┘
                      │
              ┌───────▼───────┐
              │  Shared Layer │
              │ contracts ·   │
              │ types · math  │
              └───────────────┘
```

**Rule:** Every concern is defined once and consumed everywhere:
- Schema → Prisma → generated contracts → validated identically in NestJS DTOs and React forms.
- Money math → `decimal.js` in `packages/shared/math` → used by NestJS services and React calculators.
- Tenant context → set once in a NestJS interceptor → enforced by Prisma extension on every query.
- Routes → defined once in NestJS controllers → mirrored by TanStack Query keys and React route guards.

## 2. Nx — Central Nervous System

Nx holds the repo together. All work goes through Nx targets, never raw framework CLIs.

- **Workspace root:** `C:\xampp\htdocs\ovds`. Package manager: **pnpm only**. Orchestration: `pnpm nx <target> <app>`.
- **Project graph:** `apps/*` and `packages/*` are Nx projects. `pnpm-workspace.yaml` installs them as pnpm workspaces.
- **Boundaries:** `@nx/enforce-module-boundaries` via `nx.json` `pluginsConfig`. Frontend apps (`scope:frontend`) may only depend on `scope:frontend` + `scope:shared`. Backend apps (`scope:backend`) may only depend on `scope:backend` + `scope:shared`. Shared packages only depend on shared.
- **Caching:** `build`, `lint`, `test`, `e2e`, `typecheck` are cacheable. Use `pnpm nx affected -t <target>` to only rebuild what changed.
- **Scaffolding:** Use `@ovds/codename-suite` generators (`node tools/scripts/scaffold-module-app.mjs`) rather than hand-crafting boilerplate. Sync Nx project tags with `node tools/scripts/sync-nx-tags.mjs`.

Key commands:
```sh
pnpm nx serve backend              # NestJS API :3000
pnpm nx serve frontend             # React SPA :5174
pnpm nx run-many --target=serve --all --parallel
pnpm nx run-many --target=typecheck --all
pnpm nx run-many --target=lint --all
pnpm nx run-many --target=build --all --parallel=8
pnpm nx affected -t test build --base=origin/main
pnpm nx run database:generate      # generate Prisma client
```

## 3. Prisma — Single Source of Truth

**Provider:** MySQL (`provider = "mysql"` per AGENTS.md). Schema lives at `packages/shared/database/prisma/schema.prisma`.

- One schema defines every entity. All business models carry `companyId` for multi-tenant isolation.
- Monetary fields use `@db.Decimal(19, 4)`; exchange rates use `@db.Decimal(19, 6)`. **Never** use Prisma `Float` or JS `number` for money—use `decimal.js` in TypeScript.
- Prisma Client is generated once (`pnpm nx run database:generate` / `prisma generate`) and imported by NestJS services and the tenant-scoped Prisma extension.
- `zod-prisma-types` generates Zod schemas into `packages/contracts/src/prisma-zod`—these are the runtime validation source used by NestJS DTOs and React forms.

Multi-tenancy (hard rule): every query is scoped by `companyId` via an `AsyncLocalStorage` tenant store + Prisma Client Extension (`$extends`) that injects `companyId` into `where`/`data` automatically. Never trust a client-supplied company/tenant id.

## 4. NestJS — API Layer

**Framework:** NestJS v12, prefix `/api`, port `3000`. Thin controllers delegating to domain services.

- **Controllers:** each controller is declared in exactly one `@Module({ controllers: [...] })`. Do not duplicate a controller when adding one.
- **Middleware order (`main.ts`):** compression → CookieParser → SecurityHeaders → SanitizeInput → TenantSubdomain (strips untrusted `x-company-id`) → CsrfProtection. Do not reorder casually.
- **Guard order (`APP_GUARD`):** CustomThrottler → StatusCodeAbuse → ZoneIsolation → Permissions → ModuleSubscription → Roles. Interceptors: TaxSerialization → TenantContext.
- **Rate limits:** use `@Throttle(...)` from `apps/backend/src/common/throttle.decorator.ts`. Hand-rolled `SetMetadata('throttle_options', ...)` is inert.
- **`@orpc`:** `POST /rpc` is always JWT-guarded; non-admins are pinned to their token `companyId` (client: `apps/frontend/src/lib/orpc.ts`).

Controllers validate incoming DTOs with Zod (from `packages/contracts`), extract `companyId` from the authenticated user context, and delegate to domain services (`LedgerService`, `DocumentPostingService`, `ReportingService`, etc.). All multi-table mutations run inside `prisma.$transaction`.

## 5. React — Client Layer

**Framework:** React + Vite. `apps/frontend` port `5174` (other portals: `portal` 4200, `ovds-mor` 4201, `bank` 4202, `external-auditor` 4203, `developer` 4204).

- **Routing:** centralized `ROUTES` array in `app.tsx` (~430 routes). Layout via `RouteHandle` (`inline` | `wizard` | `slider` | `modal`). VAT country modules lazy-loaded at `/tax/vat/:countryCode/*`.
- **Hooks:** live **only** under `src/hooks/`—never `src/useXxx.ts`.
- **State:** TanStack Query for server state. On mutation success, invalidate related query keys (e.g. `['invoices']`, `['bank-accounts']`, `['reports']`) so dashboard balances stay synchronized.
- **Forms:** react-hook-form + Zod (`zodResolver`) + `useFieldArray` for dynamic line items. Live calculations via `packages/shared/math` (`decimal.js`); always recalculate/verify on the NestJS backend before persisting.
- **Guards:** `ProtectedRoute` (RBAC) + `ModuleGuard` (entitlement) on the route element. RBAC helpers (`can`, `canAny`, `is`, `canAccessRoute`) from `@ovds/shared`.
- **Shared types:** React apps import types/Zod contracts exclusively from `@ovds/contracts` and `@ovds/shared`. **Never** import `database`, `tax-engine`, `ledger`, `banking`, `declaration`, `accounting`, or `shared-domains` (`@ovds/infra`) from frontend/mobile.

## 6. Shared Layer — The Type-Safe Bridge

This is where Nx, React, NestJS, and Prisma actually unify:

| Package | Role | Consumed by |
|---------|------|-------------|
| `packages/database` | Prisma schema, migrations, generated client | NestJS backend |
| `packages/contracts` | Generated Zod schemas + Prisma-Zod types | NestJS DTOs + React forms |
| `packages/shared` | TS types, RBAC constants, shared utils | Frontend + Backend |
| `packages/shared/math` | `decimal.js` tax/total/currency math | NestJS services + React calculators |
| `packages/core` (`@ovds/core`) | `ModuleRegistry`, `ModuleApp`, CQRS/event bus | Module lifecycle |
| `packages/shared-domains` (`@ovds/infra`) | Tenant sharding, auth, guards, crypto | Backend only |

**Type-safety contract:** A field added to the Prisma schema regenerates contracts → NestJS DTO and React form validate identically → end-to-end type safety with no drift.

## 7. ModuleApp Lifecycle (OVDS Module System)

Every bounded context is a `ModuleApp`: class `{Name}ModuleApp` + factory `create{Name}Module()`, registry key = the `name` in `super()`. Composed by `@ovds/core`.

- **Never** `new XModuleApp()` in `module-registrations.ts`—always the factory (backend and every frontend).
- `installType: 'core'` = always active; `'app'` = subscription-gated via `ModuleSubscriptionGuard` + `ModuleRegistry.isEntitled()`.
- `dependsOn` chains enforce load order (e.g. accounting→settings,items; sales→items,settings,ledger; reports→accounting,ledger).

## 8. Verification Before Saying Done

Run the smallest checks that cover what you touched:

```sh
pnpm nx typecheck <app> && pnpm nx lint <app> && pnpm nx test <app>
```

After Prisma schema changes: `pnpm nx run database:generate`, then typecheck consumers. After moving files/imports: lint the touched app. Never claim green without running it.

Regression ratchet after significant backend/client changes:
```sh
pnpm vitest run \
  apps/backend/src/route-registry.spec.ts \
  apps/pos-pwa/src/__tests__/sync-auth.spec.ts \
  apps/frontend/src/test/ci-ratchet.test.ts \
  apps/frontend/src/test/realtime-contract.test.ts \
  apps/mobile/src/services/__tests__/realtime.test.ts \
  apps/mobile/src/services/__tests__/endpoints.test.ts
```

## 9. Hard Rules Summary

1. **pnpm only**; orchestrate via `pnpm nx`.
2. **Prisma/MySQL** single schema at `packages/shared/database/prisma/schema.prisma`; `@db.Decimal(19, 4)` for money, never `Float`.
3. **decimal.js** for all money math in both NestJS and React; never JS `+`/`-`/`*`/`/` on currency.
4. **Tenant isolation:** every query scoped by `companyId` via Prisma extension + `AsyncLocalStorage`.
5. **Shared contracts first:** Zod/Types from `packages/contracts` + `packages/shared` consumed identically by NestJS and React.
6. **Nx boundaries:** frontend ↔ `scope:shared`; backend ↔ `scope:backend` + `scope:shared`; no backend leaks into frontend.
7. **One module, one controller owner**; register ModuleApps via factory, never `new`.
8. **Immutable ledger / double-entry:** balanced debits = credits; corrections via reversals, never UPDATE/DELETE of posted entries.