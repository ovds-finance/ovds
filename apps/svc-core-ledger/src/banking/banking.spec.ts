import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LedgerService } from '../ledger/ledger.service';

import { BankingService, BankingTxPort } from './banking.service';

const scope = { tenantId: 'tenant-1', organizationUnitId: 'org-1' };

function fakeTx() {
  return {
    bankAccount: {
      findFirst: vi
        .fn()
        .mockResolvedValueOnce({ id: 'bank-from', name: 'USD Operating', accountId: 'acc-usd', currencyCode: 'USD', openingBalance: '0' })
        .mockResolvedValueOnce({ id: 'bank-to', name: 'EUR Savings', accountId: 'acc-eur', currencyCode: 'EUR', openingBalance: '0' }),
    },
    transaction: { create: vi.fn(async () => ({ id: 'tx-row' })) },
    account: { findFirstOrThrow: vi.fn(async () => ({ id: 'acc-fx' })) },
    journalEntry: {
      create: vi.fn(async (args: { data: { lines: { create: Record<string, string>[] } } }) => ({
        id: 'je-1',
        lines: args.data.lines.create,
      })),
    },
    outboxEvent: { create: vi.fn(async () => ({})) },
  };
}

describe('BankingService.createTransfer', () => {
  let banking: BankingService;
  let tx: ReturnType<typeof fakeTx>;

  beforeEach(() => {
    banking = new BankingService(new LedgerService());
    tx = fakeTx();
  });

  it('settles same-currency transfers with exactly two balanced lines', async () => {
    await banking.createTransfer(tx as unknown as BankingTxPort, scope, {
      fromBankAccountId: 'bank-from',
      toBankAccountId: 'bank-to',
      amount: '250.00',
      transferredAt: new Date(),
    });

    const created = tx.journalEntry.create.mock.calls[0][0].data as { lines: { create: Record<string, string>[] } };
    expect(created.lines.create).toHaveLength(2);
    expect(created.lines.create[0]).toMatchObject({ accountId: 'acc-eur', debit: '250.0000', credit: '0.0000' });
    expect(created.lines.create[1]).toMatchObject({ accountId: 'acc-usd', debit: '0.0000', credit: '250.0000' });
    expect(tx.account.findFirstOrThrow).not.toHaveBeenCalled();
  });

  it('posts an FX gain credit when destination base value exceeds source', async () => {
    await banking.createTransfer(tx as unknown as BankingTxPort, scope, {
      fromBankAccountId: 'bank-from',
      toBankAccountId: 'bank-to',
      amount: '100.00',
      exchangeRate: '1',
      destinationAmount: '90.00',
      destinationExchangeRate: '1.20',
      transferredAt: new Date(),
    });

    const created = tx.journalEntry.create.mock.calls[0][0].data as { lines: { create: Record<string, string>[] } };
    expect(created.lines.create).toHaveLength(3);
    expect(created.lines.create[0]).toMatchObject({ accountId: 'acc-eur', debit: '108.0000' });
    expect(created.lines.create[1]).toMatchObject({ accountId: 'acc-usd', credit: '100.0000' });
    expect(created.lines.create[2]).toMatchObject({ accountId: 'acc-fx', debit: '0.0000', credit: '8.0000' });
  });

  it('posts an FX loss debit when destination base value is lower', async () => {
    await banking.createTransfer(tx as unknown as BankingTxPort, scope, {
      fromBankAccountId: 'bank-from',
      toBankAccountId: 'bank-to',
      amount: '100.00',
      exchangeRate: '1',
      destinationAmount: '80.00',
      destinationExchangeRate: '1',
      transferredAt: new Date(),
    });

    const created = tx.journalEntry.create.mock.calls[0][0].data as { lines: { create: Record<string, string>[] } };
    expect(created.lines.create[2]).toMatchObject({ accountId: 'acc-fx', debit: '20.0000', credit: '0.0000' });
  });

  it('derives book balance as opening + debits - credits from ledger lines', async () => {
    const balanceTx = {
      bankAccount: {
        findFirst: vi.fn(async () => ({
          id: 'bank-1',
          name: 'Operating',
          accountId: 'acc-bank',
          currencyCode: 'ETB',
          openingBalance: '500.000000',
        })),
      },
      journalLine: {
        aggregate: vi.fn(async () => ({ _sum: { debit: '250.000000', credit: '100.000000' } })),
      },
    };

    const balance = await banking.getBankAccountBalance(balanceTx as unknown as BankingTxPort, scope, 'bank-1');

    expect(balance.openingBalance).toBe('500.0000');
    expect(balance.currentBalance).toBe('650.0000');
    expect(balanceTx.journalLine.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ accountId: 'acc-bank', tenantId: 'tenant-1' }),
      }),
    );
  });
});
