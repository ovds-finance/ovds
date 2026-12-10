import { describe, it, expect } from 'vitest';

import { TaxSerializationInterceptor } from './tax-serialization.interceptor';

/**
 * `@prisma/client` is globally mocked for the backend unit suite, so a real
 * `Prisma.Decimal` is unavailable here. The serializer identifies Decimals by
 * `constructor.name === 'Decimal'`, which is exactly the contract Decimal.js
 * (the engine Prisma uses) satisfies — so a faithful stand-in is enough.
 */
class Decimal {
  private readonly value: string;
  constructor(value: string | number) {
    this.value = String(value);
  }
  toString(): string {
    // Decimal.js normalises trailing zeros away: Decimal('1500.2500') -> '1500.25'
    const n = Number(this.value);
    return Number.isFinite(n) ? String(n) : this.value;
  }
}

const dec = (v: string | number) => new Decimal(v);

/**
 * Regression coverage for the global response serializer.
 *
 * The original implementation walked every `typeof value === 'object'` through
 * `Object.keys(...)`. Because a `Date` exposes no own enumerable properties, that
 * collapsed every timestamp in every response to `{}` — e.g. `createdAt`,
 * `filedAt`, `dueDate` and `periodLockedAt` on VatFiling rows. These tests pin
 * the corrected behaviour so the class cannot silently regress again.
 */
describe('TaxSerializationInterceptor', () => {
  const interceptor = new TaxSerializationInterceptor();
  const run = (payload: unknown) =>
    interceptor.transformStructure(payload as any) as any;

  describe('Date preservation', () => {
    it('serialises a Date to an ISO-8601 string, not {}', () => {
      const date = new Date('2026-09-28T03:12:36.339Z');
      expect(run(date)).toBe('2026-09-28T03:12:36.339Z');
    });

    it('preserves timestamps nested on a model row', () => {
      const row = {
        id: 'abc',
        period: '2026-09',
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        filedAt: null,
        dueDate: new Date('2026-09-30T00:00:00.000Z'),
      };
      const out = run(row);
      expect(out.createdAt).toBe('2026-01-02T00:00:00.000Z');
      expect(out.dueDate).toBe('2026-09-30T00:00:00.000Z');
      expect(out.filedAt).toBeNull();
    });

    it('preserves Dates nested inside arrays', () => {
      const out = run([{ at: new Date('2026-03-04T05:06:07.008Z') }]);
      expect(out[0].at).toBe('2026-03-04T05:06:07.008Z');
    });

    it('maps an invalid Date to null rather than {}', () => {
      expect(run(new Date('not-a-date'))).toBeNull();
    });
  });

  describe('Decimal precision', () => {
    it('emits a Prisma Decimal as a string to preserve precision', () => {
      const out = run(dec('1234.5600'));
      expect(out).toBe('1234.56');
      expect(typeof out).toBe('string');
    });

    it('does not lose sub-cent precision carried by Decimal(18,4)', () => {
      const out = run(dec('0.0001'));
      expect(out).toBe('0.0001');
    });

    it('serialises Decimals nested on a row without widening them to numbers', () => {
      const out = run({
        outputVat: dec('1500.2500'),
        inputVat: dec('300.1000'),
        netPayable: dec('1200.1500'),
      });
      expect(out).toEqual({
        outputVat: '1500.25',
        inputVat: '300.1',
        netPayable: '1200.15',
      });
    });
  });

  describe('other value types', () => {
    it('emits a bigint as a string', () => {
      expect(run(BigInt('9007199254740993'))).toBe('9007199254740993');
    });

    it('passes through null and undefined', () => {
      expect(run(null)).toBeNull();
      expect(run(undefined)).toBeUndefined();
    });

    it('passes through primitives unchanged', () => {
      expect(run(0)).toBe(0);
      expect(run('')).toBe('');
      expect(run(false)).toBe(false);
    });

    it('recurses into nested objects and arrays', () => {
      const out = run({
        pagination: { total: 3, page: 1 },
        rows: [{ vat: dec('10.0000') }],
      });
      expect(out.pagination).toEqual({ total: 3, page: 1 });
      expect(out.rows[0].vat).toBe('10');
    });

    it('preserves a Buffer as raw bytes', () => {
      const buf = Buffer.from('ab');
      expect(run(buf)).toBe(buf);
    });
  });
});
