import { PrismaClient } from '@ovds/database';

export interface TenantContext {
  tenantId: string;
  subdomain: string;
}

declare global {
  namespace Prisma {
    interface Client {
      $tenant: TenantContext | null;
    }
  }
}

const tenantBypassModels = {
  Tenant: {
    findUnique: ({ args, query }: any) => query(args),
    findMany: ({ args, query }: any) => query(args),
  },
  GlobalSetting: {
    findUnique: ({ args, query }: any) => query(args),
    findMany: ({ args, query }: any) => query(args),
  },
  TenantRegistry: {
    findUnique: ({ args, query }: any) => query(args),
    findMany: ({ args, query }: any) => query(args),
  },
  PayCommission: {
    findUnique: ({ args, query }: any) => query(args),
    findMany: ({ args, query }: any) => query(args),
  },
  PayBand: {
    findUnique: ({ args, query }: any) => query(args),
    findMany: ({ args, query }: any) => query(args),
  },
  PayrollEntryGroup: {
    findUnique: ({ args, query }: any) => query(args),
    findMany: ({ args, query }: any) => query(args),
  },
  PfSubscription: {
    findUnique: ({ args, query }: any) => query(args),
    findMany: ({ args, query }: any) => query(args),
  },
} as const;

export function createTenantClient(
  prisma: PrismaClient,
  context: TenantContext
): PrismaClient {
  return prisma.$extends({
    name: 'tenantIsolation',
    query: {
      $allModels: {
        async $allOperations({ args, query }: any) {
          if (args?.where && typeof args.where === 'object') {
            args.where = {
              ...args.where,
              tenantId: context.tenantId,
            };
          } else if (!args?.where) {
            args = {
              ...args,
              where: { tenantId: context.tenantId },
            };
          }
          return query(args);
        },
      },
    },
  }).$extends({
    name: 'tenantBypass',
    query: tenantBypassModels as any,
  }) as any;
}

export function getTenantContext(prisma: PrismaClient): TenantContext | null {
  return (prisma as any).$tenant ?? null;
}