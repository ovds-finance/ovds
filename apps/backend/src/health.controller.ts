import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '@ovds/prisma';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async checkHealth() {
    const start = Date.now();
    try {
      // 1. Verify PostgreSQL connection
      await this.prisma.$queryRaw`SELECT 1`;

      // 2. Check MoR EIMS sync backlog & manual review failures
      const [pendingSync, failedManual, latestEntry] = await Promise.all([
        this.prisma.invoice.count({
          where: { morStatus: { in: ['PENDING_SYNC', 'RETRY_SCHEDULED'] } },
        }),
        this.prisma.invoice.count({
          where: { morStatus: 'FAILED_MANUAL_REVIEW' },
        }),
        this.prisma.journalEntry.findFirst({
          orderBy: { createdAt: 'desc' },
          select: { id: true, currentHash: true, createdAt: true },
        }),
      ]);

      return {
        status: 'OK',
        timestamp: new Date().toISOString(),
        dbLatencyMs: Date.now() - start,
        morEimsQueue: {
          pendingSync,
          failedManualReview: failedManual,
        },
        ledgerTip: latestEntry
          ? {
              entryId: latestEntry.id,
              hashPrefix: latestEntry.currentHash?.slice(0, 12) ?? 'GENESIS',
              lastPostedAt: latestEntry.createdAt,
            }
          : null,
      };
    } catch (error: any) {
      throw new ServiceUnavailableException({
        status: 'DEGRADED',
        error: error.message,
      });
    }
  }
}
