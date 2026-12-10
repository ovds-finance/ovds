# Bugfix Requirements Document

## Introduction

The OVDS monorepo currently fails `tsc` compilation across all three apps (`apps/backend`, `apps/portal`, `apps/ovds-mor`) and produces ESLint errors in the backend. The failures span four root causes: missing or mis-pathed module re-exports in shared packages, `moduleResolution` mismatches for third-party packages, JSX/React type-version conflicts, and unused-import / bad-import lint violations. Until these are resolved, CI cannot pass and no incremental build artifact is trustworthy.

---

## Bug Analysis

### Current Behavior (Defect)

#### Backend — missing guard module paths

1.1 WHEN the TypeScript compiler resolves `@ovds/auth/guards/zone-isolation.guard` (imported in `app.module.ts` and `auditor/mor.controller.ts`) THEN the system fails with "Cannot find module" error

1.2 WHEN the TypeScript compiler resolves `@ovds/auth/guards/roles.guard` (imported in `auth/decorators/roles.decorator.ts` and `auth/guards/roles.guard.ts`) THEN the system fails with "Cannot find module" error

1.3 WHEN the TypeScript compiler resolves `@ovds/auth/guards/jwt-auth.guard` (imported in `auth/guards/jwt-auth.guard.ts`) THEN the system fails with "Cannot find module" error

#### Backend — moduleResolution mismatches

1.4 WHEN the TypeScript compiler resolves `@ovds/shared/types/roles` (used in `auditor/overview.controller.ts` and `auth/auth.service.ts`) THEN the system fails with "moduleResolution" mismatch / "Cannot find module" error

1.5 WHEN the TypeScript compiler resolves `@orpc/server` (used in `orpc/orpc-backend-handler.service.ts` and `orpc/orpc.controller.ts`) THEN the system fails with "Cannot find module" error due to moduleResolution mismatch

1.6 WHEN the TypeScript compiler resolves `@ovds/contracts/router` (used in the orpc files) THEN the system fails with "Cannot find module" error

1.7 WHEN the TypeScript compiler resolves `@ovds/contracts/schemas` (used in `vat-declaration.controller.ts`, `vat-filing.service.ts`, `platform/nav.controller.ts`) THEN the system fails with "Cannot find module" error

1.8 WHEN the TypeScript compiler resolves `@ovds/core/vat` and `@ovds/core/vat/report` (used in multiple VAT files) THEN the system fails with "Cannot find module" error due to moduleResolution mismatch

#### Backend — missing named exports from shared packages

1.9 WHEN backend code imports `INSA_CYBER_AUDIT_CHECKLIST`, `INSA_COMPLIANCE_CHECKLIST`, `getInsaComplianceSummary`, `MOR_BSP_CHECKLIST`, `MOR_ONBOARDING_CHECKLIST`, `verifyMoRInvoiceSignature`, `WHT_GOVERNMENT_DEFAULT_RATE`, `computeWithholdingTax`, `WithholdingResult`, `applyWithholdingToInvoice` from `@ovds/shared` THEN the system fails with "Module has no exported member" errors

1.10 WHEN backend code imports `generatePrivateKeyPem`, `generateCsrPem`, `generateCsrConfig`, `encodeCertificateForEims` from `@ovds/shared` THEN the system fails with "Module has no exported member" errors

1.11 WHEN backend code imports `EimsSummaryReportRequest`, `EimsInvoiceRegistrationRequest`, `EimsItemLine`, `EimsPartyDetails`, `EimsAuthMode`, `EimsTlsMaterial`, `EimsRegistrationResponse`, `EimsAuthRequest`, `EimsAuthResponse`, `EimsErrorResponse`, `EimsCancellationResponse`, `EimsVerifyResponse`, `EimsReceiptResponse`, `EimsBulkRegistrationResponse`, `EimsEndpoints`, `EimsCancellationRequest`, `EimsBulkCancellationItem`, `EimsSalesReceiptRequest`, `EimsWithholdingReceiptRequest` from `@ovds/shared` THEN the system fails with "Module has no exported member" errors (some types have been renamed: `EimsIntegrationConfig` → `IntegrationConfig`, `EimsReceiptResponse` → `TelecomReceiptResponse`, `WithholdingResult` → `WithholdingReport`)

