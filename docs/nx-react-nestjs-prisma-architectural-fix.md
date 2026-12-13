---
name: nx-react-nestjs-prisma-architectural-fix
description: Diagnoses and resolves architectural, boundary, circular dependency, and structural design errors across an Nx monorepo using React, NestJS, and Prisma. Use when fixing module boundaries, TypeScript path issues, Prisma client sharing, or tight coupling between frontend and backend.
---

# Architectural & Structural Error Resolution (Nx + React + NestJS + Prisma)

## Role & Objective
Act as a Principal Full-Stack Systems Architect. When structural, build, or design errors arise in this monorepo, resolve the root architectural flaw rather than applying superficial workarounds (e.g., never use `// @ts-ignore`, `any`, or bypass Nx lint rules).

---

## Core Architectural Rules

### 1. Nx Monorepo Boundaries & Dependency Graph
* **Strict Layering:** Enforce dependency directions: `apps/*` -> `packages/feature-*` -> `packages/data-access-*` -> `packages/ui-*` / `packages/util-*`.
* **No Cross-App Imports:** `apps/web` (React) must **never** import directly from `apps/api` (NestJS). All shared contracts must live in a framework-agnostic library (e.g., `packages/shared/types` or `packages/shared/dtos`).
* **Circular Dependencies:** When Nx reports a circular dependency (`@nx/enforce-module-boundaries`), extract the shared interfaces, constants, or helpers into a lower-level `util` or `types` library.
* **Barrel Files (`index.ts`):** Only export public APIs from a library's `index.ts`. Never deep-import into another library's `src/` folder.

### 2. Prisma & Database Isolation
* **Backend-Only Runtime:** `@prisma/client` runtime code must **only** be imported by NestJS (`apps/api` or `packages/api/data-access`). Never bundle Prisma Client into the React frontend.
* **Frontend Type Sharing:** If React needs database model shapes, either:
  1. Export pure TypeScript interfaces/DTOs from a shared library (`packages/shared/api-interfaces`), OR
  2. Use `import type { User } from '@prisma/client'` strictly in type-only shared files (ensuring zero runtime JS emission).
* **Prisma Service Encapsulation:** Centralize `PrismaService` in a dedicated NestJS module (`PrismaModule`) inside a backend data-access library. Inject it into feature services rather than instantiating `new PrismaClient()` multiple times.

### 3. NestJS Structural Integrity
* **Module Encapsulation:** Every feature domain must have its own `*.module.ts`. Explicitly declare `exports: [...]` for any service needed by other modules.
* **Dependency Injection (DI) Errors:** When fixing `Nest can't resolve dependencies of the [Service]`:
  1. Verify the provider is listed in the current module's `providers` array OR imported via its parent module in `imports`.
  2. Check for circular module dependencies; resolve by extracting shared logic into a third module first, using `forwardRef()` only as a last resort.
* **DTO Validation:** Keep `class-validator` and `class-transformer` decorators in backend DTOs or dedicated shared validation libraries configured with `emitDecoratorMetadata: true`.

### 4. React Structural Integrity
* **Smart vs. Dumb Components:** Keep API calls, state management, and routing inside `packages/feature-*` containers. Keep `packages/ui-*` components pure, stateless, and driven strictly by props.
* **Environment Variables:** Never access `process.env` directly inside shared libraries. Pass configuration down from `apps/web` or use `import.meta.env` (if using Vite) behind an abstraction.

---

## Diagnostic & Fix Workflow

When presented with an error, execute these steps in order:

1. **Classify the Structural Smell:**
   * *Boundary Violation:* Importing backend code/Prisma runtime into React, or crossing Nx domain tags.
   * *Circular Dependency:* Two libraries or NestJS modules importing each other.
   * *Resolution / TS Path Error:* Missing `tsconfig.base.json` path mapping or unexported symbol in `index.ts`.
   * *DI / Runtime Wiring Error:* Missing NestJS module export/import or leaked Prisma instance.

2. **Verify Project Configuration:**
   * Inspect `tsconfig.base.json` to ensure `@org/lib-name` maps cleanly to `packages/.../src/index.ts`.
   * Inspect `project.json` tags (`scope:*`, `type:*`) to ensure fixes comply with `.eslintrc.json` / `eslint.config.mjs` module boundary rules.

3. **Apply the Structural Refactor:**
   * Move misplaced types/DTOs to `packages/shared/*`.
   * Expose missing services via NestJS `@Module({ exports: [...] })`.
   * Re-export public symbols in the target library's `src/index.ts`.

4. **Validate:**
   * Ensure the fix resolves TypeScript compilation (`tsc --noEmit`), Nx graph constraints (`nx graph`), and runtime bundling without disabling lint rules.
