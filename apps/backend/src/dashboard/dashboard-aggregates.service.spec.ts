import { describe, it, expect } from 'vitest';

import { DashboardAggregatesService } from './dashboard-aggregates.service';

/**
 * The dashboard previously derived a period's end date as
 * `new Date(period + '-31')`. For any 30-day month that is an Invalid Date, for a
 * 31-day month it silently rolls into the next month, and the surrounding
 * `.catch()` turned the resulting Prisma failure into `totalSales: 0` — a
 * plausible-looking but wrong dashboard tile. These tests pin the corrected
 * half-open range logic.
 */
describe('DashboardAggregatesService.vatSummary period range', () => {
  const build = () => {
    const captured: any[] = [];
    const prisma: any = {
      vatFiling: {
        aggregate: ({ where }: any) => {
          captured.push(where);
          return Promise.resolve({ _sum: { outputVat: 0, inputVat: 0 } });
        },
        findFirst: () => Promise.resolve(null),
      },
      invoice: {
        aggregate: ({ where }: any) => {
          captured.push(where);
          return Promise.resolve({ _sum: { totalAmount: 500 } });
        },
      },
    };
    const service = new DashboardAggregatesService(prisma, {} as any);
    return { service, captured };
  };

  it('sums invoices for a 31-day month without bleeding into the next month', async () => {
    const { service, captured } = build();
    const res = await service.vatSummary('c1', '2026-01');

    const invoiceWhere = captured.find((w) => w.date);
    expect(invoiceWhere.date.gte).toEqual(new Date(Date.UTC(2026, 0, 1)));
    expect(invoiceWhere.date.lt).toEqual(new Date(Date.UTC(2026, 1, 1)));
    expect(res.totalSales).toBe(500);
  });

  it('produces a valid range for February instead of an Invalid Date', async () => {
    const { service, captured } = build();
    await service.vatSummary('c1', '2026-02');

    const invoiceWhere = captured.find((w) => w.date);
    expect(Number.isNaN(invoiceWhere.date.gte.getTime())).toBe(false);
    expect(Number.isNaN(invoiceWhere.date.lt.getTime())).toBe(false);
    expect(invoiceWhere.date.lt.getTime()).toBe(new Date(Date.UTC(2026, 2, 1)).getTime());
  });

  it.each(['2026-04', '2026-06', '2026-09', '2026-11'])(
    'produces a valid range for the 30-day month %s',
    async (period) => {
      const { service, captured } = build();
      await service.vatSummary('c1', period);
      const invoiceWhere = captured.find((w) => w.date);
      expect(Number.isNaN(invoiceWhere.date.lt.getTime())).toBe(false);
    },
  );

  it('handles a December period by rolling into January of the next year', async () => {
    const { service, captured } = build();
    await service.vatSummary('c1', '2026-12');
    const invoiceWhere = captured.find((w) => w.date);
    expect(invoiceWhere.date.lt).toEqual(new Date(Date.UTC(2027, 0, 1)));
  });

  it('omits the date filter entirely when no period is supplied', async () => {
    const { service, captured } = build();
    await service.vatSummary('c1');
    expect(captured.some((w) => w.date)).toBe(false);
  });

  it('ignores a malformed period rather than producing an invalid date', async () => {
    const { service, captured } = build();
    await service.vatSummary('c1', 'not-a-period');
    expect(captured.some((w) => w.date)).toBe(false);
  });

  it('rejects an out-of-range month without producing an invalid date', async () => {
    const { service, captured } = build();
    await service.vatSummary('c1', '2026-13');
    expect(captured.some((w) => w.date)).toBe(false);
  });
});
