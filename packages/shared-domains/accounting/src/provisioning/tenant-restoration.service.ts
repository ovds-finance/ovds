import { Injectable } from '@nestjs/common';
import { PrismaClient, CompanyType, Prisma } from '@ovds/database';
import { createTenantClient } from '@ovds/shared-domains-infra';
import * as fs from 'fs/promises';

// Archive rows as written by TenantOffboardingService: Prisma scalars with
// dates/BigInt/Decimal serialized to JSON strings (see its bigint replacer).
type AccountRow = Prisma.AccountGetPayload<Record<string, never>>;
type JournalEntryRow = Prisma.JournalEntryGetPayload<Record<string, never>>;
type JournalLineRow = Prisma.JournalLineGetPayload<Record<string, never>>;

type ArchivedJournalEntry = Omit<JournalEntryRow, 'sequenceNo'> & { sequenceNo: bigint | string; lines: JournalLineRow[] };

interface RestoredDataPayload {
  metadata: { id: string; subdomain: string; name: string };
  chartOfAccounts: AccountRow[];
  generalLedger: ArchivedJournalEntry[];
}

@Injectable()
export class TenantRestorationService {
  private basePrisma = new PrismaClient();

  async restoreTenantFromArchive(archiveFilePath: string): Promise<string> {
    const rawArchiveContent = await fs.readFile(archiveFilePath, 'utf-8');
    const payload = JSON.parse(rawArchiveContent) as unknown as RestoredDataPayload;
    const { id: tenantId, subdomain, name } = payload.metadata;

    await this.basePrisma.$transaction(async (tx) => {
      await tx.company.upsert({ where: { id: tenantId }, update: { subdomain, name }, create: { id: tenantId, subdomain, name, type: CompanyType.SMALL_BUSINESS, primarySector: 'COMMERCIAL' } });
    });

    const tenantPrisma = createTenantClient(new PrismaClient(), { tenantId, subdomain });
    try {
      await tenantPrisma.$transaction(async (tx) => {
        await tx.journalLine.deleteMany();
        await tx.journalEntry.deleteMany();
        await tx.account.deleteMany();
        await tx.account.createMany({ data: payload.chartOfAccounts.map((coa) => ({ ...coa, tenantId, companyId: tenantId })) });
        for (const entry of payload.generalLedger) {
          const { lines: entryLines, ...scalars } = entry;
          // Pre-rename archives carried lines under `journalLine`; strip it if present.
          const { journalLine: _legacy, ...clean } = scalars as typeof scalars & { journalLine?: JournalLineRow[] };
          const lines = entryLines ?? _legacy ?? [];
          await tx.journalEntry.create({
            data: {
              ...clean,
              id: entry.id,
              tenantId,
              companyId: tenantId,
              postingDate: new Date(entry.postingDate),
              sequenceNo: BigInt(clean.sequenceNo.toString()),
            },
          });
          await tx.journalLine.createMany({ data: lines.map((line) => ({ ...line, journalEntryId: entry.id, tenantId, companyId: tenantId })) });
        }
      });
      return tenantId;
    } catch (restorationFault) { throw new Error(`Critical state rehydration routine rejected: ${(restorationFault as Error).message}`); }
  }
}
