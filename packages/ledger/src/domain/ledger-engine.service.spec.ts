import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import Decimal from 'decimal.js';
import { EntryType, LedgerEngineService, TransactionType, type JournalPayload } from './ledger-engine.service';

function makeEngine(existing?: { id: string; tenantId: string; referenceNumber: string }) {
  const createdEntries: any[] = [];
  const tx = {
    taxpayerTenant: { findUnique: vi.fn().mockResolvedValue({ id: 'tenant-1' }) },
    journalTransaction: {
      create: vi.fn().mockImplementation(({ data }: any) => ({ id: 'jt-1', ...data })),
      findUnique: vi.fn().mockResolvedValue(existing ?? null),
    },
    ledgerEntry: {
      create: vi.fn().mockImplementation(({ data }: any) => {
        createdEntries.push(data);
        return data;
      }),
    },
  };
  const prisma: any = { $transaction: vi.fn().mockImplementation((cb: any) => cb(tx)) };
  return { engine: new LedgerEngineService(prisma), createdEntries, tx };
}

const payload: JournalPayload = {
  tenantId: 'tenant-1',
  referenceNumber: 'INV-001',
  type: TransactionType.SALE,
  narration: 'Invoice INV-001',
  isOfflineIssued: false,
  entries: [
    { accountId: 'acc-ar', type: EntryType.DEBIT, amount: '115.0000', vatAmount: '15.0000' },
    { accountId: 'acc-sales', type: EntryType.CREDIT, amount: '100.0000', vatAmount: 0 },
    { accountId: 'acc-tax', type: EntryType.CREDIT, amount: '15.0000', vatAmount: 0 },
  ],
};

describe('LedgerEngineService invariants', () => {
  it('posts a balanced multi-line entry with exact decimal amounts', async () => {
    const { engine, createdEntries } = makeEngine();
    await engine.postJournalTransaction(payload);
    expect(createdEntries).toHaveLength(3);
    expect(createdEntries[0].amount).toBeInstanceOf(Decimal);
    expect(createdEntries[0].amount.toFixed(4)).toBe('115.0000');
  });

  it('rejects an unbalanced entry (no tolerance)', async () => {
    const { engine } = makeEngine();
    await expect(
      engine.postJournalTransaction({
        ...payload,
        entries: [
          { accountId: 'a', type: EntryType.DEBIT, amount: '100.0000', vatAmount: 0 },
          { accountId: 'b', type: EntryType.CREDIT, amount: '99.9999', vatAmount: 0 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects fewer than two lines', async () => {
    const { engine } = makeEngine();
    await expect(
      engine.postJournalTransaction({ ...payload, entries: [payload.entries[0]] }),
    ).rejects.toThrow(/at least two lines/);
  });

  it('rejects negative, zero, and non-numeric amounts', async () => {
    const { engine } = makeEngine();
    const bad = (amount: string | number) => ({
      ...payload,
      entries: [
        { accountId: 'a', type: EntryType.DEBIT, amount, vatAmount: 0 },
        { accountId: 'b', type: EntryType.CREDIT, amount: '1', vatAmount: 0 },
      ],
    });
    await expect(engine.postJournalTransaction(bad('-5'))).rejects.toThrow(BadRequestException);
    await expect(engine.postJournalTransaction(bad('0'))).rejects.toThrow(BadRequestException);
    await expect(engine.postJournalTransaction(bad('not-money'))).rejects.toThrow(/Invalid journal line amount/);
  });

  it('rejects an invalid line type and a negative vatAmount', async () => {
    const { engine } = makeEngine();
    await expect(
      engine.postJournalTransaction({
        ...payload,
        entries: [
          { accountId: 'a', type: 'X' as EntryType, amount: '1', vatAmount: 0 },
          { accountId: 'b', type: EntryType.CREDIT, amount: '1', vatAmount: 0 },
        ],
      }),
    ).rejects.toThrow(/Invalid journal line type/);
    await expect(
      engine.postJournalTransaction({
        ...payload,
        entries: [
          { accountId: 'a', type: EntryType.DEBIT, amount: '1', vatAmount: '-1' },
          { accountId: 'b', type: EntryType.CREDIT, amount: '1', vatAmount: 0 },
        ],
      }),
    ).rejects.toThrow(/vatAmount/);
  });

  it('returns the already-posted transaction on idempotent replay (same tenant, same referenceNumber)', async () => {
    const existing = { id: 'jt-1', tenantId: 'tenant-1', referenceNumber: 'INV-001' };
    const { engine, createdEntries, tx } = makeEngine(existing);
    const result: any = await engine.postJournalTransaction(payload);
    expect(result.id).toBe('jt-1');
    expect(createdEntries).toHaveLength(0);
    expect(tx.journalTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects a referenceNumber already posted by another tenant', async () => {
    const { engine } = makeEngine({ id: 'jt-9', tenantId: 'tenant-2', referenceNumber: 'INV-001' });
    await expect(engine.postJournalTransaction(payload)).rejects.toThrow(ConflictException);
  });
});
