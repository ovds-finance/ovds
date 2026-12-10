# OVDS vs Ovds Modular Monolith Architecture - Gap Analysis & Alignment Plan

**Date:** 2026-11-22  
**Workspace:** C:\xampp\htdocs\ovds  
**Status:** RE-AUDIT — previous report (2026-11-21) was stale; multiple "missing" features already implemented

---

## Executive Summary

OVDS has a solid foundation with a modular monolith architecture that Ovds's `Ovds/laravel-module` pattern through `@ovds/core`. The previous alignment report overstated gaps — domain services, repository pattern, LedgerObserver, sequential numbering, idempotency, and maker-checker all exist. Genuine gaps remain in domain event infrastructure (outbox pattern, event replay), frontend decimal precision, maker-checker universality, and tax export formats.

---

## Architecture Comparison Matrix

| Layer | Ovds (Laravel) | OVDS (Nx/NestJS/React) | Alignment Status |
|-------|---------------------|------------------------|------------------|
| **Module Discovery** | `module.json` + `Main.php` provider | `ModuleApp` class + `createXxxModule()` factory | ✅ Strong |
| **Module Registry** | `Module::all()` scan | `ModuleRegistry` singleton + `registerModules()` | ✅ Strong |
| **Module Boot** | `$module->boot()` | `ModuleApp.boot(container)` via `ModuleBootstrap` | ✅ Strong |
| **Event Bus** | Laravel Events | `@ovds/core` EventBus + `ModuleAppEventBus` | ✅ Strong |
| **Domain Events** | Event listeners in Providers | `eventBus.listen()` in `register()` | ⚠️ Partial |
| **Pipeline Interceptors** | Laravel Pipeline | `PipelineInterceptor` service | ✅ Present |
| **Menu System** | Menu Builder | `MenuBuilder` + `ModuleAppMenuItem` | ✅ Strong |
| **Settings** | Settings Service | `SettingsServiceInterface` + `ModuleAppSetting` | ✅ Strong |
| **Permissions** | ACL/Gates | `ModuleAppPermission` + `RolesGuard` | ✅ Strong |
| **Multi-Tenancy** | Company scoping | `TenantContextInterceptor` + `companyId` + Prisma extension | ✅ Strong |
| **App Store** | Module subscription | `ModuleSubscriptionGuard` | ✅ Strong |
| **Frontend Modules** | Blade + Vue | React + `ModuleProvider` + `ModuleRegistryProvider` | ✅ Strong |
| **Domain Service Layer** | Services in `Modules/XXX/Http/Services/` | Domain services + Repository pattern in backend modules | ✅ Present |
| **Ledger Observer** | `LedgerObserver` posts GL on invoice events | `LedgerObserverService` + `InvoiceLedgerListener` | ✅ Present |
| **Sequential Numbering** | Gapless document numbers | `SequenceCounter` + `SequentialNumberingService` | ✅ Present |
| **Idempotency** | Not native in Ovds | `IdempotencyGuard` + `IdempotencyInterceptor` | ✅ Present (partial coverage) |
| **Maker-Checker** | Not native in Ovds | `MakerCheckerGuard` + `@RequiresMakerChecker` | ✅ Present (partial coverage) |
| **Grid-over-Card UI** | Ovds 3.0 list view | `DataGrid` + `GridPageLayout` + `MetricsOverviewGrid` | ⚠️ Partial |
| **Invoice Form** | Modal + inline creation | Inline in `Invoices.tsx` (1300+ lines) | ❌ Missing |

---

## Detailed Gap Analysis

### 1. Domain Event Infrastructure (CRITICAL)

**Ovds Pattern:**
- Events dispatched in Providers/Main.php
- Listeners registered via `$events->listen()`
- Cross-module communication via events (e.g., InvoiceCreated → LedgerObserver)

**OVDS Current State:**
- ✅ `EventBus` and `EventDispatcher` in `@ovds/core`
- ✅ `ModuleApp.register(eventBus)` pattern
- ✅ Event definitions in each ModuleApp
- ✅ `LedgerObserverService` bridges `@ovds/domains-accounting` LedgerObserver with NestJS Prisma runtime
- ✅ `InvoiceLedgerListener` posts balanced GAAP journal entries on invoice events
- ❌ **Missing:** Outbox pattern for reliable event publishing (currently `OutboxEvent` model exists but used only for idempotency markers, not reliable event delivery)
- ❌ **Missing:** Event replay / dead letter queue
- ❌ **Missing:** Event versioning / schema evolution
- ❌ **Missing:** Cross-module event contracts (shared event payload types in `@ovds/shared/contracts`)
- ❌ **Missing:** Event sourcing for audit-critical domains

