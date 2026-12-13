import type { TenantContext } from './tenant-context';

// Models owned by this service that carry tenantId + organizationUnitId and must
// be auto-scoped by the Prisma $extends client (SKILL.md §2.1). Tenant itself is
// the root and is never scoped; AuditLog/ProcessedEvent are scoped on read but
// are append-only on write.
export const TENANT_MODELS = new Set([
  'Account',
  'BankAccount',
  'FiscalPeriod',
  'Contact',
  'TaxRate',
  'Item',
  'Document',
  'DocumentItem',
  'DocumentItemTax',
  'Transaction',
  'JournalEntry',
  'JournalLine',
  'RecurringSchedule',
  'OutboxEvent',
  'ProcessedEvent',
  'AuditLog',
]);

const READ_OPS = new Set([
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'updateMany',
  'deleteMany',
]);

export interface PrismaArgs {
  where?: Record<string, unknown>;
  data?: Record<string, unknown> | Record<string, unknown>[];
  [key: string]: unknown;
}

// Pure scoping rule used by the $extends extension in prisma.service.ts.
// Kept side-effect free so the isolation contract is unit-testable without a DB:
// - reads/updates/deletes: force where.tenantId/where.organizationUnitId and
//   hide soft-deleted rows (deletedAt: null) unless the caller already set one;
// - create: stamp tenantId/organizationUnitId (createMany takes an array);
// - createMany/update/upsert: stamp on data as well.
export function applyTenantScope(args: PrismaArgs, ctx: TenantContext, operation: string): PrismaArgs {
  const scope = { tenantId: ctx.tenantId, organizationUnitId: ctx.organizationUnitId };

  if (READ_OPS.has(operation)) {
    const where = { ...(args.where ?? {}) };
    where.tenantId = ctx.tenantId;
    where.organizationUnitId = ctx.organizationUnitId;
    if (!('deletedAt' in where)) {
      where.deletedAt = null;
    }
    return { ...args, where };
  }

  if (operation === 'create' || operation === 'createMany') {
    const data = args.data;
    if (Array.isArray(data)) {
      return { ...args, data: data.map((row) => ({ ...row, ...scope })) };
    }
    return { ...args, data: { ...(data ?? {}), ...scope } };
  }

  if (operation === 'update' || operation === 'upsert') {
    const where = { ...(args.where ?? {}), ...scope };
    return { ...args, where };
  }

  return args;
}
