/**
 * ThreeWayReconciliationService
 *
 * Implements the FAMS+OVDS Framework §2 "Three-Way Automated Reconciliation":
 *   Leg 1 — Commercial event  : EimsRegistration (IRN / e-invoice)
 *   Leg 2 — Financial settle  : BankTransaction (payment reference)
 *   Leg 3 — Tax filing        : VatFilingRecord (declaration period)
 *
 * Usage
 * ─────
 *   • Call `linkLegs()` whenever a new IRN, settlement, or VAT period is
 *     associated with a commercial transaction. It upserts the
 *     UniversalTransaction row and recomputes match status.
 *
 *   • Call `reconcilePeriod()` as a scheduled job (nightly or on filing
 *     submission) to match all PENDING transactions for a period.
 *
 *   • Call `getPeriodSummary()` to retrieve matched vs unmatched counts for
 *     the regulator V&V pre-flight dashboard.
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@ovds/database';

/** Amount tolerance in ETB for a match (rounding differences). */
const AMOUNT_TOLERANCE = 0.05;

function amountsMatch(a: number | null | undefined, b: number | null | undefined): boolean {
  if (a == null || b == null) return false;
  return Math.abs(a - b) <= AMOUNT_TOLERANCE;
}

export interface LinkLegsInput {
  companyId: string;
  /** Invoice/IRN data (Leg 1) */
  invoiceId?:       string;
  irnRef?:          string;
  invoiceAmount?:   number;
  /** Settlement data (Leg 2) */
  settlementRef?:   string;
  settlementAmount?: number;
  settledAt?:       Date;
  /** Tax filing data (Leg 3) */
  vatPeriod?:       string;
  vatFilingId?:     string;
  vatAmount?:       number;
}

export interface PeriodReconciliationSummary {
  companyId: string;
  period: string;
  total: number;
  matched: number;
  partial: number;
  discrepant: number;
  pending: number;
  matchRate: number;
}

