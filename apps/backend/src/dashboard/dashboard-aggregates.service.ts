import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';
import { TaxService } from '../tax/tax.service';

/**
 * Builds an inclusive period start / exclusive period end for a `YYYY-MM` key.
 *
 * The previous implementation used `new Date(period + '-31')`, which produces an
 * Invalid Date for every 30-day month (Feb, Apr, Jun, Sep, Nov) and rolls over
 * into the following month for 31-day months. Prisma then serialised an invalid
 * range, the surrounding `.catch()` swallowed the failure, and the dashboard
 * reported `totalSales: 0` for those months. A half-open [start, end) range is
 * used instead: it is correct for every month length and stays index-friendly.
 */
function periodRange(period?: string): { gte: Date; lt: Date } | undefined {
  if (!period) return undefined;
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return undefined;

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return undefined;

  return {
    gte: new Date(Date.UTC(year, month - 1, 1)),
    lt: new Date(Date.UTC(year, month, 1)),
  };
}

@Injectable()
export class DashboardAggregatesService {
  private readonly logger = new Logger('DashboardAggregatesService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly taxService: TaxService,
  ) {}

  async vatSummary(companyId: string, period?: string) {
    const dateRange = periodRange(period);

    const [outputVat, inputVat, totalSales, filingStatus] = await Promise.all([
      this.prisma.vatFiling.aggregate({ where: { companyId, ...(period ? { period } : {}) }, _sum: { outputVat: true } }).catch(() => ({ _sum: { outputVat: null } })),
      this.prisma.vatFiling.aggregate({ where: { companyId, ...(period ? { period } : {}) }, _sum: { inputVat: true } }).catch(() => ({ _sum: { inputVat: null } })),
      this.prisma.invoice.aggregate({ where: { companyId, ...(dateRange ? { date: dateRange } : {}) }, _sum: { totalAmount: true } }).catch(() => ({ _sum: { totalAmount: null } })),
      this.prisma.vatFiling.findFirst({ where: { companyId, ...(period ? { period } : {}) }, orderBy: { period: 'desc' } }).catch(() => null),
    ]);

    return {
      period,
      companyId,
      outputVat: Number(outputVat._sum?.outputVat ?? 0),
      inputVat: Number(inputVat._sum?.inputVat ?? 0),
      totalSales: Number(totalSales._sum?.totalAmount ?? 0),
      filingStatus: filingStatus?.status ?? 'NO_FILING',
      currency: 'ETB',
      aggregationLevel: 'company',
      sourceFreshness: new Date().toISOString(),
    };
  }

  async filingStatus(companyId: string) {
    const filings = await this.prisma.vatFiling.findMany({
      where: { companyId },
      orderBy: { period: 'desc' },
      take: 12,
    });
    return {
      companyId,
      filings: filings.map(f => ({
        period: f.period,
        status: f.status,
        netPayable: Number(f.netPayable ?? 0),
        filedAt: f.filedAt,
        eTaxReference: f.eTaxReference,
      })),
    };
  }

  async eimsAcknowledgementSummary(companyId: string) {
    const [total, verified, failed] = await Promise.all([
      this.prisma.morAcknowledgementReceipt.count({ where: { companyId } }).catch(() => 0),
      this.prisma.morAcknowledgementReceipt.count({ where: { companyId, verificationStatus: 'VERIFIED' } }).catch(() => 0),
      this.prisma.morAcknowledgementReceipt.count({ where: { companyId, verificationStatus: 'FAILED' } }).catch(() => 0),
    ]);
    return {
      companyId,
      total,
      verified,
      failed,
      pending: total - verified - failed,
    };
  }

  async auditReadiness(companyId: string) {
    const [engagements, unresolvedFindings, checklistItems, checkedItems] = await Promise.all([
      this.prisma.auditEngagement.count({ where: { companyId } }).catch(() => 0),
      this.prisma.auditFinding.count({ where: { auditEngagement: { companyId }, status: { not: 'RESOLVED' } } }).catch(() => 0),
      this.prisma.accreditationChecklist.count({ where: { companyId } }).catch(() => 0),
      this.prisma.accreditationChecklist.count({ where: { companyId, status: 'CHECKED' } }).catch(() => 0),
    ]);
    return {
      companyId,
      auditEngagements: engagements,
      unresolvedFindings,
      accreditationItems: checklistItems,
      accreditationChecked: checkedItems,
      readinessScore: checklistItems > 0 ? Math.round((checkedItems / checklistItems) * 100) : 0,
    };
  }

  async offlineQueueHealth(companyId: string) {
    const [pending, failed, oldest] = await Promise.all([
      this.prisma.syncQueue.count({ where: { companyId, status: 'PENDING' } }).catch(() => 0),
      this.prisma.syncQueue.count({ where: { companyId, status: 'FAILED' } }).catch(() => 0),
      this.prisma.syncQueue.findFirst({ where: { companyId }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } }).catch(() => null),
    ]);
    return {
      companyId,
      pendingOperations: pending,
      failedOperations: failed,
      oldestPendingAt: oldest?.createdAt ?? null,
      queueAgeHours: oldest ? (Date.now() - new Date(oldest.createdAt).getTime()) / 3600000 : 0,
    };
  }

  async settlementSummary(companyId: string) {
    const [total, settled, pending] = await Promise.all([
      this.prisma.payment.count({ where: { companyId } }).catch(() => 0),
      this.prisma.payment.count({ where: { companyId, journalEntryId: { not: null } } }).catch(() => 0),
      this.prisma.payment.count({ where: { companyId, journalEntryId: null } }).catch(() => 0),
    ]);
    return {
      companyId,
      totalPayments: total,
      settled,
      pending,
      settlementRate: total > 0 ? Math.round((settled / total) * 100) : 0,
    };
  }

  async aggregateBySector(companyId?: string) {
    const where = companyId ? { companyId } : {};
    const [totalSales, totalPurchases, vatCollected, vatPaid] = await Promise.all([
      this.prisma.invoice.aggregate({ where, _sum: { totalAmount: true } }).catch(() => ({ _sum: { totalAmount: null } })),
      this.prisma.bill.aggregate({ where, _sum: { total: true } }).catch(() => ({ _sum: { total: null } })),
      this.prisma.vatFiling.aggregate({ where, _sum: { outputVat: true } }).catch(() => ({ _sum: { outputVat: null } })),
      this.prisma.vatFiling.aggregate({ where, _sum: { inputVat: true } }).catch(() => ({ _sum: { inputVat: null } })),
    ]);
    return {
      aggregationLevel: companyId ? 'company' : 'all',
      totalSales: Number(totalSales._sum?.totalAmount ?? 0),
      totalPurchases: Number(totalPurchases._sum?.total ?? 0),
      outputVat: Number(vatCollected._sum?.outputVat ?? 0),
      inputVat: Number(vatPaid._sum?.inputVat ?? 0),
      netVat: Number(vatCollected._sum?.outputVat ?? 0) - Number(vatPaid._sum?.inputVat ?? 0),
    };
  }
}
