// apps/shared-domains/accounting/src/income-statement.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaClient, AccountType } from '@ovds/database';

export interface IncomeStatementReport { reportingPeriod: string; revenue: { items: any[]; total: number }; expenses: { items: any[]; total: number }; grossProfit: number; netIncome: number; currency: string; }

@Injectable()
export class IncomeStatementService {
  async generateStatement(tenantId: string, startDate: Date, endDate: Date): Promise<IncomeStatementReport> {
    const prisma = new PrismaClient();
    const ledgers = await prisma.account.findMany({
      where: { companyId: tenantId, type: { in: [AccountType.INCOME, AccountType.EXPENSE] } },
      include: {
        journalLine: {
          include: { journalEntry: { select: { date: true } } },
        },
      },
    });
    const categories: Record<string, { items: any[]; total: number }> = { 
      [AccountType.INCOME]: { items: [], total: 0 }, 
      [AccountType.EXPENSE]: { items: [], total: 0 } 
    };
    for (const account of ledgers) {
      let net = 0;
      for (const line of account.journalLine) {
        const je = line.journalEntry;
        if (!je || je.date < startDate || je.date > endDate) continue;
        const debit = Number(line.debit);
        const credit = Number(line.credit);
        net += account.type === AccountType.INCOME ? (credit - debit) : (debit - credit);
      }
      const cat = categories[account.type];
      cat.items.push({ code: account.code, name: account.name, balance: Number(net.toFixed(2)) });
      cat.total += net;
    }
    const revenue = categories[AccountType.INCOME].total; const expenses = categories[AccountType.EXPENSE].total;
    return { reportingPeriod: `${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}`, revenue: { items: categories[AccountType.INCOME].items, total: Number(revenue.toFixed(2)) }, expenses: { items: categories[AccountType.EXPENSE].items, total: Number(expenses.toFixed(2)) }, grossProfit: Number(revenue.toFixed(2)), netIncome: Number((revenue - expenses).toFixed(2)), currency: 'USD' };
  }
}
