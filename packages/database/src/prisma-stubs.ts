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

/* eslint-disable @typescript-eslint/no-explicit-any */

export class PrismaClient {
  [key: string]: any;
  /** Accepts the standard PrismaClient options (adapter, log levels, …). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(_options?: any) {
    /* stub — options are honoured by the real generated client */
  }
  $connect(): Promise<void> { return Promise.resolve(); }
  $disconnect(): Promise<void> { return Promise.resolve(); }
  /** Interactive (function) form. */
  $transaction<T>(fn: (tx: any) => Promise<T>): Promise<T>;
  /** Sequential (array) form. */
  $transaction<T>(arg: Array<Promise<T>>): Promise<T[]>;
  $transaction<T>(
    arg: ((tx: any) => Promise<T>) | Array<Promise<T>>,
  ): Promise<T | T[]> {
    if (typeof arg === 'function') return arg(this);
    return Promise.all(arg) as Promise<any>;
  }
  $extends(_ext: unknown): this { return this; }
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

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Prisma {
  // ── Utility generics used by tenant-scoped wrappers ──────────────────────
  export type Subset<T, U> = T extends U ? T : never;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export type Args<TModel, TAction> = any;

  // ── Common input / utility types (permissive until prisma generate) ─────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export type InputJsonValue = any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export type NullableJsonValue = any;
  export type AccountWhereInput = Record<string, unknown>;
  export type JournalEntryWhereInput = Record<string, unknown>;
  export type LedgerEntryWhereInput = Record<string, unknown>;
  export type TradeLicenseWhereInput = Record<string, unknown>;
  export type TradeShipmentWhereInput = Record<string, unknown>;
  export type TradeShipmentUpdateInput = Record<string, unknown>;
  export type SortOrder = 'asc' | 'desc';
  export type BatchPayload = { count: number };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export type TransactionClient = any;
  export const sql: (strings: TemplateStringsArray, ...values: unknown[]) => unknown
    = () => ({});

  /**
   * Decimal stand-in matching the Prisma client's runtime Decimal surface:
   * constructor from string|number|Decimal, arithmetic (plus/minus/times/div),
   * comparisons (equals/gte/lte/isNegative) and formatting (toFixed/toString).
   */
  export class Decimal {
    private readonly v: number;
    constructor(value: string | number | Decimal) {
      this.v =
        value instanceof Decimal ? value.v : typeof value === 'number' ? value : parseFloat(value);
    }
    plus(other: Decimal | string | number): Decimal {
      return new Decimal(this.v + Decimal.toNumber(other));
    }
    minus(other: Decimal | string | number): Decimal {
      return new Decimal(this.v - Decimal.toNumber(other));
    }
    times(other: Decimal | string | number): Decimal {
      return new Decimal(this.v * Decimal.toNumber(other));
    }
    div(other: Decimal | string | number): Decimal {
      return new Decimal(this.v / Decimal.toNumber(other));
    }
    equals(other: Decimal | string | number): boolean {
      return this.v === Decimal.toNumber(other);
    }
    gte(other: Decimal | string | number): boolean {
      return this.v >= Decimal.toNumber(other);
    }
    lte(other: Decimal | string | number): boolean {
      return this.v <= Decimal.toNumber(other);
    }
    gt(other: Decimal | string | number): boolean {
      return this.v > Decimal.toNumber(other);
    }
    lt(other: Decimal | string | number): boolean {
      return this.v < Decimal.toNumber(other);
    }
    greaterThan(other: Decimal | string | number): boolean {
      return this.v > Decimal.toNumber(other);
    }
    lessThan(other: Decimal | string | number): boolean {
      return this.v < Decimal.toNumber(other);
    }
    greaterThanOrEqualTo(other: Decimal | string | number): boolean {
      return this.v >= Decimal.toNumber(other);
    }
    lessThanOrEqualTo(other: Decimal | string | number): boolean {
      return this.v <= Decimal.toNumber(other);
    }
    isNegative(): boolean { return this.v < 0; }
    isZero(): boolean { return this.v === 0; }
    abs(): Decimal { return new Decimal(Math.abs(this.v)); }
    neg(): Decimal { return new Decimal(-this.v); }
    toFixed(dp = 2): string { return this.v.toFixed(dp); }
    toNumber(): number { return this.v; }
    toString(): string { return String(this.v); }
    toJSON(): string { return String(this.v); }
    valueOf(): number { return this.v; }
    static raw(v: string | number): Decimal { return new Decimal(v); }
    static abs(v: string | number): Decimal { return new Decimal(Math.abs(Number(v))); }
    private static toNumber(other: Decimal | string | number): number {
      return other instanceof Decimal ? other.v : Number(other);
    }
  }
}