@Injectable()
export class ThreeWayReconciliationService {
  private readonly logger = new Logger(ThreeWayReconciliationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create or update the UniversalTransaction record for a given invoice,
   * and recompute the match status.
   */
  async linkLegs(input: LinkLegsInput): Promise<void> {
    const { companyId, invoiceId, irnRef } = input;

    // Locate an existing record by invoiceId or IRN.
    const existing = await (this.prisma as any).universalTransaction?.findFirst?.({
      where: {
        companyId,
        OR: [
          ...(invoiceId ? [{ invoiceId }] : []),
          ...(irnRef    ? [{ irnRef }]    : []),
        ],
      },
    });

    // Merge new data onto existing or build a fresh record.
    const merged = {
      companyId,
      invoiceId:        input.invoiceId        ?? existing?.invoiceId,
      irnRef:           input.irnRef           ?? existing?.irnRef,
      invoiceAmount:    input.invoiceAmount     ?? existing?.invoiceAmount,
      settlementRef:    input.settlementRef     ?? existing?.settlementRef,
      settlementAmount: input.settlementAmount  ?? existing?.settlementAmount,
      settledAt:        input.settledAt         ?? existing?.settledAt,
      vatPeriod:        input.vatPeriod         ?? existing?.vatPeriod,
      vatFilingId:      input.vatFilingId       ?? existing?.vatFilingId,
      vatAmount:        input.vatAmount         ?? existing?.vatAmount,
    };

    const matchStatus = this.computeMatchStatus(merged);
    const discrepancyNotes = matchStatus === 'DISCREPANT'
      ? this.buildDiscrepancyNotes(merged)
      : null;

    if (existing) {
      await (this.prisma as any).universalTransaction.update({
        where: { id: existing.id },
        data: { ...merged, matchStatus, discrepancyNotes, updatedAt: new Date() },
      });
    } else {
      await (this.prisma as any).universalTransaction.create({
        data: { ...merged, matchStatus, discrepancyNotes },
      });
    }

    if (matchStatus === 'DISCREPANT') {
      this.logger.warn(
        `THREE-WAY DISCREPANCY: companyId=${companyId} invoiceId=${merged.invoiceId} ` +
          `irnRef=${merged.irnRef} — ${discrepancyNotes}`,
      );
    }
  }

  /**
   * Run reconciliation for all PENDING transactions in a period.
   * Useful as a scheduled nightly job or when a VAT filing is saved.
   */
  async reconcilePeriod(companyId: string, period: string): Promise<PeriodReconciliationSummary> {
    const rows = await (this.prisma as any).universalTransaction?.findMany?.({
      where: { companyId, vatPeriod: period },
    }) ?? [];

    for (const row of rows) {
      const matchStatus = this.computeMatchStatus(row);
      if (matchStatus !== row.matchStatus) {
        await (this.prisma as any).universalTransaction.update({
          where: { id: row.id },
          data: {
            matchStatus,
            discrepancyNotes: matchStatus === 'DISCREPANT'
              ? this.buildDiscrepancyNotes(row)
              : null,
            updatedAt: new Date(),
          },
        });
      }
    }

    return this.getPeriodSummary(companyId, period);
  }

  async getPeriodSummary(companyId: string, period: string): Promise<PeriodReconciliationSummary> {
    const rows = await (this.prisma as any).universalTransaction?.findMany?.({
      where: { companyId, vatPeriod: period },
      select: { matchStatus: true },
    }) ?? [];

    const counts = { MATCHED: 0, PARTIAL: 0, DISCREPANT: 0, PENDING: 0 };
    for (const r of rows) {
      counts[r.matchStatus as keyof typeof counts] =
        (counts[r.matchStatus as keyof typeof counts] ?? 0) + 1;
    }
    const total = rows.length;

    return {
      companyId,
      period,
      total,
      matched:    counts.MATCHED,
      partial:    counts.PARTIAL,
      discrepant: counts.DISCREPANT,
      pending:    counts.PENDING,
      matchRate:  total > 0 ? Math.round((counts.MATCHED / total) * 100) : 100,
    };
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private computeMatchStatus(r: Partial<LinkLegsInput & { settledAt?: Date }>): string {
    const hasLeg1 = !!(r.irnRef || r.invoiceId);
    const hasLeg2 = !!(r.settlementRef);
    const hasLeg3 = !!(r.vatPeriod);

    const legsPresent = [hasLeg1, hasLeg2, hasLeg3].filter(Boolean).length;

    if (legsPresent < 2) return 'PENDING';

    // Check for amount discrepancies when all three legs are present.
    if (legsPresent === 3) {
      const inv = Number(r.invoiceAmount ?? 0);
      const set = Number(r.settlementAmount ?? 0);
      const vat = Number(r.vatAmount ?? 0);

      // VAT should be ~15% of invoice; settlement should equal invoice total.
      const settlementOk = amountsMatch(inv, set);
      const vatRatioOk   = inv > 0 ? (vat / inv) >= 0.14 && (vat / inv) <= 0.16 : true;

      if (!settlementOk || !vatRatioOk) return 'DISCREPANT';
      return 'MATCHED';
    }

    return 'PARTIAL';
  }

  private buildDiscrepancyNotes(r: Partial<LinkLegsInput>): string {
    const notes: string[] = [];
    const inv = Number(r.invoiceAmount ?? 0);
    const set = Number(r.settlementAmount ?? 0);
    const vat = Number(r.vatAmount ?? 0);
    if (!amountsMatch(inv, set)) {
      notes.push(`Invoice amount ${inv.toFixed(2)} ≠ settlement amount ${set.toFixed(2)}`);
    }
    if (inv > 0) {
      const ratio = vat / inv;
      if (ratio < 0.14 || ratio > 0.16) {
        notes.push(`VAT ratio ${(ratio * 100).toFixed(1)}% is outside expected 14–16% range`);
      }
    }
    return notes.join('; ');
  }
}