1.12 WHEN backend code imports `buildSignedEimsRequest`, `toMorTimestamp` from `@ovds/shared` THEN the system fails with "Module has no exported member" errors

#### Backend — type property mismatches

1.13 WHEN `vat-declaration.orchestrator.ts` line 126 accesses `.info` and `.countryCode` on an `EtVatModule` instance THEN the system fails with "Property does not exist on type 'EtVatModule'" errors

1.14 WHEN `app/app.module.ts` line 26 uses a `DynamicModule` type from a dual-installed `@nestjs/common` THEN the system fails with type incompatibility errors caused by two conflicting versions of `@nestjs/common` in the dependency tree

#### Backend — test file issues

1.15 WHEN the TypeScript compiler processes `auth/auth.controller.spec.ts` and calls `supertest(app.getHttpServer())` as a function THEN the system fails with "This expression is not callable" because the default export of `supertest` is not typed as callable in the installed `@types/supertest` version

#### Backend — missing exports from `@ovds/database`

1.16 WHEN files in `packages/accounting/` import `PrismaService` from `@ovds/database` THEN the system fails with "Module has no exported member 'PrismaService'" error

#### Backend — missing import in accounting package

1.17 WHEN `packages/accounting/src/lib/compliance/refund-state-machine.service.ts` uses `BadRequestException` THEN the system fails with "Cannot find name 'BadRequestException'" because the import is absent

#### Portal — missing exports from `@ovds/shared`

1.18 WHEN portal code imports `VatFormEngine`, `SchemaDrivenForm` from `@ovds/shared` THEN the system fails with "Module has no exported member" errors

1.19 WHEN portal code imports `useEimsReadiness`, `useEimsRegistrations`, `useEimsReceipts`, `useEimsBulkJobs` from `@ovds/shared` THEN the system fails with "Module has no exported member" errors

#### Portal — missing feature package

1.20 WHEN `pages/Dashboard.tsx` imports from `@ovds/features-sales` THEN the system fails with "Cannot find module '@ovds/features-sales'" error

#### Portal — JSX component type errors

1.21 WHEN `AppRoutes.tsx` renders `<OvdsErrorBoundary>` THEN the system fails with "Property 'refs' is missing" JSX type error

1.22 WHEN portal JSX uses `FC<IconProps>`, `Card`, `CardContent`, `Progress` and other React components THEN the system fails with "`bigint` is not assignable to `ReactNode`" errors caused by a `@types/react` version conflict between the root `node_modules` and the app-level `node_modules`

#### MoR frontend — missing UI components

1.23 WHEN `pages/declarations/page.tsx` imports `TableSkeleton`, `FilterPills`, `Pagination` from their expected module paths THEN the system fails with "Cannot find module" or "Module has no exported member" errors

#### MoR frontend — implicit any

1.24 WHEN `api.ts` destructures `{ data, message }` from a response typed as `{}` THEN the system fails with "Element implicitly has an 'any' type" errors under `strict` / `noImplicitAny`

#### Backend ESLint errors

1.25 WHEN ESLint processes backend source files THEN the system reports `no-unused-vars` violations for unused imports including `Patch`, `ApiQuery`, `ApiParam`, `ApiResponse`, `ForbiddenException`, `BadRequestException`, `CanActivate`, `Injectable`, and others across many files

1.26 WHEN ESLint processes backend source files THEN the system reports `import/no-extraneous-dependencies` violations for `express`, `@playwright/test`, and `@nestjs/microservices`

1.27 WHEN ESLint processes backend test mocks THEN the system reports `no-empty-function` violations

