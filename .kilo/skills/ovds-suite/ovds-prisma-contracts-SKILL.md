---
name: ovds-prisma-contracts
description: Workflow and safety rules for modifying the ~11.2k-line MySQL Prisma schema in packages/database and regenerating Zod schemas in packages/contracts. Use whenever editing schema.prisma, creating migrations, or updating API DTOs.
---

# OVDS Prisma (`packages/database`) & Zod Contracts (`packages/contracts`)

## 1. Navigating the ~11.2k-Line MySQL Schema
- **Do Not Read Blindly**: Never dump the entire `schema.prisma` into context. Use `grep` / symbol search for `model <ModelName>` or `enum <EnumName>` in `packages/database/prisma/schema.prisma`.
- **MySQL Conventions**:
  - Always index foreign keys explicitly (`@@index([tenantId])`, `@@index([invoiceId])`) because MySQL requires explicit indexes on foreign key columns for join performance.
  - Use `Decimal(19, 4)` for monetary amounts and `Decimal(10, 6)` for tax/exchange rates—never `Float`.
  - Include `tenantId` on all tenant-scoped models to preserve `@ovds/infra` tenant sharding compatibility.
  - Include `createdAt`, `updatedAt`, and `deletedAt` (soft-delete) on core business entities; omit `deletedAt` on immutable ledger/audit tables.

## 2. Migration & Generation Pipeline (Strict Order)
Whenever `packages/database/prisma/schema.prisma` is modified, execute these steps in exact sequence:
1. **Format & Validate**:
   `npx prisma format --schema=packages/database/prisma/schema.prisma`
   `npx prisma validate --schema=packages/database/prisma/schema.prisma`
2. **Create MySQL Migration**:
   `npx prisma migrate dev --name <descriptive_snake_case_name> --schema=packages/database/prisma/schema.prisma`
3. **Regenerate Prisma Client & `zod-prisma-types`**:
   Run the database/contracts build or generate target via Nx so both the Prisma Client and `packages/contracts` Zod schemas stay in sync:
   `npx nx run database:generate`
   `npx nx run contracts:build`
4. **Verify Downstream Impact**:
   `npx nx affected -t typecheck lint --base=main`

## 3. Contract Boundary Rules (`packages/contracts` vs `packages/shared`)
- **Never Leak Sensitive Fields**: Configure `zod-prisma-types` exclusions or pick/omit schemas in `packages/contracts` so `passwordHash`, `secretKey`, `mfaSecret`, and internal shard routing columns are stripped from API response schemas.
- **API DTOs**: NestJS controllers in `backend` and `pos-pwa` and TanStack Query hooks in `packages/features` must validate/type against schemas exported from `@ovds/contracts`.
