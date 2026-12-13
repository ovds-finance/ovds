import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LedgerService } from '../ledger/ledger.service';
import { ReversalService } from '../ledger/reversal.service';

import { DocumentPostingService } from './document-posting.service';
import { DocumentTxPort } from './document.types';

const scope = { tenantId: 'tenant-1', organizationUnitId: 'org-1' };

function fakeTx() {
  return {
    journalEntry: {
      create: vi.fn(async (args: { data: { lines: { create: Record<string, string>[] } } }) => ({
        id: 'je-1',
        lines: args.data.lines.create,
      })),
      findFirst: vi.fn(),
      update: vi.fn(async (args: { where: { id: string }; data: Record<string, unknown> }) => ({
        id: args.where.id,
        ...args.data,
      })),
    },
    document: {
      findFirst: vi.fn(),
      update: vi.fn(async (args: { where: { id: string }; data: Record<string, unknown> }) => ({
        id: args.where.id,
        ...args.data,
      })),
    },
    account: { findFirstOrThrow: vi.fn() },
    bankAccount: { findFirstOrThrow: vi.fn() },
    transaction: { create: vi.fn(async () => ({ id: 'tx-1' })) },
    outboxEvent: { create: vi.fn(async () => ({})) },
  };
}

describe('DocumentPostingService', () => {
  let posting: DocumentPostingService;
  let tx: ReturnType<typeof fakeTx>;

  beforeEach(() => {
    posting = new DocumentPostingService(new LedgerService());
    tx = fakeTx();
  });

  it('posts AR debit and revenue/tax credits in base currency on SENT', async () => {
    tx.document.findFirst.mockResolvedValue({
      id: 'doc-1',
      type: 'INVOICE',
      status: 'DRAFT',
      documentNumber: 'INV-001',
      contactId: 'cust-1',
      issueDate: new Date('2026-01-15'),
      currencyCode: 'EUR',
      currencyRate: '1.100000',
      totalAmount: '115.0000',
      taxTotal: '15.0000',
      amountPaid: '0',
      items: [{ name: 'Consulting', accountId: 'acc-sales', lineTotal: '115.0000', taxAmount: '15.0000' }],
    });
    tx.account.findFirstOrThrow
      .mockResolvedValueOnce({ id: 'acc-ar' })
      .mockResolvedValueOnce({ id: 'acc-tax' });

    await posting.markInvoiceSent(tx as unknown as DocumentTxPort, scope, 'doc-1');

    const created = tx.journalEntry.create.mock.calls[0][0].data as {
      lines: { create: Record<string, string>[] };
    };
    expect(created.lines.create).toEqual([
      expect.objectContaining({ accountId: 'acc-ar', debit: '126.5000', credit: '0.0000' }),
      expect.objectContaining({ accountId: 'acc-sales', debit: '0.0000', credit: '110.0000' }),
      expect.objectContaining({ accountId: 'acc-tax', debit: '0.0000', credit: '16.5000' }),
    ]);
    expect(tx.document.update).toHaveBeenCalledWith({ where: { id: 'doc-1' }, data: { status: 'SENT' } });
  });

  it('blocks overpayments exceeding the remaining balance', async () => {
    tx.document.findFirst.mockResolvedValue({
      id: 'doc-1',
      type: 'INVOICE',
      status: 'PARTIAL',
      documentNumber: 'INV-001',
      contactId: 'cust-1',
      issueDate: new Date(),
      currencyCode: 'ETB',
      currencyRate: '1',
      totalAmount: '100.0000',
      taxTotal: '0',
      amountPaid: '60.0000',
      items: [],
    });
    tx.bankAccount.findFirstOrThrow.mockResolvedValue({ id: 'bank-1', accountId: 'acc-bank' });
    tx.account.findFirstOrThrow.mockResolvedValue({ id: 'acc-ar' });

    await expect(
      posting.recordInvoicePayment(tx as unknown as DocumentTxPort, scope, 'doc-1', {
        bankAccountId: 'bank-1',
        amount: '45.00',
        paidAt: new Date(),
      }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('ReversalService', () => {
  let reversal: ReversalService;
  let tx: ReturnType<typeof fakeTx>;

  beforeEach(() => {
    reversal = new ReversalService(new LedgerService());
    tx = fakeTx();
  });

  it('prevents cancelling an invoice that has recorded payments', async () => {
    tx.document.findFirst.mockResolvedValue({
      id: 'doc-1',
      status: 'PARTIAL',
      amountPaid: '50.0000',
      journalEntries: [],
    });
    await expect(reversal.cancelInvoice(tx as never, scope, 'doc-1', 'Customer cancelled')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('swaps debits and credits when reversing a posted entry', async () => {
    tx.journalEntry.findFirst
      .mockResolvedValueOnce({
        id: 'je-orig',
        description: 'Invoice INV-001 issued',
        reference: 'INV-001',
        documentId: 'doc-1',
        transactionId: null,
        isReversal: false,
        lines: [
          { accountId: 'acc-ar', debit: '100.0000', credit: '0.0000', description: 'AR' },
          { accountId: 'acc-sales', debit: '0.0000', credit: '100.0000', description: 'Sales' },
        ],
      })
      .mockResolvedValueOnce(null);

    await reversal.reverseJournalEntry(tx as never, scope, 'je-orig', new Date(), 'Duplicate invoice');

    const reversalCall = tx.journalEntry.create.mock.calls[0][0].data as {
      lines: { create: Record<string, string>[] };
    };
    expect(reversalCall.lines.create[0]).toEqual(
      expect.objectContaining({ accountId: 'acc-ar', debit: '0.0000', credit: '100.0000' }),
    );
    expect(reversalCall.lines.create[1]).toEqual(
      expect.objectContaining({ accountId: 'acc-sales', debit: '100.0000', credit: '0.0000' }),
    );
  });
});
