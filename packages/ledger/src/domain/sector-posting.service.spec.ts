import { describe, it, expect, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { EntryType, LedgerEngineService, TransactionType } from './ledger-engine.service';
import { SectorPostingService, sectorLinesToEntries, type SectorDescriptorLike } from './sector-posting.service';

function makeServices() {
  const createdEntries: any[] = [];
  const tx = {
    taxpayerTenant: { findUnique: vi.fn().mockResolvedValue({ id: 'tenant-1' }) },
    journalTransaction: {
      create: vi.fn().mockImplementation(({ data }: any) => ({ id: 'jt-1', ...data })),
      findUnique: vi.fn().mockResolvedValue(null),
    },
    ledgerEntry: {
      create: vi.fn().mockImplementation(({ data }: any) => {
        createdEntries.push(data);
        return data;
      }),
    },
  };
  const prisma: any = {
    $transaction: vi.fn().mockImplementation((cb: any) => cb(tx)),
    chartOfAccount: {
      findMany: vi.fn().mockResolvedValue([
        { id: 'acc-1100', code: '1100' },
        { id: 'acc-4000', code: '4000' },
        { id: 'acc-2100', code: '2100' },
      ]),
    },
  };

  const ledger = new LedgerEngineService(prisma);
  return { posting: new SectorPostingService(prisma, ledger), createdEntries };
}

const payload = {
  tenantId: 'tenant-1',
  referenceNumber: 'INV-001',
  type: TransactionType.SALE,
  narration: 'Invoice INV-001',
  isOfflineIssued: false,
  entries: [
    { accountId: 'acc-1100', type: EntryType.DEBIT, amount: 100, vatAmount: 0 },
    { accountId: 'acc-4000', type: EntryType.CREDIT, amount: 100, vatAmount: 0 },
  ],
};

const descriptor: SectorDescriptorLike = {
  sector: 'commercial',
  chartOfAccountsSeed: [{ code: '2100', systemCode: 'SALES_TAX' }],
  postingRules: [
    {
      on: 'SALE',
      lines: () => [
        { systemCode: 'SALES_TAX', debit: '0', credit: '15.0000' },
        { accountId: 'acc-1100', debit: '15.0000', credit: '0' },
      ],
    },
  ],
  validators: [],
};

describe('SectorPostingService', () => {
  it('resolves systemCode rules and posts base + sector entries through the real ledger engine', async () => {
    const { posting, createdEntries } = makeServices();

    await posting.postJournalWithSector(payload, descriptor, 'SALE');

    expect(createdEntries).toHaveLength(4);
    expect(createdEntries).toContainEqual(
      expect.objectContaining({ accountId: 'acc-2100', type: EntryType.CREDIT }),
    );
  });

  it('blocks posting when a sector validator fails', async () => {
    const { posting, createdEntries } = makeServices();
    const failing: SectorDescriptorLike = {
      ...descriptor,
      validators: [{ packId: 'mor-vat-etax', name: 'irn-required', validate: () => ['IRN missing'] }],
    };

    await expect(posting.postJournalWithSector(payload, failing, 'SALE')).rejects.toThrow(BadRequestException);
    expect(createdEntries).toHaveLength(0);
  });

  it('rejects unbalanced sector lines via the ledger balance assert', async () => {
    const { posting } = makeServices();
    const unbalanced: SectorDescriptorLike = {
      ...descriptor,
      postingRules: [{ on: 'SALE', lines: () => [{ accountId: 'acc-2100', debit: '0', credit: '15' }] }],
    };

    await expect(posting.postJournalWithSector(payload, unbalanced, 'SALE')).rejects.toThrow(/Imbalanced/);
  });

  it('preserves exact decimal string amounts (no float conversion via toNumber)', () => {
    const entries = sectorLinesToEntries([{ accountId: 'a', debit: '0.1000', credit: '0' }], () => 'a');
    expect(entries[0].amount).toBe('0.1000');
    expect(typeof entries[0].amount).toBe('string');
  });

  it('rejects a dual-sided sector line and an unknown systemCode', async () => {
    expect(() =>
      sectorLinesToEntries([{ accountId: 'a', debit: '5', credit: '5' }], () => 'a'),
    ).toThrow(BadRequestException);

    const { posting } = makeServices();
    const unknown: SectorDescriptorLike = {
      ...descriptor,
      postingRules: [{ on: 'SALE', lines: () => [{ systemCode: 'NOPE', debit: '1', credit: '0' }] }],
    };
    await expect(posting.postJournalWithSector(payload, unknown, 'SALE')).rejects.toThrow(/not seeded/);
  });
});
