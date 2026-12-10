---
name: ovds-suite
description: Architecture, code generation, module-app lifecycle, and end-to-end type-safety conventions for the OVDS Nx monorepo (React, NestJS, Prisma/MySQL, TanStack Query, Tailwind). Use when scaffolding features, creating ModuleApps, editing the ~11.2k-line Prisma schema, building tax/ledger/banking logic, or writing multi-portal React UIs.
---

# OVDS Nx Monorepo Full-Stack Conventions

You are working in the **OVDS** Nx monorepo (`apps/` + `packages/`). Follow these strict architectural boundaries, domain conventions, and workflows across all 10 applications, 19 shared packages, and 17 `ModuleApp` modules.

---

## 1. Applications (`apps/`) & Port Map

Never couple apps directly to each other. Shared functionality must live in `packages/`.

| App | Port | Stack | Role & Boundaries |
|-----|------|-------|-------------------|
| `backend` | `3000` | NestJS | Main API platform; boots `ModuleRegistry` & core/app `ModuleApp`s |
| `pos-pwa` | `3002` | NestJS | Offline-sync microservice; shares `database`, `core`, `shared-domains` |
| `frontend` | `5174` | React + Vite | Main SPA engine for business/ERP users |
| `portal` | `4200` | React + Vite | Taxpayer self-service portal |
| `ovds-mor` | `4201` | React + Vite | Ministry of Revenue (MoR) officer dashboard |
| `bank` | `4202` | React + Vite | OVDS bank integration portal |
| `external-auditor` | `4203` | React + Vite | Regulatory external-auditor admin panel |
| `developer` | `4204` | React + Vite | Developer portal (OIDC, invite-only) |
| `mobile` | — | React Native | iOS & Android app (consumes `contracts` & `shared`; never imports web `ui`) |
| `public` | — | Web | Public marketing site |

---

## 2. Packages (`packages/`) & Dependency Rules

### Core Infrastructure
- `packages/core` (`@ovds/core`): Owns `ModuleRegistry`, `ModuleBootstrap`, `ModuleApp` base class, CQRS buses, and domain event bus. Every module must register through `@ovds/core`.
- `packages/database`: Owns the ~11.2k-line **MySQL** `schema.prisma`, migrations, Prisma config/adapter setup, and generated Prisma client.
- `packages/contracts`: Auto-generated Zod schemas from Prisma via `zod-prisma-types`. Single source of truth for runtime payload validation across NestJS DTOs and React forms.
- `packages/shared`: Common TypeScript types, utilities, RBAC constants, and re-exports of core packages. Safe for both frontend and backend.
- `packages/shared-domains` (`@ovds/infra`): Backend-only infrastructure—tenant sharding, auth strategies, crypto, NestJS guards, and interceptors. **Never import in React or React Native apps.**
- `packages/design-system`: Raw brand tokens (colors, typography, spacing, shadows).
- `packages/design-tokens`: Token bridge generating CSS variables, Tailwind presets, React constants, and NestJS constants.
- `packages/ui`: Enterprise Design System & shared React component library built with Tailwind CSS and `design-tokens`.

### Domain Libraries (Backend / Pure Logic)
- `packages/tax-engine`: Pure tax computation (**VAT, WHT, TOT, PIT, BIT, DRRF**). **Strictly backend-only.** Keep deterministic and side-effect-free.
- `packages/ledger`: Double-entry ledger engine and `LedgerEngineService`. All financial postings must flow through here to guarantee balanced debits/credits.
- `packages/banking`: Payment gateway NestJS module (**Telebirr**, **CBE** webhooks, reconciliation).
- `packages/declaration`: VAT declaration domain logic and filing rules.
- `packages/accounting`: Standalone accounting domain logic (bad-debt, CAPEX, fraud detection, refunds).
- `packages/audit-trail`: Immutable audit logging utilities.
- `packages/integration`: External third-party & government API integrations.

### Feature & Domain Modeling Packages
- `packages/domains`: Pure DDD domain models (`accounting`, `double-entry`, `invoice`) independent of framework transport.
- `packages/features`: Reusable React UI feature slices per domain (TanStack Query hooks + Tailwind views), shared across `frontend`, `portal`, `ovds-mor`, `bank`, `external-auditor`, and `developer`.

### Internal Tooling
- `packages/codename-suite` (`@ovds/codename-suite`): Internal CLI for scaffolding, validation, benchmarking, and scraping. Prefer its generators when creating OVDS modules/artifacts.
- `packages/ovds-mcp`: Internal MCP server for AI-assisted workspace introspection.

---

## 3. Modular Monolith Architecture (`packages/modules/`)

Business capabilities are encapsulated as **17 `ModuleApp` packages** under `packages/modules/`, managed by `@ovds/core` (`ModuleRegistry` & `ModuleBootstrap`).

- **Core Modules (`installType: 'core'`) — 10**:
  `accounting`, `auth`, `banking`, `common`, `items`, `ledger`, `purchases`, `reports`, `sales`, `settings`
- **App Modules (`installType: 'app'`) — 7**:
  `compliance`, `hr`, `maintenance`, `ovds`, `platform`, `projects`, `security`

