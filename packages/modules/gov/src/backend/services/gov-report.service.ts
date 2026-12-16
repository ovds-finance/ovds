import { Injectable } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import Decimal from 'decimal.js';

@Injectable()
export class GovReportService {
  constructor(private readonly prisma: PrismaService) {}

  async budgetVsActual(fundId: string, fiscalYear: number) {
    const budgetVotes = await this.prisma.budgetVote.findMany({
      where: { fundId, fiscalYear },
      include: { encumbrances: true },
    });

    const report = budgetVotes.map((vote) => {
      const approved = new Decimal(vote.approvedAmount);
      const revised = new Decimal(vote.revisedAmount);
      const committed = new Decimal(vote.committedAmount);
      const expended = new Decimal(vote.expendedAmount);
      const available = revised.minus(committed).minus(expended);

      return {
        budgetVoteId: vote.id,
        programCode: vote.programCode,
        subProgramCode: vote.subProgramCode,
        activityCode: vote.activityCode,
        accountCode: vote.accountCode,
        approved: approved.toFixed(2),
        revised: revised.toFixed(2),
        committed: committed.toFixed(2),
        expended: expended.toFixed(2),
        available: available.toFixed(2),
        variance: revised.minus(expended).toFixed(2),
      };
    });

    const totals = {
      approved: report.reduce((sum, r) => sum.plus(r.approved), new Decimal(0)).toFixed(2),
      revised: report.reduce((sum, r) => sum.plus(r.revised), new Decimal(0)).toFixed(2),
      committed: report.reduce((sum, r) => sum.plus(r.committed), new Decimal(0)).toFixed(2),
      expended: report.reduce((sum, r) => sum.plus(r.expended), new Decimal(0)).toFixed(2),
      available: report.reduce((sum, r) => sum.plus(r.available), new Decimal(0)).toFixed(2),
    };

    return { fundId, fiscalYear, items: report, totals };
  }

  async fundBalance(fundId: string, asOfDate: Date) {
    const fund = await this.prisma.govFund.findUnique({ where: { id: fundId } });
    if (!fund) throw new Error('Fund not found');

    const receipts = await this.prisma.revenueReceipt.findMany({
      where: { fundId, createdAt: { lte: asOfDate } },
    });

    const vouchers = await this.prisma.govPaymentVoucher.findMany({
      where: { budgetVote: { fundId }, approvalStage: 'PAID', createdAt: { lte: asOfDate } },
    });

    const totalReceipts = receipts.reduce((sum, r) => sum.plus(r.amount), new Decimal(0));
    const totalPayments = vouchers.reduce((sum, v) => sum.plus(v.netPayable), new Decimal(0));
    const fundBalance = totalReceipts.minus(totalPayments);

    return {
      fundId,
      fundName: fund.name,
      asOfDate: asOfDate.toISOString(),
      totalReceipts: totalReceipts.toFixed(2),
      totalPayments: totalPayments.toFixed(2),
      fundBalance: fundBalance.toFixed(2),
    };
  }

  async encumbranceRegister(fundId: string, status?: string) {
    const where: any = { budgetVote: { fundId } };
    if (status) where.status = status;

    const encumbrances = await this.prisma.encumbrance.findMany({
      where,
      include: { budgetVote: { include: { fund: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return encumbrances.map((e) => ({
      encumbranceId: e.id,
      poOrContractRef: e.poOrContractRef,
      vendorId: e.vendorId,
      budgetVoteId: e.budgetVoteId,
      programCode: e.budgetVote.programCode,
      encumberedAmount: e.encumberedAmount.toFixed(2),
      liquidatedAmount: e.liquidatedAmount.toFixed(2),
      balance: new Decimal(e.encumberedAmount).minus(e.liquidatedAmount).toFixed(2),
      status: e.status,
      createdAt: e.createdAt,
    }));
  }

  async cashFlow(fundId: string, periodStart: Date, periodEnd: Date) {
    const receipts = await this.prisma.revenueReceipt.findMany({
      where: { fundId, createdAt: { gte: periodStart, lte: periodEnd } },
    });

    const vouchers = await this.prisma.govPaymentVoucher.findMany({
      where: { budgetVote: { fundId }, approvalStage: 'PAID', createdAt: { gte: periodStart, lte: periodEnd } },
    });

    const operatingInflows = receipts.filter(r => r.source === 'TAX').reduce((sum, r) => sum.plus(r.amount), new Decimal(0));
    const grantInflows = receipts.filter(r => r.source === 'GRANT').reduce((sum, r) => sum.plus(r.amount), new Decimal(0));
    const loanInflows = receipts.filter(r => r.source === 'LOAN').reduce((sum, r) => sum.plus(r.amount), new Decimal(0));
    const otherInflows = receipts.filter(r => r.source === 'OTHER').reduce((sum, r) => sum.plus(r.amount), new Decimal(0));

    const operatingOutflows = vouchers.reduce((sum, v) => sum.plus(v.netPayable), new Decimal(0));

    const netCashFlow = operatingInflows.plus(grantInflows).plus(loanInflows).plus(otherInflows).minus(operatingOutflows);

    return {
      fundId,
      period: { start: periodStart.toISOString(), end: periodEnd.toISOString() },
      operatingInflows: operatingInflows.toFixed(2),
      grantInflows: grantInflows.toFixed(2),
      loanInflows: loanInflows.toFixed(2),
      otherInflows: otherInflows.toFixed(2),
      totalInflows: operatingInflows.plus(grantInflows).plus(loanInflows).plus(otherInflows).toFixed(2),
      operatingOutflows: operatingOutflows.toFixed(2),
      netCashFlow: netCashFlow.toFixed(2),
    };
  }
}