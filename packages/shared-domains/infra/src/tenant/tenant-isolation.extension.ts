import { PrismaClient } from '@ovds/database';

export interface TenantContext {
  tenantId: string;
  subdomain: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Prisma {
    interface Client {
      $tenant: TenantContext | null;
    }
  }
}

// Models that should bypass tenant isolation (global / cross-tenant data).
const BYPASS_MODELS = new Set([
  'Tenant', 'GlobalSetting', 'TenantRegistry',
  'PayCommission', 'PayBand', 'PayrollEntryGroup', 'PfSubscription',
]);

export function createTenantClient(
  prisma: PrismaClient,
  context: TenantContext,
): PrismaClient {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (prisma as any).$extends({
    name: 'tenantIsolation',
    query: {
      $allModels: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async $allOperations({ model, args, query }: { model: string; args: any; query: (a: any) => Promise<unknown> }) {
          if (BYPASS_MODELS.has(model)) return query(args);

          if (args.where && typeof args.where === 'object') {
            args.where = { ...args.where, tenantId: context.tenantId };
          } else {
            args = { ...args, where: { tenantId: context.tenantId } };
          }
          return query(args);
        },
      },
    },
  }) as unknown as PrismaClient;
}

export function getTenantContext(prisma: PrismaClient): TenantContext | null {
  return (prisma as unknown as { $tenant: TenantContext | null }).$tenant ?? null;
}
