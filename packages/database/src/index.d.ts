/**
 * @ovds/database — single export point
 *
 * Provides the fully-typed Prisma client and all generated types / enums.
 *
 * -- Architecture note --------------------------------------------------------
 * The NestJS-injectable PrismaService (connection pooling, onModuleInit /
 * onModuleDestroy lifecycle hooks) intentionally lives in:
 *   apps/backend/src/prisma/prisma.service.ts
 *
 * This package is the single source of truth for:
 *   • All Prisma-generated TypeScript types (models, input types, enums)
 *   • The raw PrismaClient constructor (used by PrismaService internally)
 *   • Utility re-exports so backend modules never import from @prisma/client directly
 *
 * Backend modules should import types from '@ovds/database', not from '@prisma/client'.
 * -----------------------------------------------------------------------------
 *
 * Models available (as of last prisma generate):
 *   BankPayrollExport, DepreciationSchedule, IntercompanyElimination,
 *   WhtCertificate, PayeDeclaration, PensionRemittance, CrmDeal, CrmPipeline,
 *   + all other models in packages/database/prisma/schema.prisma
 */
export { PrismaClient, Prisma } from '@prisma/client';
export type { AuditLog, BankStatementLine, SectorCode, EntryStatus } from '@prisma/client';
export { Role, LeaveType, LeaveStatus, AttendanceStatus, CompanyType } from '@ovds/shared';
export type { AuditLog as AuditLogType } from './prisma-stubs';
export * from './tenant-scoped';
export * from './tenant-context.middleware';
export { buildTenantScopedExtension } from './tenant-extension-builder';
export type { DeploymentMode } from './tenant-extension-builder';
import { PrismaClient, Prisma } from '@prisma/client';
/**
 * Typed Prisma interactive transaction client.
 * Pass this type to service methods that must run inside a transaction.
 */
export type PrismaTxClient = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;
/**
 * Prisma batch payload — returned by createMany, updateMany, deleteMany.
 * Re-exported for convenience so callers don't need to import Prisma directly.
 */
export type PrismaBatchPayload = Prisma.BatchPayload;
/**
 * Standard pagination parameters used in findMany queries.
 *
 * Usage:
 *   await prisma.invoice.findMany({
 *     ...paginateQuery(page, limit),
 *     where: { companyId },
 *   });
 */
export declare function paginateQuery(page?: number, limit?: number): {
    skip: number;
    take: number;
};
/**
 * Build a standard pagination metadata object from a total count.
 *
 * Usage:
 *   const total = await prisma.invoice.count({ where });
 *   const items = await prisma.invoice.findMany({ ...paginateQuery(page, limit), where });
 *   return { items, pagination: paginationMeta(total, page, limit) };
 */
export declare function paginationMeta(total: number, page: number, limit: number): {
    total: number;
    page: number;
    limit: number;
    pages: number;
    hasNext: boolean;
    hasPrev: boolean;
};
/**
 * Build a PaginatedResponse<T> meta object from a total count.
 * Uses pageSize/totalPages/hasNextPage/hasPrevPage field names to match PaginatedResponse<T>.
 *
 * Usage:
 *   const [items, total] = await Promise.all([
 *     prisma.vatInputLedger.findMany({ ...paginateQuery(page, pageSize), where }),
 *     prisma.vatInputLedger.count({ where }),
 *   ]);
 *   return { data: items, meta: buildMeta(total, page, pageSize) };
 */
export declare function buildMeta(total: number, page: number, pageSize: number): {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
};
/**
 * Build a Prisma `orderBy` clause from a sort key and direction.
 * Supports nested keys using dot notation: "department.name"
 *
 * Usage:
 *   orderByClause('department.name', 'asc')
 *   // → { department: { name: 'asc' } }
 */
export declare function orderByClause(key: string, direction?: 'asc' | 'desc'): Record<string, any>;
/**
 * Build a Prisma `contains` filter for search fields.
 *
 * Note: mode: 'insensitive' is PostgreSQL-only and not supported by MariaDB/MySQL.
 * Case-insensitivity is handled by the utf8mb4_general_ci collation at the column level.
 *
 * Usage:
 *   const where = searchFilter(['name', 'tin', 'email'], 'acme');
 *   // → { OR: [{ name: { contains: 'acme' } }, ...] }
 */
export declare function searchFilter(fields: string[], query: string): {
    OR: Array<Record<string, any>>;
} | Record<string, never>;
/**
 * Build a Prisma `where` clause for a date range on a given field.
 *
 * Usage:
 *   dateRangeFilter('createdAt', '2026-01-01', '2026-03-31')
 *   // → { createdAt: { gte: Date('2026-01-01'), lte: Date('2026-03-31') } }
 */
