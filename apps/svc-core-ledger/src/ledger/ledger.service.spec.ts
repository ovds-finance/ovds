import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LedgerService, LedgerTxPort } from './ledger.service';

const scope = { tenantId: 'tenant-1', organizationUnitId: 'org-1' };

function fakeTx() {
  return {
    journalEntry: {
      create: vi.fn(async (args: { data: { lines: { create: unknown[] } } }) => ({
        id: 'je-1',
        lines: args.data.lines.create,
      })),
    },
    fiscalPeriod: {
      findFirst: vi.fn(
        async (): Promise<{ id: string; isClosed: boolean } | null> => null,
      ),
    },
    outboxEvent: { create: vi.fn(async () => ({})) },
  };
}

describe('LedgerService', () => {
  let ledger: LedgerService;
  let tx: ReturnType<typeof fakeTx>;

  beforeEach(() => {
    ledger = new LedgerService();
    tx = fakeTx();
  });

  it('posts a balanced multi-line entry and writes the outbox event in the same tx', async () => {
    const entry = await ledger.postEntry(tx as unknown as LedgerTxPort, scope, {
      date: new Date(),
      description: 'Balanced invoice post',
      eventType: 'ledger.journal.posted.v1',
      lines: [
        { accountId: 'acc-ar', debit: '115.00', credit: '0' },
        { accountId: 'acc-sales', debit: '0', credit: '100.00' },
        { accountId: 'acc-tax', debit: '0', credit: '15.00' },
      ],
    });

    expect(entry.id).toBe('je-1');
    expect(tx.journalEntry.create).toHaveBeenCalledTimes(1);
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
    const outboxArg = (tx.outboxEvent.create.mock.calls as unknown as [[{ data: Record<string, unknown> }]])[0][0];
    expect(outboxArg.data.totalDebit).toBeUndefined();
    expect(outboxArg.data.payload).toMatchObject({ totalDebit: '115.0000', totalCredit: '115.0000' });
  });

  it('rejects an unbalanced journal entry', async () => {
    await expect(
      ledger.postEntry(tx as unknown as LedgerTxPort, scope, {
        date: new Date(),
        description: 'Unbalanced',
        lines: [
          { accountId: 'acc-1', debit: '100.00', credit: '0' },
          { accountId: 'acc-2', debit: '0', credit: '99.99' },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(tx.journalEntry.create).not.toHaveBeenCalled();
  });

  it('rejects a single line containing both debit and credit', async () => {
    await expect(
      ledger.postEntry(tx as unknown as LedgerTxPort, scope, {
        date: new Date(),
        description: 'Dual-sided',
        lines: [
          { accountId: 'acc-1', debit: '50.00', credit: '50.00' },
          { accountId: 'acc-2', debit: '0', credit: '0' },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects posting into a closed fiscal period', async () => {
    tx.fiscalPeriod.findFirst.mockResolvedValue({ id: 'fp-1', isClosed: true });
    await expect(
      ledger.postEntry(tx as unknown as LedgerTxPort, scope, {
        date: new Date(),
        description: 'Closed period',
        fiscalPeriodId: 'fp-1',
        lines: [
          { accountId: 'acc-1', debit: '10', credit: '0' },
          { accountId: 'acc-2', debit: '0', credit: '10' },
        ],
      }),
    ).rejects.toThrow('closed fiscal period');
  });
});
