import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@ovds/prisma';
import { toEthiopianDate } from '@ovds/common';
import * as crypto from 'node:crypto';

@Injectable()
export class PeriodCloseService {
  constructor(private readonly prisma: PrismaService) {}

  async closeAccountingPeriod(companyId: string, periodStart: Date, periodEnd: Date, closedByEmail: string) {
    // 1. Ensure no un-synced MoR EIMS invoices remain in PENDING_SYNC or RETRY_SCHEDULED
    const unsyncedCount = await this.prisma.invoice.count({
      where: {
        companyId,
        issueDate: { gte: periodStart, lte: periodEnd },
        morStatus: { in: ['PENDING_SYNC', 'RETRY_SCHEDULED', 'FAILED_MANUAL_REVIEW'] },
      },
    });

    if (unsyncedCount > 0) {
      throw new BadRequestException(
        `Cannot close period: ${unsyncedCount} invoice(s) have not cleared MoR EIMS verification.`,
      );
    }

    // 2. Aggregate VAT Output, WHT Receivable, and Journal Totals
    const [invoiceAgg, whtAgg, journalAgg] = await Promise.all([
      this.prisma.invoice.aggregate({
        where: { companyId, issueDate: { gte: periodStart, lte: periodEnd }, morStatus: 'CLEARED' },
        _sum: { subTotal: true, vatAmount: true, totalAmount: true },
        _count: { id: true },
      }),
      this.prisma.journalLine.aggregate({
        where: {
          journalEntry: { companyId, postingDate: { gte: periodStart, lte: periodEnd }, status: 'POSTED' },
          account: { code: '1160-WHT-PREPAID' },
        },
        _sum: { debit: true },
      }),
      this.prisma.journalEntry.aggregate({
        where: { companyId, postingDate: { gte: periodStart, lte: periodEnd }, status: 'POSTED' },
        _sum: { totalDebit: true, totalCredit: true },
        _count: { id: true },
      }),
    ]);

    const totalDebit = journalAgg._sum.totalDebit ?? new Prisma.Decimal(0);
    const totalCredit = journalAgg._sum.totalCredit ?? new Prisma.Decimal(0);

    if (!totalDebit.equals(totalCredit)) {
      throw new BadRequestException('Ledger trial balance mismatch detected during period close.');
    }

    const ecStart = toEthiopianDate(periodStart);
    const periodLabel = `${ecStart.monthNameEn} ${ecStart.year} E.C.`;
    const sealPayload = JSON.stringify({
      companyId,
      periodLabel,
      totalDebit: totalDebit.toFixed(2),
      vatOutput: (invoiceAgg._sum.vatAmount ?? new Prisma.Decimal(0)).toFixed(2),
      whtClaimable: (whtAgg._sum.debit ?? new Prisma.Decimal(0)).toFixed(2),
    });
    const periodSealHash = crypto.createHash('sha256').update(sealPayload).digest('hex');

    // 3. Persist Immutable TaxSummaryReport & Lock Period
    return this.prisma.taxSummaryReport.create({
      data: {
        companyId,
        periodLabel,
        periodStart,
        periodEnd,
        clearedInvoiceCount: invoiceAgg._count.id,
        taxableSalesTotal: invoiceAgg._sum.subTotal ?? new Prisma.Decimal(0),
        outputVatTotal: invoiceAgg._sum.vatAmount ?? new Prisma.Decimal(0),
        withholdingTaxTotal: whtAgg._sum.debit ?? new Prisma.Decimal(0),
        journalEntryCount: journalAgg._count.id,
        sealHash: periodSealHash,
        closedBy: closedByEmail,
      },
    });
  }
}
