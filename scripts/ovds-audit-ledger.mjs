#!/usr/bin/env node
import { PrismaClient } from '@prisma/client';
import crypto from 'node:crypto';

const prisma = new PrismaClient();

async function verifyAllChains() {
  const companies = await prisma.company.findMany({ select: { id: true, tin: true, name: true } });
  let hasTampering = false;

  for (const company of companies) {
    const entries = await prisma.journalEntry.findMany({
      where: { companyId: company.id, status: 'POSTED' },
      orderBy: [{ sequenceNumber: 'asc' }, { createdAt: 'asc' }],
      include: { lines: { orderBy: { id: 'asc' } } },
    });

    let expectedPrevHash = 'GENESIS';

    for (const entry of entries) {
      if (entry.previousHash !== expectedPrevHash) {
        console.error(
          `❌ HASH LINK BROKEN | TIN ${company.tin} | Entry ${entry.referenceNo}: expected prev=${expectedPrevHash}, got=${entry.previousHash}`,
        );
        hasTampering = true;
      }

      const canonical = JSON.stringify({
        companyId: entry.companyId,
        referenceNo: entry.referenceNo,
        previousHash: entry.previousHash,
        totalDebit: entry.totalDebit.toString(),
        totalCredit: entry.totalCredit.toString(),
      });
      const recomputedHash = crypto.createHash('sha256').update(canonical).digest('hex');

      if (entry.currentHash !== recomputedHash) {
        console.error(
          `❌ PAYLOAD TAMPERED | TIN ${company.tin} | Entry ${entry.referenceNo}: hash mismatch`,
        );
        hasTampering = true;
      }

      expectedPrevHash = entry.currentHash;
    }

    console.log(
      `✅ TIN ${company.tin} (${company.name}): ${entries.length} posted entries verified | Tip: ${expectedPrevHash.slice(0, 16)}...`,
    );
  }

  await prisma.$disconnect();
  if (hasTampering) process.exit(1);
}

verifyAllChains().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
