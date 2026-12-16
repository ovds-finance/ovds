import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient } from '@ovds/database';
import { createHash } from 'crypto';

import { createTenantClient } from '../createTenantClient';

@Injectable()
export class HistoricalTransactionSeederService {
  private readonly logger = new Logger(HistoricalTransactionSeederService.name);

  /**
   * Populates a tenant's database with structurally valid historical ledger entries
   */
  async generateBalancedHistory(tenantId: string, batchesCount = 50): Promise<{ linesGenerated: number }> {
    this.logger.log(`🏋️ Seeding historical double-entry transaction matrix for Tenant: [${tenantId}]`);
    const prisma = createTenantClient(new PrismaClient(), { tenantId, subdomain: '' });

    const accounts = await prisma.account.findMany({ where: { tenantId } });
    if (accounts.length < 4) {
      throw new Error('Historical seeder requires a minimum of 4 account codes registered inside the target COA.');
    }

    const cashAcc = accounts.find(a => a.code === '10100');
    const revenueAcc = accounts.find(a => a.code === '40100');
    const expenseAcc = accounts.find(a => a.code === '50100');
    const liabilityAcc = accounts.find(a => a.code === '20100');
    if (!cashAcc || !revenueAcc || !expenseAcc || !liabilityAcc) {
      throw new Error('Historical seeder requires account codes 10100, 40100, 50100 and 20100 in the target COA.');
    }

    // Continue the tenant's hash chain instead of forking it.
    const lastEntry = await prisma.journalEntry.findFirst({
      where: { companyId: tenantId },
      orderBy: { sequenceNo: 'desc' },
      select: { sequenceNo: true, entryHash: true },
    });
    let sequenceNo = lastEntry ? BigInt(lastEntry.sequenceNo) : 0n;
    let previousHash = lastEntry?.entryHash ?? '0'.repeat(64);

    let totalLinesCreated = 0;

    for (let i = 0; i < batchesCount; i++) {
      const simulatedDate = new Date();
      simulatedDate.setHours(simulatedDate.getHours() - (i * 12) - Math.floor(Math.random() * 6));

      const isRevenueCycle = i % 2 === 0;
      const transactionAmount = (Math.random() * 2500 + 50).toFixed(2);
      const entryNumber = `SEED-HIST-${1000 + i}`;
      const idempotencyKey = `seed-hist-${tenantId}-${i}`;
      const description = isRevenueCycle ? 'Automated subscriber billing settlement cycle' : 'Cloud platform operation utility dispatch fee';
      sequenceNo += 1n;
      const linesContent = [
        isRevenueCycle ? `${cashAcc.id}|${transactionAmount}|0` : `${expenseAcc.id}|${transactionAmount}|0`,
        isRevenueCycle ? `${revenueAcc.id}|0|${transactionAmount}` : `${liabilityAcc.id}|0|${transactionAmount}`,
      ].sort().join(';');
      const entryHash = createHash('sha256').update([
        tenantId, tenantId, sequenceNo.toString(), previousHash, simulatedDate.toISOString(),
        description, 'historical-seeder', entryNumber, 'COMMERCIAL', idempotencyKey, '', linesContent,
      ].join('|')).digest('hex');

      await prisma.$transaction(async (tx) => {
        const entry = await tx.journalEntry.create({
          data: {
            tenantId,
            companyId: tenantId,
            entryNumber,
            postingDate: simulatedDate,
            sourceSector: 'COMMERCIAL',
            sourceModule: 'historical-seeder',
            sourceDocumentId: entryNumber,
            idempotencyKey,
            description,
            sequenceNo,
            previousHash,
            entryHash,
            createdBy: 'system-seeder',
          },
        });

        await tx.journalLine.createMany({
          data: [
            { tenantId, companyId: tenantId, journalEntryId: entry.id, lineNo: 1, accountId: isRevenueCycle ? cashAcc.id : expenseAcc.id, debit: transactionAmount, credit: '0.00', baseDebit: transactionAmount, baseCredit: '0.00' },
            { tenantId, companyId: tenantId, journalEntryId: entry.id, lineNo: 2, accountId: isRevenueCycle ? revenueAcc.id : liabilityAcc.id, debit: '0.00', credit: transactionAmount, baseDebit: '0.00', baseCredit: transactionAmount },
          ],
        });
        totalLinesCreated += 2;
      });
      previousHash = entryHash;
    }

    this.logger.log(`✅ Balanced historical seeder loop complete. Generated ${totalLinesCreated} lines.`);
    return { linesGenerated: totalLinesCreated };
  }
}
