---
name: nx-react-nestjs-prisma-e2e-verification
description: Universal post-development verification and error-free delivery protocol for Nx monorepos using React, NestJS, and Prisma. Automatically enforces schema synchronization, end-to-end type safety, DTO validation, backend/frontend builds, and endpoint integration checks after adding or modifying any module or endpoint.
---

# Universal Nx + React + NestJS + Prisma End-to-End Verification Skill

## Trigger Condition
Execute this workflow **immediately after** creating, modifying, or refactoring any Prisma model, NestJS module/controller/service/DTO, shared library, or React API client/hook/component. Do not mark a task complete until all gates pass with zero errors.

---

## Phase 1: Database & Prisma Layer Integrity
1. **Schema Validation & Formatting**
   - Run `npx prisma validate` and `npx prisma format` to ensure valid relations, indexes, and syntax.
2. **Client Generation & Migration Check**
   - Run `npx prisma generate` so the Prisma Client types match the latest `schema.prisma`.
   - Verify whether a migration is required (`npx prisma migrate dev --name <descriptive_name>` in dev, or `npx prisma migrate status` to confirm no pending drift).
3. **Query & Transaction Safety Audit**
   - Ensure all write operations across multiple tables use `prisma.$transaction(...)`.
   - Confirm `select` or `include` statements do not expose sensitive fields (e.g., `passwordHash`, tokens, internal secrets).
   - Verify proper handling of Prisma error codes (`P2002` Unique constraint, `P2025` Record not found) mapped to clean NestJS HTTP exceptions (`ConflictException`, `NotFoundException`).

---

## Phase 2: Shared Contracts & DTO Consistency (Nx Libraries)
1. **Single Source of Truth**
   - Ensure shared interfaces, enums, and response types reside in the shared Nx library (e.g., `libs/shared/types` or `libs/api-interfaces`) and are imported cleanly via `@<workspace>/...` path aliases—never via relative `../../../` cross-app imports.
2. **Request Validation (`class-validator` & `class-transformer`)**
   - Every NestJS controller `@Body()`, `@Query()`, and `@Param()` must use a strongly-typed DTO class.
   - Confirm validation decorators (`@IsString()`, `@IsUUID()`, `@IsOptional()`, `@Type(() => Number)`, etc.) match the exact Prisma field types and optionality.
   - Verify `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` is respected by all incoming payloads.

---

## Phase 3: NestJS Backend Module & Endpoint Verification
1. **Module Wiring**
   - Confirm every new or modified `Service` and `Controller` is properly registered in its feature `@Module` (`providers`, `controllers`, `exports`) and imported into `AppModule`.
   - Verify `PrismaService` is injected cleanly without circular dependency errors (`forwardRef` avoided unless strictly necessary).
2. **Route, Guard & Swagger Alignment**
   - Verify HTTP methods (`@Get`, `@Post`, `@Patch`, `@Delete`), route paths, and `@Param('id', ParseUUIDPipe)` (or `ParseIntPipe`) match REST conventions.
   - Confirm authentication/authorization guards (`@UseGuards(...)`, `@Roles(...)`) are applied appropriately (and public routes are explicitly marked if global guards exist).
   - Ensure Swagger/OpenAPI decorators (`@ApiTags`, `@ApiOperation`, `@ApiResponse`) match actual return payloads.
3. **Backend Typecheck, Lint & Build**
   - Run Nx targeted checks for the API app and affected libs:
     ```bash
     npx nx affected -t lint typecheck build --base=main
     ```
     *(Or explicitly target the backend app: `npx nx run <api-app>:build`)*

---

## Phase 4: React Frontend Integration & Type Sync
1. **API Client & Endpoint Path Parity**
   - Cross-check every React API service call (`fetch`, `axios`, or generated OpenAPI/React Query hooks) against the NestJS controller:
     - Exact URL path & route parameters
     - HTTP method (`PATCH` vs `PUT`, etc.)
     - Query parameter names and serialization
     - Request body payload shape matching the NestJS DTO
     - Response data wrapper shape (e.g., `{ data, meta }` vs raw entity)
2. **State, Caching & Error Handling**
   - Verify cache invalidation (e.g., TanStack Query `queryClient.invalidateQueries`) runs on all mutations (`POST`, `PATCH`, `DELETE`).
   - Confirm UI handles loading, empty, and API error states (`400` validation errors, `401/403` auth errors, `404`, `500`) gracefully without unhandled promise rejections.
3. **Frontend Typecheck, Lint & Build**
   - Run Nx checks for the React web app:
     ```bash
     npx nx run <web-app>:lint
     npx nx run <web-app>:typecheck
     npx nx run <web-app>:build
     ```

---

## Phase 5: End-to-End (E2E) Runtime & Endpoint Verification
1. **Automated Tests**
   - Run unit and integration tests for affected projects:
     ```bash
     npx nx affected -t test --base=main
     ```
2. **Live Endpoint Smoke Test (Mandatory for New/Modified Routes)**
   - Verify the NestJS server boots cleanly without dependency injection or port/env errors.
   - Test every newly added or modified endpoint end-to-end:
     - **Happy Path (`200` / `201`)**: Valid payload returns expected schema and persists accurately in Prisma.
     - **Validation Failure (`400`)**: Invalid/missing fields are rejected cleanly by `ValidationPipe`.
     - **Auth / Not Found (`401` / `403` / `404`)**: Unauthorized requests or invalid IDs return expected HTTP status codes without `500 Internal Server Error`.
3. **Workspace Graph & Cleanliness Check**
   - Run `npx nx graph` (or `npx nx show projects`) if new libraries were added to ensure no circular project dependencies exist (`@nx/enforce-module-boundaries`).

---

## Final Output Checklist (Report to User After Every Change)
Before concluding any coding response, verify and briefly confirm:
- [ ] **Prisma**: Schema valid, client generated, migrations synced.
- [ ] **NestJS**: DTOs validated, module wired, `lint` + `build` green.
- [ ] **React**: API hooks/services match backend routes & types, `lint` + `typecheck` + `build` green.
- [ ] **E2E**: Affected tests pass and modified endpoints verified against `2xx` and `4xx` cases.