### ModuleApp Rules
1. **Lifecycle Compliance**: Every module in `packages/modules/<name>` must extend `ModuleApp` from `@ovds/core` and declare its `installType` (`'core'` or `'app'`) and dependencies so `ModuleBootstrap` resolves load order cleanly.
2. **Cross-Module Communication**: Never reach directly into another module's internal Prisma tables or private services. Communicate via `@ovds/core` CQRS commands/queries, domain events, or exported public service interfaces.
3. **Tenant & Security Enforcement**: Use `@ovds/infra` (`packages/shared-domains`) guards, tenant-sharding context, and RBAC constants from `packages/shared` on all module controllers.

---

## 4. Database, Prisma (MySQL) & Contracts Workflow

Because `packages/database` holds a ~11.2k-line MySQL `schema.prisma` wired to `packages/contracts` (`zod-prisma-types`):
1. **Schema Discipline**: Before adding models or enums to `packages/database/prisma/schema.prisma`, search existing models to avoid duplicate entities across the 17 modules. Always include tenant/organization scoping fields and audit timestamps where standard.
2. **MySQL Constraints**: Respect MySQL indexing limits (e.g., `VARCHAR` lengths on indexed/unique columns, explicit `@db.Decimal(18, 4)` for monetary/tax amounts—never `Float` for currency).
3. **Regeneration Chain**: Whenever `schema.prisma` changes, run generation in order so Prisma client and `zod-prisma-types` stay synchronized:
   - Run Prisma migration & `prisma generate` inside `packages/database`
    - Rebuild `packages/contracts` so updated Zod schemas propagate to `backend`, `pos-pwa`, and all React frontends.
4. **Driver / Connection Setup**: Keep database connection pooling and driver adapter configuration centralized inside `packages/database` and tenant sharding inside `@ovds/infra` (`packages/shared-domains`). Never instantiate `new PrismaClient()` inside feature modules.

---

## 5. Backend (NestJS) Rules (`backend` & `pos-pwa`)

- **Thin Controllers**: Extract request params/body, apply `@ovds/infra` auth/tenant/RBAC guards, and delegate immediately to services or `@ovds/core` CQRS buses.
- **Zod + Contracts Validation**: Validate incoming payloads against schemas from `packages/contracts`. Never expose raw Prisma entities with sensitive credentials/tokens; map responses to explicit contract schemas.
- **Financial & Tax Integrity**:
  - Route all tax calculations (VAT, WHT, TOT, PIT, BIT, DRRF) through `packages/tax-engine`.
  - Route all journal entries through `LedgerEngineService` in `packages/ledger`.
  - Record compliance-sensitive mutations using `packages/audit-trail`.
  - Verify webhook signatures and idempotency keys in `packages/banking` (Telebirr/CBE).

---

## 6. Frontend (React, TanStack Query, Tailwind) Rules

Applies to `frontend` (5174), `portal` (4200), `ovds-mor` (4201), `bank` (4202), `external-auditor` (4203), and `developer` (4204):
- **Design Tokens & UI First**: Build interfaces using primitives from `packages/ui` and semantic tokens from `packages/design-tokens` / `packages/design-system`. Avoid hardcoded hex colors or arbitrary spacing values when a design token exists.
- **Shared Feature Slices**: Place domain UIs that apply across portals in `packages/features/<domain>` rather than duplicating components inside individual `apps/*`.
- **TanStack Query Conventions**:
  - Define hierarchical query key factories per domain (e.g., `invoiceKeys.list(tenantId, filters)`).
  - Always scope query keys by active **tenant/taxpayer context** and **portal role** so cached data never leaks across tenants.
  - Validate API responses with `packages/contracts` Zod schemas in the data-fetching layer.
  - Invalidate exact domain keys in `onSuccess` mutation callbacks.
- **No Backend Leakage**: Never import `packages/database`, `packages/tax-engine`, `packages/ledger`, or `@ovds/infra` into any frontend app or `packages/features`.

---

## 7. End-to-End Feature Checklist

When implementing a full-stack feature in OVDS, execute in this exact sequence:
1. **Scaffold**: Check `@ovds/codename-suite` or Nx generators (`nx g ...`) before creating files manually.
2. **Database & Contracts**: Update `packages/database/prisma/schema.prisma` (using `@db.Decimal` for money) -> generate Prisma client -> rebuild `packages/contracts` (`zod-prisma-types`).
3. **Domain & Engine Logic**: Add pure tax/accounting/DDD rules in `packages/domains`, `packages/tax-engine`, `packages/ledger`, or `packages/accounting`.
4. **ModuleApp Backend**: Implement CQRS handlers, services, audit trails, and guarded controllers in `packages/modules/<module>`, registered via `@ovds/core`.
5. **Frontend Feature & Portal Wiring**: Build TanStack Query hooks + Tailwind UI components in `packages/features` using `packages/ui` and `packages/design-tokens`, then mount routes in the target app(s) (`frontend`, `portal`, `ovds-mor`, `bank`, `external-auditor`, `developer`).
6. **Verify**: Run `npx nx affected -t lint typecheck test build` to ensure module boundaries and cross-app builds pass.