1.28 WHEN ESLint processes backend source files THEN the system reports `no-require-imports` violations for CommonJS `require()` style imports

1.29 WHEN ESLint processes backend source files THEN the system reports `import/no-duplicates` violations for duplicate `@nestjs/bullmq` imports

---

### Expected Behavior (Correct)

#### Backend — guard module paths

2.1 WHEN the TypeScript compiler resolves `@ovds/auth/guards/zone-isolation.guard` THEN the system SHALL resolve to the correct file path without error

2.2 WHEN the TypeScript compiler resolves `@ovds/auth/guards/roles.guard` THEN the system SHALL resolve to the correct file path without error

2.3 WHEN the TypeScript compiler resolves `@ovds/auth/guards/jwt-auth.guard` THEN the system SHALL resolve to the correct file path without error

#### Backend — moduleResolution

2.4 WHEN the TypeScript compiler resolves `@ovds/shared/types/roles` THEN the system SHALL resolve correctly, either via a path alias fix, a barrel re-export, or a direct import rewrite

2.5 WHEN the TypeScript compiler resolves `@orpc/server` THEN the system SHALL resolve correctly via updated `moduleResolution` setting or path alias in the backend `tsconfig`

2.6 WHEN the TypeScript compiler resolves `@ovds/contracts/router` THEN the system SHALL resolve correctly via a correct export in the contracts package or import path fix

2.7 WHEN the TypeScript compiler resolves `@ovds/contracts/schemas` THEN the system SHALL resolve correctly

2.8 WHEN the TypeScript compiler resolves `@ovds/core/vat` and `@ovds/core/vat/report` THEN the system SHALL resolve correctly

#### Backend — missing named exports

2.9 WHEN backend code imports checklist constants and WHT utilities from `@ovds/shared` THEN the system SHALL find all named exports (`INSA_CYBER_AUDIT_CHECKLIST`, `INSA_COMPLIANCE_CHECKLIST`, `getInsaComplianceSummary`, `MOR_BSP_CHECKLIST`, `MOR_ONBOARDING_CHECKLIST`, `verifyMoRInvoiceSignature`, `WHT_GOVERNMENT_DEFAULT_RATE`, `computeWithholdingTax`, `applyWithholdingToInvoice`) without error

2.10 WHEN backend code imports certificate utilities from `@ovds/shared` THEN the system SHALL find all named exports (`generatePrivateKeyPem`, `generateCsrPem`, `generateCsrConfig`, `encodeCertificateForEims`) without error

2.11 WHEN backend code imports EIMS types from `@ovds/shared` THEN the system SHALL find all named exports, using the correct current names (`IntegrationConfig` instead of `EimsIntegrationConfig`, `TelecomReceiptResponse` instead of `EimsReceiptResponse`, `WithholdingReport` instead of `WithholdingResult`)

2.12 WHEN backend code imports `buildSignedEimsRequest` and `toMorTimestamp` from `@ovds/shared` THEN the system SHALL find those exports without error

#### Backend — type property mismatches

2.13 WHEN `vat-declaration.orchestrator.ts` accesses properties on `EtVatModule` THEN the system SHALL compile without error, either because the correct property names are used or because the type is updated to include them

2.14 WHEN `app/app.module.ts` uses `DynamicModule` THEN the system SHALL compile without the type mismatch, either by deduplicating `@nestjs/common` or by fixing the import path

#### Backend — test file

2.15 WHEN `auth/auth.controller.spec.ts` calls `supertest(app.getHttpServer())` THEN the system SHALL compile without error by using the correct import style (`import supertest from 'supertest'` or `import * as supertest from 'supertest'`) compatible with the installed type definitions

#### Backend — `@ovds/database`

2.16 WHEN files in `packages/accounting/` import `PrismaService` from `@ovds/database` THEN the system SHALL resolve the export without error

#### Backend — accounting package

