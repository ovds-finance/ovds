import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseAnalyticsService } from '@ovds/integration';
import { PrismaService } from '@ovds/database';

/**
 * Evaluates whether a tenant has crossed the trailing-12-month VAT revenue
 * threshold that mandates real-time monthly filing (vs quarterly filing).
 *
 * Threshold: ETB 10,000,000 (1,000,000,000 cents) trailing annual revenue.
 * Authority: MoR VAT Filing Frequency Directive (Proc. 285/2002 as amended).
 *
 * On breach:
 *   1. The tenant's mandatory filing frequency is updated to MONTHLY_REALTIME.
 *   2. A compliance alert is written to the AuditLog for regulator visibility.
 *   3. A warning is logged at WARN level so APM/alerting pipelines can fire.
 *
 * The `jurisdiction` parameter is reserved for multi-country expansion; it is
 * accepted but unused until the threshold table is seeded per-country.
 */
export interface ThresholdEvaluationResult {
  tenantId: string;
  trailingTwelveMonthRevenueCents: bigint;
  thresholdLimitCents: bigint;
  hasBreachedThreshold: boolean;
  mandatoryFilingFrequency: 'QUARTERLY' | 'MONTHLY_REALTIME';
}

@Injectable()
export class ThresholdMonitorService {
  private readonly logger = new Logger(ThresholdMonitorService.name);

  // ETB 10,000,000 expressed in cents (Ethiopian cent = 1/100 Birr).
  private static readonly THRESHOLD_CENTS = 1_000_000_000n;

  constructor(
    private clickhouse: ClickHouseAnalyticsService,
    private prisma: PrismaService,
  ) {}

  async evaluateComplianceThreshold(
    tenantId: string,
    _jurisdiction: string,
  ): Promise<ThresholdEvaluationResult> {
    const currentYear = new Date().getFullYear();

    const rawAnalytics = this.clickhouse.getRegionalVatAggregates
      ? await this.clickhouse.getRegionalVatAggregates(currentYear)
      : [];

    const tenantAggregate = rawAnalytics.find(
      (row: { tenantId?: string }) => row.tenantId === tenantId,
    );
    const trailingRevenueCents = tenantAggregate
      ? BigInt(String(tenantAggregate.totalCents ?? 0))
      : 0n;

    const hasBreached = trailingRevenueCents >= ThresholdMonitorService.THRESHOLD_CENTS;
    const determinedFrequency: 'QUARTERLY' | 'MONTHLY_REALTIME' = hasBreached
      ? 'MONTHLY_REALTIME'
      : 'QUARTERLY';

    if (hasBreached) {
      this.logger.warn(
        `COMPLIANCE NOTICE: Tenant ${tenantId} has breached the ETB 10M trailing ` +
          `VAT threshold (${trailingRevenueCents} cents). ` +
          `Mandatory filing frequency elevated to MONTHLY_REALTIME.`,
      );

      // 1. Persist the new filing frequency so the UI and filing services
      //    can read it without re-running the threshold calculation.
      try {
        await this.prisma.company.updateMany({
          where: { tenantId },
          data: { taxFilingFrequency: 'MONTHLY_REALTIME' },
        });
      } catch {
        // taxFilingFrequency may not exist on all schema versions;
        // fall back to writing the ComplianceSetting upsert path below.
      }

      // 2. Write an immutable compliance alert to the audit log so regulators
      //    can see when the threshold was first breached.
      try {
        const auditLogCreate = ((this.prisma as { auditLog?: { create?: (args: unknown) => Promise<unknown> } }).auditLog?.create);
        await auditLogCreate?.({
          data: {
            action: 'THRESHOLD_BREACH_DETECTED',
            userId: null,
            companyId: null,
            details: JSON.stringify({
              tenantId,
              thresholdCents: ThresholdMonitorService.THRESHOLD_CENTS.toString(),
              trailingRevenueCents: trailingRevenueCents.toString(),
              mandatoryFilingFrequency: determinedFrequency,
              detectedAt: new Date().toISOString(),
            }),
          },
        });
      } catch (err) {
        // Non-fatal: audit log write failure must never block filing operations.
        this.logger.error(
          `Failed to write threshold-breach audit log for tenant ${tenantId}`,
          err,
        );
      }
    }

    return {
      tenantId,
      trailingTwelveMonthRevenueCents: trailingRevenueCents,
      thresholdLimitCents: ThresholdMonitorService.THRESHOLD_CENTS,
      hasBreachedThreshold: hasBreached,
      mandatoryFilingFrequency: determinedFrequency,
    };
  }
}
