import { Injectable } from '@nestjs/common';

import { Scope } from '../events/domain-events';
import { Decimal } from '../math/tax-engine';

export type AccountTypeValue = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface AccountBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: AccountTypeValue;
  totalDebit: string;
  totalCredit: string;
  netBalance: string;
}

export interface ReportingPort {
  account: {
    findMany(args: { where: Record<string, unknown>; orderBy?: unknown }): Promise<
      { id: string; code: string; name: string; type: AccountTypeValue }[]
    >;
  };
  journalLine: {
    groupBy(args: {
      by: string[];
      where: Record<string, unknown>;
      _sum: { debit: boolean; credit: boolean };
    }): Promise<{ accountId: string; _sum: { debit: unknown; credit: unknown } }[]>;
  };
}

// Financial statements derive ONLY from JournalLine aggregations grouped by
// account (SKILL.md §4) — never by summing Document/Transaction rows.
// Normal balances: ASSET/EXPENSE are debit-normal; LIABILITY/EQUITY/INCOME credit-normal.
@Injectable()
export class ReportingService {
  async getAccountBalances(
    port: ReportingPort,
    scope: Scope,
    options: { startDate?: Date; endDate: Date; types?: AccountTypeValue[] },
  ): Promise<AccountBalanceRow[]> {
    const accountWhere: Record<string, unknown> = {
      tenantId: scope.tenantId,
      organizationUnitId: scope.organizationUnitId,
      deletedAt: null,
    };
    if (options.types) {
      accountWhere.type = { in: options.types };
    }
    const accounts = await port.account.findMany({ where: accountWhere, orderBy: { code: 'asc' } });

    const sums = await port.journalLine.groupBy({
      by: ['accountId'],
      where: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        journalEntry: {
          tenantId: scope.tenantId,
          organizationUnitId: scope.organizationUnitId,
          date: {
            ...(options.startDate ? { gte: options.startDate } : {}),
            lte: options.endDate,
          },
        },
        account: accountWhere,
      },
      _sum: { debit: true, credit: true },
    });

    const sumMap = new Map(
      sums.map((s) => [
        s.accountId,
        {
          debit: new Decimal(String(s._sum.debit ?? 0)),
          credit: new Decimal(String(s._sum.credit ?? 0)),
        },
      ]),
    );

    return accounts.map((acc) => {
      const totals = sumMap.get(acc.id) ?? { debit: new Decimal(0), credit: new Decimal(0) };
      const isDebitNormal = acc.type === 'ASSET' || acc.type === 'EXPENSE';
      const net = isDebitNormal ? totals.debit.sub(totals.credit) : totals.credit.sub(totals.debit);
      return {
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        totalDebit: totals.debit.toFixed(4),
        totalCredit: totals.credit.toFixed(4),
        netBalance: net.toFixed(4),
      };
    });
  }

  async getTrialBalance(port: ReportingPort, scope: Scope, asOfDate: Date) {
    const rows = await this.getAccountBalances(port, scope, { endDate: asOfDate });
    const activeRows = rows.filter(
      (r) => !new Decimal(r.totalDebit).equals(0) || !new Decimal(r.totalCredit).equals(0),
    );
    const totalDebits = activeRows.reduce((sum, r) => sum.add(r.totalDebit), new Decimal(0));
    const totalCredits = activeRows.reduce((sum, r) => sum.add(r.totalCredit), new Decimal(0));
    return {
      asOfDate,
      accounts: activeRows,
      totalDebits: totalDebits.toFixed(4),
      totalCredits: totalCredits.toFixed(4),
      isBalanced: totalDebits.equals(totalCredits),
    };
  }

  async getProfitAndLoss(port: ReportingPort, scope: Scope, startDate: Date, endDate: Date) {
    const rows = await this.getAccountBalances(port, scope, {
      startDate,
      endDate,
      types: ['INCOME', 'EXPENSE'],
    });
    const income = rows.filter((r) => r.type === 'INCOME');
    const expenses = rows.filter((r) => r.type === 'EXPENSE');
    const totalIncome = income.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const totalExpenses = expenses.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    return {
      startDate,
      endDate,
      income,
      expenses,
      totalIncome: totalIncome.toFixed(4),
      totalExpenses: totalExpenses.toFixed(4),
      netProfit: totalIncome.sub(totalExpenses).toFixed(4),
    };
  }

  async getBalanceSheet(port: ReportingPort, scope: Scope, asOfDate: Date) {
    const bsRows = await this.getAccountBalances(port, scope, {
      endDate: asOfDate,
      types: ['ASSET', 'LIABILITY', 'EQUITY'],
    });
    const pnl = await this.getProfitAndLoss(port, scope, new Date(0), asOfDate);

    const assets = bsRows.filter((r) => r.type === 'ASSET');
    const liabilities = bsRows.filter((r) => r.type === 'LIABILITY');
    const equity = bsRows.filter((r) => r.type === 'EQUITY');

    const totalAssets = assets.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const totalLiabilities = liabilities.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const baseEquity = equity.reduce((sum, r) => sum.add(r.netBalance), new Decimal(0));
    const totalEquity = baseEquity.add(pnl.netProfit);

    return {
      asOfDate,
      assets,
      liabilities,
      equity,
      currentYearEarnings: pnl.netProfit,
      totalAssets: totalAssets.toFixed(4),
      totalLiabilities: totalLiabilities.toFixed(4),
      totalEquity: totalEquity.toFixed(4),
      isBalanced: totalAssets.equals(totalLiabilities.add(totalEquity)),
    };
  }
}