2.17 WHEN `refund-state-machine.service.ts` uses `BadRequestException` THEN the system SHALL compile without error because `BadRequestException` is properly imported from `@nestjs/common`

#### Portal — missing exports

2.18 WHEN portal code imports `VatFormEngine` and `SchemaDrivenForm` from `@ovds/shared` THEN the system SHALL find those exports without error

2.19 WHEN portal code imports `useEimsReadiness`, `useEimsRegistrations`, `useEimsReceipts`, `useEimsBulkJobs` from `@ovds/shared` THEN the system SHALL find those exports without error

#### Portal — missing feature package

2.20 WHEN `pages/Dashboard.tsx` imports from `@ovds/features-sales` THEN the system SHALL resolve the module without error

#### Portal — JSX type errors

2.21 WHEN `AppRoutes.tsx` renders `<OvdsErrorBoundary>` THEN the system SHALL compile without JSX type errors

2.22 WHEN portal JSX uses React components THEN the system SHALL compile without `bigint`-assignability errors, resolved by aligning `@types/react` versions across the monorepo

#### MoR frontend — missing UI components

2.23 WHEN `pages/declarations/page.tsx` imports `TableSkeleton`, `FilterPills`, `Pagination` THEN the system SHALL resolve those exports without error

#### MoR frontend — implicit any

2.24 WHEN `api.ts` destructures `{ data, message }` from a response THEN the system SHALL compile without `noImplicitAny` errors because the response type is correctly typed

#### Backend ESLint

2.25 WHEN ESLint processes backend source files THEN the system SHALL report zero `no-unused-vars` violations (unused imports are removed or prefixed with `_`)

2.26 WHEN ESLint processes backend source files THEN the system SHALL report zero `import/no-extraneous-dependencies` violations (packages are moved to the correct `dependencies`/`devDependencies` or the imports are removed)

2.27 WHEN ESLint processes backend test mocks THEN the system SHALL report zero `no-empty-function` violations (empty mock bodies are annotated or replaced with a minimal stub)

2.28 WHEN ESLint processes backend source files THEN the system SHALL report zero `no-require-imports` violations (CommonJS `require()` calls are replaced with ESM `import` statements)

2.29 WHEN ESLint processes backend source files THEN the system SHALL report zero `import/no-duplicates` violations (duplicate `@nestjs/bullmq` import statements are merged)

---

### Unchanged Behavior (Regression Prevention)

3.1 WHEN any existing passing test suite is run after the fix THEN the system SHALL CONTINUE TO pass all previously passing tests

3.2 WHEN the backend NestJS application is compiled with `tsc` after the fix THEN the system SHALL CONTINUE TO produce a working build artifact without any new errors introduced

3.3 WHEN the portal Vite application is built after the fix THEN the system SHALL CONTINUE TO produce a working build artifact without any new errors introduced

3.4 WHEN the ovds-mor Vite application is built after the fix THEN the system SHALL CONTINUE TO produce a working build artifact without any new errors introduced

3.5 WHEN shared package exports are modified to add missing re-exports THEN the system SHALL CONTINUE TO export all previously working symbols unchanged

3.6 WHEN `@ovds/database` is updated to export `PrismaService` THEN the system SHALL CONTINUE TO export all previously available Prisma types and the generated client

3.7 WHEN `tsconfig` files are adjusted for `moduleResolution` THEN the system SHALL CONTINUE TO resolve all previously working imports correctly

3.8 WHEN ESLint unused-import violations are fixed by removing imports THEN the system SHALL CONTINUE TO compile and behave identically — no runtime dependency on those removed imports

3.9 WHEN the `@types/react` version conflict is resolved THEN the system SHALL CONTINUE TO render all existing UI components correctly without breaking any existing JSX usage

3.10 WHEN renamed-type import sites are updated (`EimsIntegrationConfig` → `IntegrationConfig`, etc.) THEN the system SHALL CONTINUE TO represent the same data structures at runtime
