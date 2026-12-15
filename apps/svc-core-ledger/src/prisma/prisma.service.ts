import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { getTenantContext } from '../common/tenant-context';
import { PrismaArgs, TENANT_MODELS, applyTenantScope } from '../common/tenant-scope';
import { decryptSensitiveResult, encryptSensitiveData } from '../common/field-crypto';
import { PrismaClient } from '../generated/prisma-ledger';
import { RlsScope, applyRlsContext, applySystemJobContext } from './rls-context';

// Service-owned Prisma client (generated from prisma/schema.prisma into
// src/generated/prisma-ledger — regenerate via `pnpm nx run svc-core-ledger:build`,
// which runs prisma generate first). Never import the main @ovds/database client
// here: database-per-service isolation (SKILL.md §3).
// Prisma 7 requires a driver adapter for direct PostgreSQL connections.
// @prisma/adapter-pg + pg are wired dynamically so this service typechecks and
// boots in environments where they are installed, and fails with Prisma's own
// explicit "driver adapter is required" error where they are not (README).
// Install both (`pnpm add @prisma/adapter-pg pg`) before the first live DB run.
function createPgAdapterOptions(): object {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaPg } = require('@prisma/adapter-pg');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pool } = require('pg');
    return { adapter: new PrismaPg(new Pool({ connectionString: process.env.DATABASE_URL })) };
  } catch {
    return {};
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super(createPgAdapterOptions() as never);
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  // Tenant-scoped client: every tenant-model operation is auto-stamped/scoped
  // from the AsyncLocalStorage context (SKILL.md §2.1), so a query that forgets
  // `where: { tenantId }` cannot leak across tenants. PostgreSQL RLS (migration
  // SQL) is the second layer.
  get tenantClient(): PrismaClient {
    // Context is read per-operation, not at access time: framework property
    // scans (e.g. Nest microservice client-hook probing at boot) touch every
    // getter, and throwing there crashes bootstrap. The guard still fires
    // before any query executes without a tenant context.
    return (this as any).$extends({
      name: 'tenantIsolation',
      query: {
        $allModels: {

          async $allOperations({ model, operation, args, query }: { model: string; operation: string; args: any; query: (a: any) => Promise<unknown> }) {
            const ctx = getTenantContext();
            if (!ctx?.tenantId || !ctx?.organizationUnitId) {
              throw new Error('Tenant context is missing. Use PrismaService.tenantClient only inside a gateway request (TenantInterceptor) or runWithTenant().');
            }
            if (!TENANT_MODELS.has(model)) {
              return query(args);
            }
            const scoped = applyTenantScope(args as PrismaArgs, ctx, operation);
            // Field-level encryption (SKILL.md §5.3): sensitive PII is stored
            // as AES-256-GCM ciphertext and decrypted on the way out,
            // including rows returned from writes and nested includes.
            if ('data' in scoped && scoped.data !== undefined &&
              (operation === 'create' || operation === 'createMany' || operation === 'update' || operation === 'upsert' || operation === 'updateMany')) {
              scoped.data = encryptSensitiveData(scoped.data);
            }
            const result = await query(scoped);
            return decryptSensitiveResult(result);
          },
        },
      },
       
    }) as any as PrismaClient;
  }

  // Runs fn inside ONE prisma.$transaction on the tenant-scoped client — the
  // business mutation, journal posting, and outbox insert commit atomically.
  // The transaction also binds the RLS GUCs (prisma/rls.sql) from the ALS
  // context, so PostgreSQL enforces the same tenant boundary as the client.
  async runInTransaction<T>(fn: (tx: PrismaClient) => Promise<T>): Promise<T> {
    const ctx = getTenantContext();
    if (!ctx?.tenantId || !ctx?.organizationUnitId) {
      throw new Error('Tenant context is missing. Use PrismaService.runInTransaction only inside a gateway request (TenantInterceptor) or runWithTenant().');
    }
    const scope: RlsScope = { tenantId: ctx.tenantId, organizationUnitId: ctx.organizationUnitId };
    return this.tenantClient.$transaction(async (tx) => {
      await applyRlsContext(tx as never, scope);
      return fn(tx as never);
    }) as Promise<T>;
  }

  // Cross-tenant transaction for system jobs (outbox relay, recurring sweep)
  // that run outside any gateway request — tenantClient/runInTransaction
  // cannot serve them because there is no ALS context. Without a scope the
  // transaction sets the system-job GUC (prisma/rls.sql bypass policy);
  // with a scope it binds that tenant's RLS GUCs instead and callers must
  // still pass explicit tenant where clauses (no $extends scoping here).
  async runSystemTransaction<T>(fn: (tx: PrismaClient) => Promise<T>, scope?: RlsScope): Promise<T> {
    return this.$transaction(async (tx) => {
      if (scope) {
        await applyRlsContext(tx as never, scope);
      } else {
        await applySystemJobContext(tx as never);
      }
      return fn(tx as never);
    }) as Promise<T>;
  }
}