**Required Implementation:**
```typescript
// packages/core/src/events/outbox-publisher.ts  (transactional outbox)
// packages/core/src/events/event-store.ts        (event replay)
// packages/modules/sales/src/domain/ledger-observer.listener.ts  (already exists as LedgerObserverService)
```

### 2. Module Registry Wiring (HIGH)

**OVDS Current State:**
- ✅ `ModuleRegistry` singleton in `@ovds/core`
- ✅ `ModuleBootstrap` for lifecycle orchestration
- ✅ `registerModules()` in both backend and frontend
- ✅ Frontend `module-registrations.ts` uses `create*Module()` factories
- ❌ **Missing:** Auto-discovery from filesystem (currently manual registration)
- ❌ **Missing:** Module manifest file (equivalent to `module.json`)
- ❌ **Missing:** Module version compatibility checking
- ❌ **Missing:** Module dependency resolution UI in PlatformModule

### 3. Domain Service Extraction (HIGH)

**OVDS Current State:**
- ✅ **Backend:** Domain services + Repository pattern present in `SalesModule` (`InvoiceDomainService`, `InvoicePricingService`, `InvoiceEimsService`, `PrismaInvoiceRepository`)
- ❌ **Frontend:** Massive `Invoices.tsx` (1300+ lines) mixing UI + business logic
- ❌ **Frontend:** No domain service layer — API calls directly in components
- ❌ **Backend:** Not all modules have extracted domain services (some controllers use Prisma directly)

**Required Implementation:**
```typescript
// apps/frontend/src/components/invoice/InvoiceForm.tsx (NEW - standalone reusable)
// apps/frontend/src/hooks/useInvoiceForm.ts (NEW)
// apps/frontend/src/hooks/useInvoiceCalculation.ts (NEW)
// apps/frontend/src/services/invoice.domain.service.ts (NEW)
```

### 4. Grid-over-Card UI System (HIGH)

**OVDS Current State:**
- ✅ `DataGrid` component with hover-to-reveal
- ✅ `GridPageLayout` with tabs
- ✅ `MetricsOverviewGrid` for KPI cards
- ✅ `ActionsRow` component
- ✅ `FilterBuilder.tsx` exists
- ❌ **Missing:** Column persistence per user/role
- ❌ **Missing:** Saved views / custom grid configurations
- ❌ **Missing:** Column reordering (drag-drop)
- ❌ **Missing:** Virtualized rendering for 10k+ rows
- ❌ **Missing:** Row expansion for detail preview

### 5. Invoice Form Component (CRITICAL)

**OVDS Current State:**
- ❌ **Missing:** Standalone `InvoiceForm` component
- ❌ **Missing:** Slider/slide-out modal for create/edit
- ❌ **Missing:** Inline creation modals (Customer, Item, Tax)
- ❌ **Missing:** Real-time calculation preview component
- ❌ **Missing:** Multi-currency exchange rate picker
- ❌ **Missing:** EIMS compliance field section
- ❌ **Missing:** Recurring invoice configuration UI
- ❌ **Missing:** Template selection UI
- ✅ **Exists:** Massive inline form in `Invoices.tsx`
- ✅ **Exists:** `CustomerRegistryModal`, `SendInvoiceDialog`

---

## Implementation Priority Matrix

| Priority | Area | Effort | Risk | Dependencies |
|----------|------|--------|------|--------------|
| **P0** | Domain Event Infrastructure (outbox, replay) | High | High | Core event bus, OutboxEvent model |
| **P0** | Invoice Form Component | High | Medium | Grid-over-Card, Domain Services |
| **P1** | Frontend Domain Services | High | High | Backend APIs exist |
| **P1** | Maker-Checker Universal Coverage | Medium | Medium | `MakerCheckerGuard` exists |
| **P1** | Frontend Decimal Precision | Medium | High | `fmt.ts` exists for display |
| **P2** | Grid-over-Card Enhancements | Medium | Medium | DataGrid exists |
| **P2** | Module Registry Auto-Discovery | Medium | Low | ModuleManifest |
| **P2** | Tax Export Formats (CSV/XLSX/PDF) | Medium | Medium | VAT controller exists |

