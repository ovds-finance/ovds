/**
 * TinActivityService — RULE-04 of the FAMS+OVDS Fraud Detection Framework
 *
 * Monitors TIN-level invoice volume for dormancy and sudden spikes.
 *
 * Framework requirement (§3 RULE-04):
 *   "Triggers automatic compliance review when a newly registered or previously
 *    inactive entity issues unusually high VAT credits."
 *
 * Spike definition: current-month invoice count OR total value > 3× the
 * trailing 12-month monthly average.
 *
 * Dormancy definition: no invoice activity in the previous 6 consecutive months.
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@ovds/database';

export interface TinActivityBaseline {
  companyId: string;
  avgMonthlyCount: number;
  avgMonthlyValue: number;
  dormantMonths: number;
  isDormant: boolean;
}

export interface SpikeAlert {
  companyId: string;
  period: string;
  currentCount: number;
  currentValue: number;
  avgCount: number;
  avgValue: number;
  countSpikeRatio: number;
  valueSpikeRatio: number;
  spikeDetected: boolean;
  dormancyBreak: boolean;
}

/** Factor above the monthly average that constitutes a spike. */
const SPIKE_THRESHOLD = 3;
/** Consecutive months with zero invoices to classify as dormant. */
const DORMANCY_MONTHS = 6;

@Injectable()
export class TinActivityService {
  private readonly logger = new Logger(TinActivityService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Compute the trailing-12-month baseline for a company/TIN.
   */
  async getBaseline(companyId: string): Promise<TinActivityBaseline> {
    const since = new Date();
    since.setFullYear(since.getFullYear() - 1);

    // Aggregate invoices by month over the trailing 12 months.
    const invoices = await this.prisma.invoice.findMany({
      where: {
        companyId,
        createdAt: { gte: since },
        status: { in: ['PENDING', 'PARTIAL', 'PAID', 'OVERDUE'] as any[] },
      },
      select: { createdAt: true, totalAmount: true },
    });

    // Group by YYYY-MM.
    const monthlyMap = new Map<string, { count: number; value: number }>();
    for (const inv of invoices) {
      const key = inv.createdAt.toISOString().slice(0, 7);
      const existing = monthlyMap.get(key) ?? { count: 0, value: 0 };
      monthlyMap.set(key, {
        count: existing.count + 1,
        value: existing.value + Number(inv.totalAmount ?? 0),
      });
    }

    const counts  = Array.from(monthlyMap.values()).map((m) => m.count);
    const values  = Array.from(monthlyMap.values()).map((m) => m.value);
    const avgCount = counts.length > 0 ? counts.reduce((a, b) => a + b, 0) / counts.length : 0;
    const avgValue = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;

    // Count how many of the last DORMANCY_MONTHS had zero activity.
    let dormantMonths = 0;
    const now = new Date();
    for (let i = 1; i <= DORMANCY_MONTHS; i++) {
      const d = new Date(now);
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      if (!monthlyMap.has(key)) dormantMonths++;
    }

    return {
      companyId,
      avgMonthlyCount: avgCount,
      avgMonthlyValue: avgValue,
      dormantMonths,
      isDormant: dormantMonths >= DORMANCY_MONTHS,
    };
  }

  /**
   * Check whether the current month's activity constitutes a spike
   * relative to the 12-month baseline.
   */
  async detectSpike(companyId: string): Promise<SpikeAlert> {
    const baseline = await this.getBaseline(companyId);

    const now       = new Date();
    const period    = now.toISOString().slice(0, 7);
    const monthStart = new Date(`${period}-01T00:00:00Z`);

    const currentAgg = await this.prisma.invoice.aggregate({
      where: {
        companyId,
        createdAt: { gte: monthStart },
        status: { in: ['PENDING', 'PARTIAL', 'PAID', 'OVERDUE'] as any[] },
      },
      _count: { id: true },
      _sum:   { totalAmount: true },
    });

    const currentCount = currentAgg._count.id ?? 0;
    const currentValue = Number(currentAgg._sum.totalAmount ?? 0);

    // Avoid division by zero — treat a zero baseline as 1 for ratio purposes.
    const safeAvgCount = baseline.avgMonthlyCount || 1;
    const safeAvgValue = baseline.avgMonthlyValue || 1;

    const countSpikeRatio = currentCount / safeAvgCount;
    const valueSpikeRatio = currentValue / safeAvgValue;

    const spikeDetected = countSpikeRatio >= SPIKE_THRESHOLD || valueSpikeRatio >= SPIKE_THRESHOLD;
    const dormancyBreak = baseline.isDormant && (currentCount > 0);

    if (spikeDetected || dormancyBreak) {
      this.logger.warn(
        `RULE-04 SPIKE/DORMANCY ALERT: company ${companyId} period ${period} ` +
          `countRatio=${countSpikeRatio.toFixed(2)}× valueRatio=${valueSpikeRatio.toFixed(2)}× ` +
          `dormancyBreak=${dormancyBreak}`,
      );
    }

    return {
      companyId,
      period,
      currentCount,
      currentValue,
      avgCount: baseline.avgMonthlyCount,
      avgValue: baseline.avgMonthlyValue,
      countSpikeRatio,
      valueSpikeRatio,
      spikeDetected,
      dormancyBreak,
    };
  }
}
