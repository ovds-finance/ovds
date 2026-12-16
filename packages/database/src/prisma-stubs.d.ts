/**
 * Prisma type stubs — temporary until `prisma generate` is run under Prisma v7.
 *
 * The workspace uses @prisma/client@7.10.0, whose schema now requires a
 * prisma.config.ts (datasource URLs no longer live in schema.prisma). Until
 * that migration happens and `prisma generate` produces real types, these
 * minimal stubs let TypeScript compile.
 *
 * Once generate works, delete this file and restore:
 *   export { PrismaClient, Prisma } from '@prisma/client';
 */
export declare class PrismaClient {
    [key: string]: any;
    /** Accepts the standard PrismaClient options (adapter, log levels, …). */
    constructor(_options?: any);
    $connect(): Promise<void>;
    $disconnect(): Promise<void>;
    /** Interactive (function) form. */
    $transaction<T>(fn: (tx: any) => Promise<T>): Promise<T>;
    /** Sequential (array) form. */
    $transaction<T>(arg: Array<Promise<T>>): Promise<T[]>;
    $extends(_ext: unknown): this;
}
export type AuditLog = {
    id: string;
    action: string;
    entity: string;
    entityId: string;
    userId: string | null;
    companyId: string | null;
    createdAt: Date;
    metadata: unknown;
};
export declare namespace Prisma {
    type Subset<T, U> = T extends U ? T : never;
    type Args<TModel, TAction> = any;
    type InputJsonValue = any;
    type NullableJsonValue = any;
    type AccountWhereInput = Record<string, unknown>;
    type JournalEntryWhereInput = Record<string, unknown>;
    type LedgerEntryWhereInput = Record<string, unknown>;
    type TradeLicenseWhereInput = Record<string, unknown>;
    type TradeShipmentWhereInput = Record<string, unknown>;
    type TradeShipmentUpdateInput = Record<string, unknown>;
    type SortOrder = 'asc' | 'desc';
    type BatchPayload = {
        count: number;
    };
    type TransactionClient = any;
    const sql: (strings: TemplateStringsArray, ...values: unknown[]) => unknown;
    /**
     * Decimal stand-in matching the Prisma client's runtime Decimal surface:
     * constructor from string|number|Decimal, arithmetic (plus/minus/times/div),
     * comparisons (equals/gte/lte/isNegative) and formatting (toFixed/toString).
     */
    class Decimal {
        private readonly v;
        constructor(value: string | number | Decimal);
        plus(other: Decimal | string | number): Decimal;
        minus(other: Decimal | string | number): Decimal;
        times(other: Decimal | string | number): Decimal;
        div(other: Decimal | string | number): Decimal;
        equals(other: Decimal | string | number): boolean;
        gte(other: Decimal | string | number): boolean;
        lte(other: Decimal | string | number): boolean;
        gt(other: Decimal | string | number): boolean;
        lt(other: Decimal | string | number): boolean;
        greaterThan(other: Decimal | string | number): boolean;
        lessThan(other: Decimal | string | number): boolean;
        greaterThanOrEqualTo(other: Decimal | string | number): boolean;
        lessThanOrEqualTo(other: Decimal | string | number): boolean;
        isNegative(): boolean;
        isZero(): boolean;
        abs(): Decimal;
        neg(): Decimal;
        toFixed(dp?: number): string;
        toNumber(): number;
        toString(): string;
        toJSON(): string;
        valueOf(): number;
        static raw(v: string | number): Decimal;
        static abs(v: string | number): Decimal;
        private static toNumber;
    }
}
//# sourceMappingURL=prisma-stubs.d.ts.map