---

## Implementation Plan - Phase 1: Foundation (Week 1-2)

### 1.1 Domain Event Infrastructure
- [ ] Implement `OutboxPublisher` with transactional outbox pattern
- [ ] Create `EventStore` for event replay
- [ ] Add event versioning with `zod` schemas
- [ ] Implement dead letter queue for failed event processing

### 1.2 Frontend Domain Services & Invoice Form
- [ ] Create `InvoiceForm.tsx` - standalone, reusable component (< 500 lines)
- [ ] Create `InvoiceFormModal.tsx` - slider/slide-out wrapper
- [ ] Create `useInvoiceForm` hook with form state management
- [ ] Create `useInvoiceCalculation` hook for real-time preview (Decimal.js)
- [ ] Create `invoiceApi` service layer separate from direct fetch calls

### 1.3 Security Hardening
- [ ] Add `@RequiresMakerChecker` to Purchases bill mutations, Sales update/markPaid/cancel, Accounting declaration submit/period-close
- [ ] Make idempotency mandatory on all state-changing financial endpoints
- [ ] Fix `MakerCheckerGuard` to fail closed on mistyped model names (not `console.warn`)

---

## Implementation Plan - Phase 2: Grid-over-Card & Compliance (Week 2-3)

### 2.1 DataGrid Enhancements
- [ ] Add column persistence (localStorage + backend sync)
- [ ] Add drag-drop column reordering
- [ ] Add virtualized rendering (`@tanstack/react-virtual`)
- [ ] Add row expansion for detail preview

### 2.2 Tax Export & Compliance
- [ ] Add CSV/Excel/PDF export endpoints to VAT controller
- [ ] Match ERCA/MOR schema formats

### 2.3 Stakeholder Portal
- [ ] New route group in `apps/portal`: `/stakeholder/*`
- [ ] Read-only dashboards for investors/board members

---

## Code Quality Gates

All changes must pass:
```bash
pnpm nx run-many --target=typecheck --all
pnpm nx run-many --target=lint --all
pnpm nx run database:build
pnpm prisma validate --schema=packages/database/prisma/schema.prisma
pnpm nx run-many --target=build --all --parallel=8
pnpm nx run database:migrate:dev
pnpm nx run database:seed
```

---

## Success Criteria

1. **Domain Events:** Cross-module communication works without direct imports; outbox pattern ensures reliable delivery
2. **Invoice Form:** Standalone component < 500 lines, reusable across pages, Decimal.js calculations
3. **Security:** Maker-checker on ALL financial mutations; idempotency mandatory on state-changing endpoints
4. **Frontend Precision:** No `Number()`/`parseFloat()` in monetary calculation paths
5. **Tax Exports:** CSV/Excel/PDF exports match ERCA/MOR schemas
6. **Tests:** >80% coverage on new domain services and components

---

## Stale Documentation Notice

`AUDIT_Ovds_ALIGNMENT.md` (2026-11-21) contained multiple stale claims:

- Claimed "Backend: Controllers directly use Prisma/TypeORM, no domain service layer" — **FALSE**: `SalesModule` has full domain service + repository layer
- Claimed "No repository pattern - direct Prisma calls" — **FALSE**: `PrismaInvoiceRepository` implements `InvoiceRepository` interface
- Claimed "Missing: LedgerObserver pattern - SalesModule emits events but no automatic GL posting listener" — **FALSE**: `LedgerObserverService` + `InvoiceLedgerListener` exist
- Claimed "Missing: Outbox pattern / Event replay / Dead letter queue" — **TRUE** (genuine gap)
- Claimed "Missing: Auto-discovery from filesystem / Module manifest" — **TRUE** (genuine gap)

---

## Next Steps

1. Review and approve this re-audit report
2. Begin Phase 1 implementation (Domain Event Infrastructure + Frontend Invoice Form + Security Hardening)
3. Retire or rewrite the stale `AUDIT_REPORT.md` and `AUDIT_Ovds_ALIGNMENT.md` (now replaced by this document)
4. Set up weekly architecture review checkpoints
