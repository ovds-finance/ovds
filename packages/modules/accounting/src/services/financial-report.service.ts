import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Account } from '../entities/account.entity.js';
import { AccountType, AccountCategory } from '../enums.js';
import { LedgerEntry } from '../entities/ledger-entry.entity.js';
import { JournalEntry } from '../entities/journal-entry.entity.js';
import { FiscalPeriod } from '../entities/fiscal-period.entity.js';
import { FinancialReportQueryDto } from '../dtos/index.js';

export interface ReportSection {
  name: string;
  accounts: ReportAccount[];
  total: number;
}

export interface ReportAccount {
  accountId: string;
  code: string;
  name: string;
  balance: number;
}

export interface FinancialStatement {
  name: string;
  asOfDate: Date;
  periodId?: string;
  sections: ReportSection[];
  totals: {
    assets: number;
    liabilities: number;
    equity: number;
    revenue: number;
    expenses: number;
    netIncome: number;
  };
}

@Injectable()
export class FinancialReportService {
  constructor(
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
    @InjectRepository(LedgerEntry)
    private readonly ledgerEntryRepository: Repository<LedgerEntry>,
    @InjectRepository(JournalEntry)
    private readonly journalEntryRepository: Repository<JournalEntry>,
    @InjectRepository(FiscalPeriod)
    private readonly periodRepository: Repository<FiscalPeriod>,
  ) {}

  private async getAccountBalances(query: FinancialReportQueryDto): Promise<Map<string, number>> {
    const qb = this.ledgerEntryRepository
      .createQueryBuilder('le')
      .innerJoin('le.account', 'account')
      .innerJoin('le.journalEntry', 'je')
      .select('account.id', 'accountId')
      .addSelect('SUM(le.debit - le.credit)', 'balance')
      .groupBy('account.id');

    if (query.periodId) {
      qb.andWhere('je.periodId = :periodId', { periodId: query.periodId });
    }
    if (query.asOfDate) {
      qb.andWhere('le.date <= :asOfDate', { asOfDate: query.asOfDate });
    }
    if (query.dateFrom && query.dateTo) {
      qb.andWhere('le.date BETWEEN :dateFrom AND :dateTo', { dateFrom: query.dateFrom, dateTo: query.dateTo });
    }
    if (query.companyId) {
      qb.andWhere('account.companyId = :companyId', { companyId: query.companyId });
    }

    const results = await qb.getRawMany();
    const balances = new Map<string, number>();
    for (const r of results) {
      balances.set(r.accountId, parseFloat(r.balance) || 0);
    }
    return balances;
  }

  async generateBalanceSheet(query: FinancialReportQueryDto): Promise<FinancialStatement> {
    const balances = await this.getAccountBalances(query);
    const asOfDate = query.asOfDate || new Date();

    // Get all active accounts
    const accounts = await this.accountRepository.find({
      where: { isActive: true, companyId: query.companyId },
      order: { code: 'ASC' },
    });

    // Categorize accounts
    const assets: ReportAccount[] = [];
    const liabilities: ReportAccount[] = [];
    const equity: ReportAccount[] = [];

    for (const account of accounts) {
      const balance = balances.get(account.id) || 0;
      const reportAccount: ReportAccount = {
        accountId: account.id,
        code: account.code,
        name: account.name,
        balance,
      };

      switch (account.type) {
        case AccountType.ASSET:
          assets.push(reportAccount);
          break;
        case AccountType.LIABILITY:
          liabilities.push(reportAccount);
          break;
        case AccountType.EQUITY:
          equity.push(reportAccount);
          break;
      }
    }

    const totalAssets = assets.reduce((sum, a) => sum + a.balance, 0);
    const totalLiabilities = liabilities.reduce((sum, a) => sum + a.balance, 0);
    const totalEquity = equity.reduce((sum, a) => sum + a.balance, 0);

    return {
      name: 'Balance Sheet',
      asOfDate,
      periodId: query.periodId,
      sections: [
        { name: 'Assets', accounts: assets, total: totalAssets },
        { name: 'Liabilities', accounts: liabilities, total: totalLiabilities },
        { name: 'Equity', accounts: equity, total: totalEquity },
      ],
      totals: {
        assets: totalAssets,
        liabilities: totalLiabilities,
        equity: totalEquity,
        revenue: 0,
        expenses: 0,
        netIncome: 0,
      },
    };
  }

