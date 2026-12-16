import { describe, it, expect, beforeEach, vi } from 'vitest';

import { HistoricalTransactionSeederService } from '../historical-transaction-seeder.service';

const mocks = vi.hoisted(() => ({
  accountFindMany: vi.fn(),
  journalEntryFindFirst: vi.fn(),
  journalEntryCreate: vi.fn(),
  journalLineCreateMany: vi.fn(),
}));

vi.mock('../../createTenantClient', () => ({
  createTenantClient: () => {
    const tx = {
      journalEntry: { create: mocks.journalEntryCreate },
      journalLine: { createMany: mocks.journalLineCreateMany },
    };
    return {
      account: { findMany: mocks.accountFindMany },
      journalEntry: { findFirst: mocks.journalEntryFindFirst, create: mocks.journalEntryCreate },
      journalLine: { createMany: mocks.journalLineCreateMany },
      $transaction: (callback: (tx: typeof tx) => Promise<unknown>) => callback(tx),
    };
  },
}));

describe('Historical Transaction Seeder Structural Parity Verification', () => {
  let seederService: HistoricalTransactionSeederService;

  beforeEach(() => {
    vi.clearAllMocks();
    seederService = new HistoricalTransactionSeederService();
    mocks.accountFindMany.mockResolvedValue([
      { id: '1', code: '10100' },
      { id: '2', code: '40100' },
      { id: '3', code: '50100' },
      { id: '4', code: '20100' },
    ]);
    mocks.journalEntryFindFirst.mockResolvedValue(null);
    mocks.journalEntryCreate.mockResolvedValue({ id: 'entry-canary-uuid' });
    mocks.journalLineCreateMany.mockResolvedValue({ count: 2 });
  });

  it('should verify that all seeded historical entries generate matching paired double-entry credit and debit lines', async () => {
    const outcome = await seederService.generateBalancedHistory('tenant-benchmark-id', 10);

    expect(outcome.linesGenerated).toBe(20);
    expect(mocks.journalEntryCreate).toHaveBeenCalledTimes(10);
    expect(mocks.journalLineCreateMany).toHaveBeenCalledTimes(10);

    // Every generated entry is a balanced debit/credit pair.
    for (const call of mocks.journalLineCreateMany.mock.calls) {
      const data = call[0].data as { debit: string; credit: string }[];
      const debits = data.reduce((sum, line) => sum + Number(line.debit), 0);
      const credits = data.reduce((sum, line) => sum + Number(line.credit), 0);
      expect(debits).toBeCloseTo(credits);
      expect(debits).toBeGreaterThan(0);
    }
  });
});