export declare function dateRangeFilter(field: string, dateFrom: string | Date | undefined, dateTo: string | Date | undefined): Record<string, any>;
/**
 * Build a composite `where` clause merging multiple filter objects.
 * Undefined / empty-object filters are skipped.
 *
 * Usage:
 *   const where = mergeFilters(
 *     { companyId },
 *     searchFilter(['name'], search),
 *     dateRangeFilter('createdAt', dateFrom, dateTo),
 *     status ? { status } : {},
 *   );
 */
export declare function mergeFilters(...filters: Record<string, any>[]): Record<string, any>;
export declare const FraudAlertStatus: {
    readonly SUSPECTED: "SUSPECTED";
    readonly UNDER_INVESTIGATION: "UNDER_INVESTIGATION";
    readonly CLEARED: "CLEARED";
    readonly CONFIRMED: "CONFIRMED";
};
export type FraudAlertStatus = typeof FraudAlertStatus[keyof typeof FraudAlertStatus];
export declare const BusinessType: {
    readonly SOLE_PROPRIETORSHIP: "SOLE_PROPRIETORSHIP";
    readonly SHARE_COMPANY: "SHARE_COMPANY";
    readonly PLC: "PLC";
    readonly PARTNERSHIP: "PARTNERSHIP";
    readonly NGO: "NGO";
};
export type BusinessType = typeof BusinessType[keyof typeof BusinessType];
export declare const TargetSystem: {
    readonly PORTAL: "PORTAL";
    readonly OVDS_SYNC: "OVDS_SYNC";
};
export type TargetSystem = typeof TargetSystem[keyof typeof TargetSystem];
export declare const VerificationStatus: {
    readonly PENDING: "PENDING";
    readonly SUBMITTED: "SUBMITTED";
    readonly APPROVED: "APPROVED";
    readonly REJECTED: "REJECTED";
};
export type VerificationStatus = typeof VerificationStatus[keyof typeof VerificationStatus];
export declare const JournalEntryStatus: {
    readonly DRAFT: "DRAFT";
    readonly POSTED: "POSTED";
    readonly REVERSED: "REVERSED";
    readonly VOIDED: "VOIDED";
};
export type JournalEntryStatus = typeof JournalEntryStatus[keyof typeof JournalEntryStatus];
export declare const AccountType: {
    readonly ASSET: "ASSET";
    readonly LIABILITY: "LIABILITY";
    readonly EQUITY: "EQUITY";
    readonly INCOME: "INCOME";
    readonly EXPENSE: "EXPENSE";
};
export type AccountType = typeof AccountType[keyof typeof AccountType];
export declare const AccountCategory: {
    readonly HEADER: "HEADER";
    readonly CASH: "CASH";
    readonly BANK: "BANK";
    readonly ACCOUNTS_RECEIVABLE: "ACCOUNTS_RECEIVABLE";
    readonly ACCOUNTS_PAYABLE: "ACCOUNTS_PAYABLE";
    readonly INVENTORY: "INVENTORY";
    readonly FIXED_ASSET: "FIXED_ASSET";
    readonly CURRENT_ASSET: "CURRENT_ASSET";
    readonly CURRENT_LIABILITY: "CURRENT_LIABILITY";
    readonly LONG_TERM_LIABILITY: "LONG_TERM_LIABILITY";
    readonly EQUITY: "EQUITY";
    readonly REVENUE: "REVENUE";
    readonly OTHER_INCOME: "OTHER_INCOME";
    readonly OPERATING_EXPENSE: "OPERATING_EXPENSE";
    readonly COST_OF_GOODS_SOLD: "COST_OF_GOODS_SOLD";
    readonly OTHER_EXPENSE: "OTHER_EXPENSE";
    readonly INVESTMENT: "INVESTMENT";
    readonly TAX: "TAX";
};
export type AccountCategory = typeof AccountCategory[keyof typeof AccountCategory];
/** Prisma Decimal stub — the real type is provided by the generated client. */
export type Decimal = number;
export declare const DeclarationStatus: {
    readonly DRAFT: "DRAFT";
    readonly SUBMITTED: "SUBMITTED";
    readonly UNDER_REVIEW: "UNDER_REVIEW";
    readonly AUDITED: "AUDITED";
    readonly CLEARED: "CLEARED";
    readonly AMENDED: "AMENDED";
};
export type DeclarationStatus = typeof DeclarationStatus[keyof typeof DeclarationStatus];
declare const PrismaService_base: any;
export declare class PrismaService extends PrismaService_base {
}
//# sourceMappingURL=index.d.ts.map