  async generateIncomeStatement(query: FinancialReportQueryDto): Promise<FinancialStatement> {
    const balances = await this.getAccountBalances(query);
    const asOfDate = query.asOfDate || new Date();

    const accounts = await this.accountRepository.find({
      where: { isActive: true, companyId: query.companyId },
      order: { code: 'ASC' },
    });

    const revenue: ReportAccount[] = [];
    const expenses: ReportAccount[] = [];

    for (const account of accounts) {
      const balance = balances.get(account.id) || 0;
      const reportAccount: ReportAccount = {
        accountId: account.id,
        code: account.code,
        name: account.name,
        balance,
      };

      switch (account.type) {
        case AccountType.REVENUE:
          revenue.push(reportAccount);
          break;
        case AccountType.EXPENSE:
          expenses.push(reportAccount);
          break;
      }
    }

    const totalRevenue = revenue.reduce((sum, a) => sum + a.balance, 0);
    const totalExpenses = expenses.reduce((sum, a) => sum + a.balance, 0);
    const netIncome = totalRevenue - totalExpenses;

    return {
      name: 'Income Statement',
      asOfDate,
      periodId: query.periodId,
      sections: [
        { name: 'Revenue', accounts: revenue, total: totalRevenue },
        { name: 'Expenses', accounts: expenses, total: totalExpenses },
      ],
      totals: {
        assets: 0,
        liabilities: 0,
        equity: 0,
        revenue: totalRevenue,
        expenses: totalExpenses,
        netIncome,
      },
    };
  }

  async generateCashFlow(query: FinancialReportQueryDto): Promise<FinancialStatement> {
    // Simplified cash flow - in reality this would be more complex
    const balances = await this.getAccountBalances(query);
    const asOfDate = query.asOfDate || new Date();

    const accounts = await this.accountRepository.find({
      where: { 
        isActive: true, 
        companyId: query.companyId,
        type: AccountType.ASSET,
        category: AccountCategory.CURRENT_ASSET,
      },
      order: { code: 'ASC' },
    });

    const cashAccounts: ReportAccount[] = [];
    let totalCash = 0;

    for (const account of accounts) {
      if (account.code.startsWith('10') || account.code.startsWith('11')) { // Cash equivalents
        const balance = balances.get(account.id) || 0;
        cashAccounts.push({
          accountId: account.id,
          code: account.code,
          name: account.name,
          balance,
        });
        totalCash += balance;
      }
    }

    return {
      name: 'Cash Flow Statement',
      asOfDate,
      periodId: query.periodId,
      sections: [
        { name: 'Operating Activities', accounts: [], total: 0 },
        { name: 'Investing Activities', accounts: [], total: 0 },
        { name: 'Financing Activities', accounts: [], total: 0 },
        { name: 'Cash & Cash Equivalents', accounts: cashAccounts, total: totalCash },
      ],
      totals: {
        assets: 0,
        liabilities: 0,
        equity: 0,
        revenue: 0,
        expenses: 0,
        netIncome: 0,
      },
    };
  }

  async generateEquityChanges(query: FinancialReportQueryDto): Promise<FinancialStatement> {
    // Simplified - would need retained earnings tracking
    return this.generateBalanceSheet(query);
  }

  async generateTrialBalance(query: FinancialReportQueryDto): Promise<FinancialStatement> {
    const balances = await this.getAccountBalances(query);
    const asOfDate = query.asOfDate || new Date();

    const accounts = await this.accountRepository.find({
      where: { isActive: true, companyId: query.companyId },
      order: { code: 'ASC' },
    });

    const allAccounts: ReportAccount[] = [];
    for (const account of accounts) {
      const balance = balances.get(account.id) || 0;
      allAccounts.push({
        accountId: account.id,
        code: account.code,
        name: account.name,
        balance,
      });
    }

    const totalDebits = allAccounts.filter(a => a.balance > 0).reduce((sum, a) => sum + a.balance, 0);
    const totalCredits = allAccounts.filter(a => a.balance < 0).reduce((sum, a) => sum + Math.abs(a.balance), 0);

    return {
      name: 'Trial Balance',
      asOfDate,
      periodId: query.periodId,
      sections: [
        { name: 'All Accounts', accounts: allAccounts, total: totalDebits - totalCredits },
      ],
      totals: {
        assets: 0,
        liabilities: 0,
        equity: 0,
        revenue: 0,
        expenses: 0,
        netIncome: 0,
      },
    };
  }

  async generateGeneralLedger(_query: FinancialReportQueryDto): Promise<Record<string, unknown>> {
    // Would return detailed ledger entries
    return { message: 'General ledger report - implementation needed' };
  }
}