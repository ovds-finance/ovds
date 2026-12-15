import { describe, expect, it, vi } from 'vitest';

import { ReportingPort, ReportingService } from './reporting.service';

const scope = { tenantId: 'tenant-1', organizationUnitId: 'org-1' };
const asOf = new Date('2026-01-31T00:00:00.000Z');

interface FakeAccount {
  id: string;
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
}

const accounts: FakeAccount[] = [
  { id: 'a-cash', code: '1000', name: 'Cash', type: 'ASSET' },
  { id: 'a-ar', code: '1100', name: 'Accounts Receivable', type: 'ASSET' },
  { id: 'a-ap', code: '2000', name: 'Accounts Payable', type: 'LIABILITY' },
  { id: 'a-eq', code: '3000', name: 'Retained Earnings', type: 'EQUITY' },
  { id: 'a-sales', code: '4000', name: 'Sales Revenue', type: 'INCOME' },
  { id: 'a-exp', code: '5000', name: 'General Expenses', type: 'EXPENSE' },
];

// Balanced ledger: Dr Cash 40 + Dr AR 75 + Dr Expenses 15 = 130
//                   Cr AP 30 + Cr Equity 0 + Cr Sales 100 = 130
const sums: Record<string, { debit: string; credit: string }> = {
  'a-cash': { debit: '40.0000', credit: '0.0000' },
  'a-ar': { debit: '75.0000', credit: '0.0000' },
  'a-ap': { debit: '0.0000', credit: '30.0000' },
  'a-eq': { debit: '0.0000', credit: '0.0000' },
  'a-sales': { debit: '0.0000', credit: '100.0000' },
  'a-exp': { debit: '15.0000', credit: '0.0000' },
};

function fakePort(): ReportingPort {
  return {
    account: {
      findMany: vi.fn(async (args: { where: Record<string, unknown> }) => {
        const wanted = (args.where.type as { in: string[] } | undefined)?.in;
        return wanted ? accounts.filter((a) => wanted.includes(a.type)) : accounts;
      }),
    },
    journalLine: {
      groupBy: vi.fn(async () => Object.entries(sums).map(([accountId, s]) => ({ accountId, _sum: s }))),
    },
  } as unknown as ReportingPort;
}

describe('ReportingService', () => {
  const reporting = new ReportingService();

  it('trial balance is balanced and drops zero-activity accounts', async () => {
    const tb = await reporting.getTrialBalance(fakePort(), scope, asOf);

    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebits).toBe('130.0000');
    expect(tb.totalCredits).toBe('130.0000');
    expect(tb.accounts.map((a) => a.code)).not.toContain('3000');
  });

  it('flags an unbalanced ledger', async () => {
    const port = fakePort();
    (port.journalLine.groupBy as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      { accountId: 'a-cash', _sum: { debit: '999', credit: '0' } },
    ]);
    const tb = await reporting.getTrialBalance(port, scope, asOf);
    expect(tb.isBalanced).toBe(false);
  });

  it('P&L computes income, expenses, and net profit from credit/debit-normal balances', async () => {
    const pnl = await reporting.getProfitAndLoss(fakePort(), scope, new Date('2026-01-01'), asOf);

    expect(pnl.totalIncome).toBe('100.0000');
    expect(pnl.totalExpenses).toBe('15.0000');
    expect(pnl.netProfit).toBe('85.0000');
  });

  it('balance sheet balances with current earnings folded into equity', async () => {
    const bs = await reporting.getBalanceSheet(fakePort(), scope, asOf);

    // Assets 115 = AP 30 + Equity (0 + earnings 85)
    expect(bs.totalAssets).toBe('115.0000');
    expect(bs.totalLiabilities).toBe('30.0000');
    expect(bs.totalEquity).toBe('85.0000');
    expect(bs.currentYearEarnings).toBe('85.0000');
    expect(bs.isBalanced).toBe(true);
  });
});
