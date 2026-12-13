---
name: nx-monorepo-hygiene-and-balancer
description: Audits, deduplicates, renames, cleans fragmented files, and balances code across an Nx monorepo using React, NestJS, and Prisma. Use when cleaning up the workspace, enforcing naming conventions, removing duplicate files, or refactoring oversized files into shared Nx libraries.
---

# Nx Monorepo Hygiene, Deduplicator & Code Balancer

## Overview
This skill enforces strict architectural boundaries, consistent naming conventions, dead/duplicate file removal, and balanced file sizes across an **Nx + React + NestJS + Prisma** monorepo.

## Safety Rules (Strict Guardrails)
1. **NEVER modify or delete inside `node_modules/`, `.nx/`, `dist/`, `.git/`, or `prisma/migrations/`.** Only inspect `package.json` and `pnpm-lock.yaml`/`package-lock.json`/`yarn.lock` when auditing dependencies.
2. **Always run a dry-run audit first.** Present a summary table of proposed deletions, renames, and moves before modifying files.
3. **Verify Nx dependency graph integrity** after any file move or rename using `npx nx graph` or `npx nx affected -t lint typecheck test`.
4. **Update barrel exports (`index.ts`)** whenever files inside `packages/` are renamed, moved, or deleted.

---

## Phase 1: Fragmented & Duplicate File Cleaner

Scan `apps/` and `packages/` (excluding `node_modules` and build artifacts) for:
* **OS/Editor fragments & conflict files:** `* copy.*`, `* (1).*`, `*.bak`, `*.tmp`, `*.orig`, `*.swp`, `.DS_Store`, `Thumbs.db`.
* **Orphaned & empty files:** Zero-byte `.ts`/`.tsx` files, unused `.spec.ts` files whose target implementation no longer exists, or orphaned `.css`/`.module.css` files.
* **Exact & near-duplicate code:**
  * Run `npx jscpd apps/ packages/ --ignore "**/node_modules/**,**/dist/**,**/*.spec.ts"` (or inspect AST/hashes) to detect duplicated blocks > 15 lines.
  * Check for duplicate DTOs, interfaces, or helper functions defined separately in React (`apps/web`) and NestJS (`apps/api`) instead of `packages/shared/*`.

**Action:**
* Delete verified OS fragments, conflict copies, and empty files.
* Consolidate duplicated types, DTOs, validation schemas (e.g., Zod/class-validator), and utilities into `packages/shared/util` or `packages/shared/types`, then rewrite imports to use the Nx path alias (e.g., `@org/shared/types`).

---

## Phase 2: Naming Convention Enforcer

Standardize file names across the workspace using **kebab-case** for all files and folders unless explicitly required by framework conventions.

### 1. Shared & General (`packages/shared/*`)
* Utilities: `<feature>.util.ts` (e.g., `date-format.util.ts`)
* Constants/Enums: `<domain>.constants.ts`, `<domain>.enum.ts`
* Types/Interfaces: `<domain>.types.ts` or `.interface.ts`

### 2. React (`apps/<react-app>` & `packages/<feature>/ui`)
* Components: **kebab-case** file name with **PascalCase** exported component (`user-profile-card.tsx` -> `export function UserProfileCard`) OR consistent PascalCase if already standardized across the app (match existing majority, default to `kebab-case`).
* Hooks: `use-<hook-name>.ts` (e.g., `use-auth-session.ts`)
* Contexts/Stores: `<name>.context.tsx` / `<name>.store.ts`
* Tests: `<component-name>.spec.tsx`

### 3. NestJS (`apps/<nest-app>` & `packages/<feature>/api`)
* Modules: `<feature>.module.ts`
* Controllers: `<feature>.controller.ts`
* Services: `<feature>.service.ts`
* DTOs: `<action>-.dto.ts` (e.g., `create-user.dto.ts`, `update-user.dto.ts`)
* Guards / Interceptors / Pipes / Decorators: `<name>.guard.ts`, `<name>.interceptor.ts`, `<name>.pipe.ts`, `<name>.decorator.ts`
* Repositories / Prisma wrappers: `.repository.ts`

### 4. Prisma (`prisma/` or `packages/database/prisma/`)
* Schema files: `schema.prisma` (or multi-file `<domain>.prisma` in `prisma/schema/`)
* Seed scripts: `seed.ts` or `<domain>.seed.ts`
* Prisma service/client wrapper: `prisma.service.ts`, `prisma.module.ts`
* Never hand-edit generated client files; regenerate via `npx prisma generate` if schema paths move.

**Action:**
* Use `git mv <old-path> <new-path>` to preserve git history.
* Update all relative imports, Nx path aliases, and `index.ts` exports.

---

## Phase 3: Code Balancer & Nx Library Refactoring

Identify bloated, unbalanced files ("God files") and misplaced business logic:

### Thresholds & Splitting Rules
1. **React Components (> 250 lines):**
   * Extract stateful logic and API calls into `use-<feature>.ts`.
   * Split sub-views into smaller presentational components in the same feature folder.
   * Move reusable UI primitives to `packages/shared/ui`.
2. **NestJS Services (> 300 lines) & Controllers (> 150 lines):**
   * Controllers must only handle routing, request parsing, and response mapping. Move business logic to `.service.ts`.
   * Split bloated services into focused domain services (e.g., `user-auth.service.ts`, `user-profile.service.ts`) or extract complex Prisma queries into `.repository.ts`.
3. **Prisma Schema & Queries:**
   * Ensure Prisma Client types are imported from a single shared data-access library (e.g., `@org/data-access/prisma`) rather than scattered direct `@prisma/client` imports in frontend apps.
   * Break massive Prisma seed or query files into domain-specific modules.
4. **Nx Boundary Balance (`apps/` vs `packages/`):**
   * Keep `apps/` thin (routing, app bootstrap, environment wiring).
   * Move domain features into `packages/<scope>/<type>` following Nx conventions (`feature-*`, `data-access-*`, `ui-*`, `util-*`).

---

## Execution Workflow

When invoked, follow these steps in order:

1. **Discover Workspace Structure:**
   * Read `nx.json`, `tsconfig.base.json`, `package.json`, and `prisma/schema.prisma`.
   * List all projects via `npx nx show projects`.
2. **Generate Audit Report:**
   * Group findings into:
     1. **Junk / Duplicate Files to Delete**
     2. **Files to Rename (Convention Mismatches)**
     3. **Duplicate Code to Consolidate into `packages/`**
     4. **Oversized / Unbalanced Files to Split**
3. **Apply Changes Incrementally:**
   * Step A: Remove junk/fragmented files.
   * Step B: Rename files via `git mv` and fix imports.
   * Step C: Deduplicate shared types/DTOs/utils into `packages/shared/*`.
   * Step D: Refactor oversized React/NestJS/Prisma files.
4. **Validate Workspace:**
   * Run `npx prisma generate` (if Prisma files changed).
   * Run `npx nx affected -t lint typecheck test` (or `npx nx run-many -t lint typecheck`).
   * Verify zero broken imports or circular dependency warnings (`@nx/enforce-module-boundaries`).
