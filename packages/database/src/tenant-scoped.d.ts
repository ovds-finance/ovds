import { PrismaClient, Prisma } from '@prisma/client';
export type TenantMode = 'TENANT' | 'BYPASS';
export interface TenantContext {
    companyId?: string;
    mode: TenantMode;
}
/**
 * Hard guard for application code: in TENANT mode, companyId must be present.
 */
export declare function assertCompanyId(ctx: TenantContext): string;
/**
 * Ensure Prisma `where` clauses include `companyId` for tenant-scoped queries.
 *
 * Usage:
 *  const where = withCompanyWhere(ctx, { id });
 *  await prisma.invoice.findFirst({ where });
 */
export declare function withCompanyWhere<T extends Record<string, any>>(ctx: TenantContext, where: T): T;
/**
 * Ensure Prisma create/update payloads include `companyId`.
 */
export declare function withCompanyData<T extends Record<string, any>>(ctx: TenantContext, data: T): T;
/**
 * A narrow interface for tenant-safe model operations.
 *
 * NOTE: This wrapper only covers the most common CRUD entry points.
 * Extend as needed once the pattern is rolled out across all modules.
 */
export type TenantSafeModel<TModel> = {
    findMany: (args: Prisma.Subset<Prisma.Args<TModel, 'findMany'>, any>) => any;
    findFirst: (args: Prisma.Subset<Prisma.Args<TModel, 'findFirst'>, any>) => any;
    findUnique: (args: Prisma.Subset<Prisma.Args<TModel, 'findUnique'>, any>) => any;
    create: (args: Prisma.Subset<Prisma.Args<TModel, 'create'>, any>) => any;
    update: (args: Prisma.Subset<Prisma.Args<TModel, 'update'>, any>) => any;
    updateMany: (args: Prisma.Subset<Prisma.Args<TModel, 'updateMany'>, any>) => any;
    delete: (args: Prisma.Subset<Prisma.Args<TModel, 'delete'>, any>) => any;
    deleteMany: (args: Prisma.Subset<Prisma.Args<TModel, 'deleteMany'>, any>) => any;
};
/**
 * Create tenant-safe proxies around Prisma model delegates.
 */
export declare function createTenantSafeClient(prisma: PrismaClient, ctx: TenantContext, modelNames: Array<keyof PrismaClient>): Record<string, any>;
//# sourceMappingURL=tenant-scoped.d.ts.map