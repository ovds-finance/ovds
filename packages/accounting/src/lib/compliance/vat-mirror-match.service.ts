/**
 * VatMirrorMatchService — RULE-01 of the FAMS+OVDS Fraud Detection Framework
 *
 * Rejects Input VAT claims where no matching seller-side IRN-validated
 * EimsRegistration exists for the same period.
 *
 * Framework requirement (§3 RULE-01):
 *   "Rejects any Input VAT claim by a buyer unless the corresponding seller
 *    has issued a validated IRN E-Invoice in the exact same period."
 *
 * How it works:
 *   1. For each VatInputLedger entry in the target period that carries a
 *      `sourceRef` (invoice number / IRN) or `importDeclNo`, attempt to find
 *      a matching EimsRegistration with status='REGISTERED' in the same YYYY-MM
 *      period on the seller side.
 *   2. Any entry without a matching IRN is flagged as UNMATCHED.
 *   3. The result is returned as a MirrorMatchReport which the VAT declaration
 *      orchestrator must check before allowing a VAT return to reach SUBMITTED.
 *
 * Usage (inside vat-declaration.orchestrator.ts, before submission):
 *   const matchReport = await this.vatMirrorMatch.checkPeriod(companyId, period);
 *   if (!matchReport.allMatched) {
 *     throw new BadRequestException(`${matchReport.unmatchedCount} input VAT entries lack seller IRN`);
 *   }
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@ovds/database';

export interface MirrorMatchEntry {
  inputLedgerId: string;
  invoiceNo: string;
  vatAmount: number;
  supplierVatRegNo: string | null;
  sourceRef: string | null;
  matchedIrn: string | null;
  matched: boolean;
}

export interface MirrorMatchReport {
  companyId: string;
  period: string;
  totalEntries: number;
  matchedCount: number;
  unmatchedCount: number;
  allMatched: boolean;
  entries: MirrorMatchEntry[];
  checkedAt: Date;
}

@Injectable()
export class VatMirrorMatchService {
  private readonly logger = new Logger(VatMirrorMatchService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Check all VatInputLedger entries for a company/period against
   * EimsRegistration (seller-side IRN records).
   */
  async checkPeriod(companyId: string, period: string): Promise<MirrorMatchReport> {
    // 1. Load all claimable input-VAT entries for the period.
    const inputEntries = await this.prisma.vatInputLedger.findMany({
      where: { companyId, period, claimable: true },
      select: {
        id: true,
        invoiceNo: true,
        vatAmount: true,
        supplierVatRegNo: true,
        sourceRef: true,
      },
    });

    if (inputEntries.length === 0) {
      return {
        companyId,
        period,
        totalEntries: 0,
        matchedCount: 0,
        unmatchedCount: 0,
        allMatched: true,
        entries: [],
        checkedAt: new Date(),
      };
    }

    // 2. Collect the reference keys we need to look up on the seller side.
    //    Priority: sourceRef (which may carry an IRN directly), then invoiceNo.
    const refKeys = inputEntries.flatMap((e: { sourceRef: string | null; invoiceNo: string }) =>
      [e.sourceRef, e.invoiceNo].filter(Boolean) as string[],
    );

    // 3. Query EimsRegistration for matching seller IRNs in this period.
    //    We match on irn OR documentNumber (the invoice number before fiscalisation).
    //    Period is YYYY-MM; ackDate is the timestamp of EIMS registration.
    const periodStart = new Date(`${period}-01T00:00:00Z`);
    const periodEnd   = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    const registrations = await (this.prisma as any).eimsRegistration.findMany({
      where: {
        status: 'REGISTERED',
        ackDate: { gte: periodStart, lt: periodEnd },
        OR: [
          { irn: { in: refKeys } },
          { documentNumber: { in: refKeys } },
        ],
      },
      select: { irn: true, documentNumber: true },
    });

    // Build a lookup set of all known seller IRN / document numbers.
    const registeredRefs = new Set<string>();
    for (const reg of registrations) {
      if (reg.irn) registeredRefs.add(reg.irn);
      if (reg.documentNumber) registeredRefs.add(reg.documentNumber);
    }

    // 4. Build the per-entry match result.
    const entries: MirrorMatchEntry[] = inputEntries.map((e: {
      id: string;
      invoiceNo: string;
      vatAmount: number | { toString(): string };
      supplierVatRegNo: string | null;
      sourceRef: string | null;
    }) => {
      const matchedIrn = ([e.sourceRef, e.invoiceNo] as (string | null)[]).find(
        (ref): ref is string => ref !== null && registeredRefs.has(ref),
      ) ?? null;
      return {
        inputLedgerId: e.id,
        invoiceNo: e.invoiceNo,
        vatAmount: Number(e.vatAmount),
        supplierVatRegNo: e.supplierVatRegNo ?? null,
        sourceRef: e.sourceRef ?? null,
        matchedIrn,
        matched: matchedIrn !== null,
      };
    });

    const matchedCount   = entries.filter((e) => e.matched).length;
    const unmatchedCount = entries.length - matchedCount;

    if (unmatchedCount > 0) {
      this.logger.warn(
        `RULE-01 VAT MIRROR MISMATCH: ${unmatchedCount} of ${entries.length} ` +
          `input-VAT entries for company ${companyId} period ${period} ` +
          `have no corresponding seller IRN registration.`,
      );
    }

    return {
      companyId,
      period,
      totalEntries: entries.length,
      matchedCount,
      unmatchedCount,
      allMatched: unmatchedCount === 0,
      entries,
      checkedAt: new Date(),
    };
  }
}
