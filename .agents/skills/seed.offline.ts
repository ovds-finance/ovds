import { PrismaClient } from '@prisma/client';
import {
  offlineQueueFixtures,
  OfflineQueueRecordFixture,
} from '../.agent/skills/offline-project-work/fixtures/retry-queue.fixtures';

const prisma = new PrismaClient();

/**
 * Guards against accidentally running offline seed data against a non-local database.
 */
function assertLocalDatabase(): void {
  const dbUrl = process.env.DATABASE_URL ?? '';
  const isLocal =
    dbUrl.includes('localhost') ||
    dbUrl.includes('127.0.0.1') ||
    dbUrl.includes('host.docker.internal');

  if (!isLocal) {
    throw new Error(
      `[ABORT] Refusing to run offline seed against non-local DATABASE_URL: "${dbUrl}". ` +
        `Ensure DATABASE_URL points to localhost or 127.0.0.1.`
    );
  }
}

async function seedOfflineQueue(): Promise<void> {
  assertLocalDatabase();

  console.log('=======================================================');
  console.log('   SEEDING LOCAL POSTGRESQL WITH OFFLINE QUEUE FIXTURES');
  console.log('=======================================================');

  const records: OfflineQueueRecordFixture[] = Object.values(offlineQueueFixtures);

  for (const item of records) {
    // Adjust the Prisma model delegate name (`fiscalSyncQueue` / `invoiceQueue` / `invoice`)
    // and field names below to match your project's schema.prisma definition.
    const upserted = await (prisma as any).fiscalSyncQueue.upsert({
      where: { invoiceNumber: item.invoiceNumber },
      update: {
        tin: item.tin,
        totalAmount: item.totalAmount,
        status: item.status,
        retryCount: item.retryCount,
        maxRetries: item.maxRetries,
        nextRetryAt: item.nextRetryAt,
        lastError: item.lastError,
        irn: item.irn,
        qrPayload: item.qrPayload,
        updatedAt: item.updatedAt,
      },
      create: {
        id: item.id,
        invoiceNumber: item.invoiceNumber,
        tin: item.tin,
        totalAmount: item.totalAmount,
        status: item.status,
        retryCount: item.retryCount,
        maxRetries: item.maxRetries,
        nextRetryAt: item.nextRetryAt,
        lastError: item.lastError,
        irn: item.irn,
        qrPayload: item.qrPayload,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      },
    });

    console.log(
      `[UPSERTED] ${upserted.invoiceNumber} | Status: ${upserted.status} | Retries: ${upserted.retryCount}/${upserted.maxRetries}`
    );
  }

  console.log('-------------------------------------------------------');
  console.log(`Completed seeding ${records.length} deterministic offline records.`);
  console.log('-------------------------------------------------------');
}

seedOfflineQueue()
  .catch((error) => {
    console.error('[SEED ERROR]', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
