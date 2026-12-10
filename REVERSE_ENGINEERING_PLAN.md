# OVDS Reverse Engineering & Documentation Update Plan

## Executive Summary

This plan covers a comprehensive reverse engineering of the OVDS (Online VAT Declaration System) Nx monorepo to produce updated, accurate documentation reflecting the current state of the codebase. The existing `AGENTS.md` provides a strong foundation but needs updates based on actual code discoveries.

## Current Documentation State

**Existing docs (in `C:\xampp\htdocs\ovds\docs\`):**
- `AGENTS.md` (15KB) - Current agent instructions, architecture overview
- `ARCHITECTURE.md` (27KB) - High-level architecture reference
- `ARCHITECTURE_OVERHAUL.md` (12KB) - Overhaul notes
- `API.md` (15KB) - API documentation
- `DDL.md` (25KB) - Database schema docs
- `INDEX.md` (22KB) - Documentation index
- Multiple specialized docs (Ethiopian tax, VAT, compliance, etc.)

**Gaps identified:**
1. Module registry not fully documented per-module
2. Frontend module registration pattern not in AGENTS.md
3. Backend NestJS module ownership rules need explicit documentation
4. Database enum vs shared Role const invariant needs emphasis
5. Prisma 7 / zod-prisma-types generator setup not documented
6. Multi-app (8 React apps + NestJS + React Native) serve/build matrix missing
7. Test/lint/typecheck commands per app not fully listed

## Phase 1: Deep Codebase Analysis (Read-Only Exploration)

### 1.1 Module Inventory & Analysis
- [ ] Enumerate all 16 ModuleApps in `packages/modules/*/src/*.module-app.ts`
- [ ] Document each module's: `name`, `installType`, `dependsOn`, `routes()`, `menus()`, `settings()`, `permissions()`, `dataFlow`
- [ ] Cross-reference with backend module-registrations.ts and frontend module-registrations.ts
- [ ] Identify any modules not registered or with mismatched names

### 1.2 Backend Architecture Analysis
- [ ] Map all NestJS modules in `apps/backend/src/*/`
- [ ] Document controller ownership (which module owns which controller)
- [ ] Trace guard/interceptor execution order in `main.ts`
- [ ] Document tenant context flow (TenantSubdomainMiddleware → TenantContextInterceptor → Prisma scoping)

### 1.3 Frontend Architecture Analysis
- [ ] Analyze `apps/frontend/src/app.tsx` (76KB) for routing, ModuleProvider, ModuleRouter
- [ ] Document sidebar/menu composition from ModuleApp.menus()
- [ ] Trace RBAC flow: AuthContext → Roles/Permissions → Route guards

### 1.4 Database Schema Analysis
- [ ] Complete read of `packages/database/prisma/schema.prisma` (2000+ lines)
- [ ] Document all models, enums, relations, indexes
- [ ] Cross-reference Role enum in Prisma vs `packages/shared/src/types/roles.ts`
- [ ] Document zod-prisma-types generator output in `packages/contracts/`

### 1.5 Shared Packages Analysis
- [ ] `@ovds/core` - kernel, ModuleBootstrap, ModuleRegistry, ModuleDiscovery, event bus
- [ ] `@ovds/shared` - types, RBAC, tax engine re-exports, constants
- [ ] `@ovds/tax-engine` - pure tax computation (VAT, WHT, TOT, PIT, BIT, DRRF)
- [ ] `@ovds/ledger` - double-entry engine, PRISMA_CLIENT token
- [ ] `@ovds/banking` - payment gateway (Telebirr/CBE webhooks)
- [ ] `@ovds/design-system` + `@ovds/design-tokens` + `@ovds/ui` - design tokens flow

### 1.6 Other Apps Analysis
- [ ] `apps/portal` - Taxpayer Self-Service Portal (port 4200)
- [ ] `apps/ovds-mor` - MoR Officer Dashboard (port 4201)
- [ ] `apps/bank` - Bank Integration Portal (port 4202)
- [ ] `apps/external-auditor` - Regulatory external-auditor Admin (port 4203)
- [ ] `apps/pos-pwa` - Offline-Sync Microservice (port 3002)
- [ ] `apps/public` - Public Marketing
- [ ] `apps/mobile` - React Native (Android 10.0.2.2, iOS localhost)

## Phase 2: Documentation Generation Targets

### 2.1 Update AGENTS.md (Primary)
- [ ] Add complete ModuleApp catalog table with all 16 modules
- [ ] Add frontend module registration pattern (mirror of backend)
- [ ] Add explicit NestJS controller ownership rules
- [ ] Add Prisma 7 / zod-prisma-types generator docs
- [ ] Add per-app serve/build/test/lint/typecheck command matrix
- [ ] Add mobile env vars (ANDROID_EMULATOR=10.0.2.2 vs iOS=localhost)
- [ ] Add database enum vs shared Role const invariant with code references
- [ ] Add ModuleApp naming convention enforcement rules
- [ ] Add hooks/ directory convention for all React apps

### 2.2 Generate MODULE_CATALOG.md
- [ ] One page per module with: info, routes, menus, settings, permissions, events, dataFlow, dependencies
- [ ] Cross-reference table: module ↔ backend NestJS module ↔ frontend pages

### 2.3 Update ARCHITECTURE.md
- [ ] Add ModuleBootstrap lifecycle diagram
- [ ] Add tenant context flow diagram
- [ ] Add event bus architecture
- [ ] Add design token flow (design-system → design-tokens → ui → apps)

### 2.4 Generate DATABASE_SCHEMA.md (from Prisma)
- [ ] Complete model reference with fields, relations, indexes
- [ ] Enum reference (Role, AccountType, InvoiceStatus, etc.)
- [ ] Multi-tenancy strategy (companyId scoping, Tenant model)

### 2.5 Generate API_REFERENCE.md
- [ ] REST endpoints grouped by module
- [ ] WebSocket events (WS_URL)
- [ ] Authentication flows (JWT, API Key, mTLS for POS)

### 2.6 Generate DEVELOPER_GUIDE.md
- [ ] Creating a new ModuleApp (step-by-step)
- [ ] Adding a backend NestJS feature module
- [ ] Adding a frontend page/route
- [ ] Database migration workflow
- [ ] Testing strategies

## Phase 3: Validation & Verification

### 3.1 Automated Checks
- [ ] Run `pnpm nx typecheck backend` - verify no TS errors
- [ ] Run `pnpm nx typecheck frontend` - verify no TS errors
- [ ] Run `pnpm nx lint backend` - verify no lint errors
- [ ] Run `pnpm nx lint frontend` - verify no lint errors
- [ ] Run `pnpm nx run database:build` - verify Prisma client generates
- [ ] Run `pnpm nx run-many --target=build --all --parallel=8` - verify full build

### 3.2 Cross-Reference Validation
- [ ] Verify all ModuleApp `name` fields match registration keys
- [ ] Verify all `dependsOn` modules exist and are registered before dependents
- [ ] Verify Role enum in Prisma matches shared Role const (exact string match)
- [ ] Verify no controller declared in multiple modules
- [ ] Verify all hooks in `src/hooks/` not `src/use*.ts`

### 3.3 Documentation Accuracy
- [ ] Spot-check 3 random modules against generated docs
- [ ] Verify command outputs match documented commands
- [ ] Verify port numbers match actual app configurations

## Critical Files to Read/Reference

| File | Purpose |
|------|---------|
| `C:\xampp\htdocs\ovds\AGENTS.md` | Current agent instructions (baseline) |
| `C:\xampp\htdocs\ovds\packages\core\src\module-app.ts` | ModuleApp base class & interfaces |
| `C:\xampp\htdocs\ovds\packages\core\src\kernel\module-bootstrap.ts` | ModuleBootstrap lifecycle |
| `C:\xampp\htdocs\ovds\packages\core\src\kernel\module.registry.ts` | ModuleRegistry singleton |
| `C:\xampp\htdocs\ovds\apps\backend\src\core\module-registrations.ts` | Backend module registration |
| `C:\xampp\htdocs\ovds\apps\frontend\src\lib\module-registrations.ts` | Frontend module registration |
| `C:\xampp\htdocs\ovds\apps\backend\src\app.module.ts` | NestJS root module (controller ownership) |
| `C:\xampp\htdocs\ovds\apps\backend\src\main.ts` | Bootstrap, middleware, guards order |
| `C:\xampp\htdocs\ovds\packages\database\prisma\schema.prisma` | Complete database schema |
| `C:\xampp\htdocs\ovds\packages\shared\src\types\roles.ts` | Authoritative Role const |
| `C:\xampp\htdocs\ovds\nx.json` | Nx config, boundary rules, parallelism |
| `C:\xampp\htdocs\ovds\package.json` | Scripts, dependencies, pnpm overrides |
| `C:\xampp\htdocs\ovds\packages\modules\accounting\src\accounting-module.ts` | Reference ModuleApp implementation |

## Execution Strategy

1. **Parallel Exploration**: Use research agents to analyze modules, backend, frontend, database in parallel
2. **Incremental Documentation**: Write each target doc as exploration completes
3. **Validation Gates**: Run typecheck/lint/build after each major doc update
4. **Final Integration**: Consolidate into AGENTS.md as the single source of truth

## Success Criteria

- [ ] AGENTS.md is the authoritative, up-to-date reference for any AI agent
- [ ] All 16 ModuleApps documented with routes, menus, settings, permissions
- [ ] Database schema fully documented with cross-references
- [ ] All 9 apps have documented serve/build/test/lint commands
- [ ] Zero discrepancies between code and documentation
- [ ] All validation commands pass

## Estimated Effort

- Phase 1 (Exploration): 3-4 hours
- Phase 2 (Documentation): 4-6 hours
- Phase 3 (Validation): 1-2 hours
- **Total: ~8-12 hours**

---

*Plan created: 2026-11-10*
*Workspace: C:\xampp\htdocs\ovds*