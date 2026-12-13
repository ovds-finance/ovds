/**
 * OvdsReportsController — Financial reports (trial balance, balance sheet,
 * P&L, cash flow, ratios, AR/AR aging, export) + tax rates + double-entry
 *
 * Split from ovds.controller.ts (was 193 KB god controller).
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param, Query,
  UseGuards, Request, HttpCode, HttpStatus, BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { DoubleEntryService } from '@ovds/domains-double-entry';
import {
  PAGINATION_DEFAULT_LIMIT,
  type FinancialHealthScore,
  type FinancialKpi,
  type FinancialHealthStatus,
  computeEclProvisionMatrix,
  summariseEclByStage,
  buildEclJournalEntry,
  type EclReceivableLine,
} from '@ovds/shared';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';
import { TaxService } from '../tax/tax.service';

function paginated(data: unknown[], total: number, page = 1, take = PAGINATION_DEFAULT_LIMIT) {
  return { data, pagination: { total, page, take, pages: Math.ceil(total / take) } };
}

const MILLISECONDS_PER_DAY = 86_400_000;

@ApiTags('ovds-reports')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsReportsController {
  constructor(
    private readonly doubleEntry: DoubleEntryService,
    private readonly prisma: PrismaService,
    private readonly taxService: TaxService,
  ) {}


  @Get('reports/trial-balance')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trial balance report' })
  async getTrialBalance() {
    const accounts = await this.prisma.account.findMany({ include: { ledgerEntries: true } });
    const data = accounts.map(acc => ({
      id: acc.id,
      code: acc.code,
      name: acc.name,
      debit: acc.ledgerEntries?.reduce((s, le) => s + Number(le.debit ?? 0), 0) ?? 0,
      credit: acc.ledgerEntries?.reduce((s, le) => s + Number(le.credit ?? 0), 0) ?? 0,
    }));
    return { success: true, data };
  }

  @Get('reports/balance-sheet')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Balance sheet report — scoped to the requesting company' })
  async getBalanceSheet(@Query('companyId') companyId?: string, @Request() req?: any) {
    const cid = companyId ?? req?.user?.companyId ?? undefined;
    const where: Record<string, unknown> = cid ? { companyId: cid } : {};

    const accounts = await this.prisma.account.findMany({
      where,
      include: {
        ledgerEntries: {
          select: { debit: true, credit: true },
        },
      },
      orderBy: { code: 'asc' },
    });

    const mapAccounts = (accs: typeof accounts) =>
      accs.map(a => ({
        id:     a.id,
        code:   a.code,
        name:   a.name,
        type:   a.type,
        debit:  a.ledgerEntries.reduce((s, le) => s + Number(le.debit  ?? 0), 0),
        credit: a.ledgerEntries.reduce((s, le) => s + Number(le.credit ?? 0), 0),
        balance: a.ledgerEntries.reduce((s, le) => s + Number(le.debit ?? 0) - Number(le.credit ?? 0), 0),
      }));

    const assets      = mapAccounts(accounts.filter(a => a.type === 'ASSET'));
    const liabilities = mapAccounts(accounts.filter(a => a.type === 'LIABILITY'));
    const equity      = mapAccounts(accounts.filter(a => a.type === 'EQUITY'));

    const totalAssets      = assets.reduce((s, a) => s + a.balance, 0);
    const totalLiabilities = liabilities.reduce((s, a) => s + a.balance, 0);
    const totalEquity      = equity.reduce((s, a) => s + a.balance, 0);
    const totalLE          = totalLiabilities + totalEquity;

    return {
      success: true,
      data: {
        assets,
        liabilities,
        equity,
        totalAssets:               Math.round(totalAssets * 100) / 100,
        totalLiabilities:          Math.round(totalLiabilities * 100) / 100,
        totalEquity:               Math.round(totalEquity * 100) / 100,
        totalLiabilitiesAndEquity: Math.round(totalLE * 100) / 100,
        isBalanced:                Math.abs(totalAssets - totalLE) < 0.01,
      },
    };
  }

  @Get('reports/profit-loss')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Profit and loss report — scoped to the requesting company' })
  async getProfitLoss(@Query('companyId') companyId?: string, @Request() req?: any) {
    const cid = companyId ?? req?.user?.companyId ?? undefined;
    const where: Record<string, unknown> = cid ? { companyId: cid } : {};

    const [revenueAccounts, expenseAccounts] = await Promise.all([
      this.prisma.account.findMany({
        where: { ...where, type: { in: ['REVENUE', 'INCOME'] as any } },
        include: { ledgerEntries: { select: { debit: true, credit: true } } },
        orderBy: { code: 'asc' },
      }),
      this.prisma.account.findMany({
        where: { ...where, type: 'EXPENSE' },
        include: { ledgerEntries: { select: { debit: true, credit: true } } },
        orderBy: { code: 'asc' },
      }),
    ]);

    const mapAccounts = (accs: typeof revenueAccounts, isRevenue: boolean) =>
      accs.map(a => {
        const debit  = a.ledgerEntries.reduce((s, le) => s + Number(le.debit  ?? 0), 0);
        const credit = a.ledgerEntries.reduce((s, le) => s + Number(le.credit ?? 0), 0);
        // Revenue: credits increase balance; Expense: debits increase balance
        const amount = isRevenue ? credit - debit : debit - credit;
        return { id: a.id, code: a.code, name: a.name, type: a.type, amount };
      });

    const revenue  = mapAccounts(revenueAccounts, true);
    const expenses = mapAccounts(expenseAccounts, false);

    const totalRevenue  = revenue.reduce((s, a) => s + a.amount, 0);
    const totalExpenses = expenses.reduce((s, a) => s + a.amount, 0);
    const grossProfit   = totalRevenue - totalExpenses;

    return {
      success: true,
      data: {
        revenue,
        expenses,
        income:        totalRevenue,   // backward compat alias
        totalRevenue:  Math.round(totalRevenue  * 100) / 100,
        totalExpenses: Math.round(totalExpenses * 100) / 100,
        grossProfit:   Math.round(grossProfit   * 100) / 100,
        net:           Math.round(grossProfit   * 100) / 100,  // backward compat alias
        netIncome:     Math.round(grossProfit   * 100) / 100,
      },
    };
  }

  @Get('reports/ar-aging-full')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'AR aging report' })
  async getArAging() {
    const now = Date.now();
    // BUG FIX: was aging from inv.date (creation date) instead of inv.dueDate.
    // An invoice created 60 days ago but due in 30 days should show 0 days
    // overdue, not 60. Ovds SaaS ages from due_at for the same reason.
    // We also filter to invoices whose dueDate is actually past (truly overdue),
    // and exclude invoices with no dueDate set.
    const invoices = await this.prisma.invoice.findMany({
      where: {
        status: { notIn: ['PAID', 'CANCELLED', 'DRAFT'] },
        dueDate: { lt: new Date() },
      },
    });
    return {
      success: true,
      data: invoices.map(inv => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customerName,
        amount: inv.totalAmount,
        status: inv.status,
        dueDate: inv.dueDate,
        // Days overdue measured from due date, not creation date
        daysOverdue: Math.floor((now - new Date(inv.dueDate!).getTime()) / MILLISECONDS_PER_DAY),
      })),
    };
  }

  @Get('reports/ap-aging-full')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'AP aging report' })
  async getApAging() {
    const now = Date.now();
    // FIX: filter to actually-overdue bills (dueDate in the past) and compute
    // daysOverdue from dueDate (not the creation date b.date), matching the
    // corrected AR aging pattern.
    const bills = await this.prisma.bill.findMany({
      where: {
        status: { not: 'PAID' },
        dueDate: { lt: new Date() },
      },
    });
    return {
      success: true,
      data: bills.map(b => {
        const agingBase = (b as any).dueDate ?? b.date;
        return {
          id: b.id,
          amount: b.total,
          status: b.status,
          dueDate: (b as any).dueDate,
          daysOverdue: Math.floor((now - new Date(agingBase).getTime()) / MILLISECONDS_PER_DAY),
        };
      }),
    };
  }

  // expenses, accruals, sub-ledger/gl, sub-ledger/ar/transactions → moved to OvdsAccountingController

  // ── Financial health score ─────────────────────────────────────────────────

  /**
   * GET /ovds/reports/health-score
   *
   * Computes a composite 0–100 financial health score (grade A–F) from live
   * ledger data. Implements the KPI thresholds from the finance-health skill:
   *
   *   Liquidity    : Current Ratio, Quick Ratio
   *   Profitability: Gross Margin
   *   Efficiency   : Days Sales Outstanding (DSO)
   *   Cash Flow    : Cash Conversion Ratio
   *   Growth       : Rule of 40 (Revenue Growth % + EBITDA Margin %)
   *
   * Falls back gracefully when data is sparse (new companies, missing periods).
   * All amounts are in the company's base currency (ETB for Ethiopian entities).
   */
  @Get('reports/health-score')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'OVDS')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Composite financial health score with KPI breakdown' })
  async getHealthScore(
    @Query('companyId') companyId?: string,
    @Request() req?: any,
  ): Promise<{ success: true; data: FinancialHealthScore }> {
    const cid = companyId ?? req?.user?.companyId ?? undefined;
    const where: Record<string, unknown> = cid ? { companyId: cid } : {};
    const now = new Date();
    const period = now.toISOString().slice(0, 7);

    // ── 1. Gather raw ledger data in parallel ─────────────────────────────────
    const [accounts, invoices, bills] = await Promise.all([
      this.prisma.account.findMany({
        where,
        include: { ledgerEntries: { select: { debit: true, credit: true } } },
      }),
      this.prisma.invoice.findMany({
        where: { ...where, status: { notIn: ['CANCELLED', 'DRAFT'] } },
        select: { totalAmount: true, amountPaid: true, dueDate: true, date: true, status: true, createdAt: true },
      }),
      this.prisma.bill.findMany({
        where: { ...where, status: { not: 'CANCELLED' } },
        select: { total: true, status: true },
      }),
    ]);

    // ── 2. Balance sheet aggregation ──────────────────────────────────────────
    const bal = (accs: typeof accounts, type: string, normalDebit: boolean) => {
      const filtered = accs.filter(a => a.type === type);
      return filtered.reduce((sum, a) => {
        const d = a.ledgerEntries.reduce((s, le) => s + Number(le.debit  ?? 0), 0);
        const c = a.ledgerEntries.reduce((s, le) => s + Number(le.credit ?? 0), 0);
        return sum + (normalDebit ? d - c : c - d);
      }, 0);
    };

    const totalAssets      = bal(accounts, 'ASSET', true);
    const totalLiabilities = bal(accounts, 'LIABILITY', false);
    const totalRevenue     = bal(accounts, 'REVENUE', false) + bal(accounts, 'INCOME', false);
    const totalExpenses    = bal(accounts, 'EXPENSE', true);
    const grossProfit      = totalRevenue - totalExpenses;
    const ebitda           = grossProfit; // simplified; depreciation not separated

    // Current vs non-current split (heuristic: code < 2000 = current asset/liability)
    const currentAssets      = accounts.filter(a => a.type === 'ASSET'      && a.code < '2000').reduce((s, a) => s + a.ledgerEntries.reduce((x, le) => x + Number(le.debit ?? 0) - Number(le.credit ?? 0), 0), 0);
    const currentLiabilities = accounts.filter(a => a.type === 'LIABILITY'  && a.code < '3000').reduce((s, a) => s + a.ledgerEntries.reduce((x, le) => x + Number(le.credit ?? 0) - Number(le.debit ?? 0), 0), 0);

    // Cash = accounts with 'cash' or 'bank' in name
    const cashAccounts = accounts.filter(a => a.type === 'ASSET' && /cash|bank/i.test(a.name));
    const cash = cashAccounts.reduce((s, a) => s + a.ledgerEntries.reduce((x, le) => x + Number(le.debit ?? 0) - Number(le.credit ?? 0), 0), 0);

    // AR = sum of unpaid invoice amounts
    const receivables = invoices
      .filter(i => i.status !== 'PAID')
      .reduce((s, i) => s + Math.max(0, Number(i.totalAmount) - Number(i.amountPaid ?? 0)), 0);

    // ── 3. KPI calculations ───────────────────────────────────────────────────

    // Avoid division by zero throughout
    const safe = (n: number, d: number, fallback = 0) => d === 0 ? fallback : n / d;

    const currentRatio = safe(currentAssets, currentLiabilities);
    const quickRatio   = safe(cash + receivables, currentLiabilities);
    const grossMarginPct = safe(grossProfit, totalRevenue) * 100;

    // DSO: (AR ÷ credit sales) × days in period — use 30 days for monthly
    const daysInPeriod = 30;
    const monthlyRevenue = totalRevenue / 12; // annualised → monthly approximation
    const dso = safe(receivables, monthlyRevenue) * daysInPeriod;

    // Operating cash flow approximation: net income + non-cash adjustments
    // (simplified: net income ± change in AR, AP)
    const apBalance = bills
      .filter(b => b.status !== 'PAID')
      .reduce((s, b) => s + Number(b.total), 0);
    const operatingCashFlow = grossProfit - (receivables - apBalance);

    // Cash Conversion Ratio: OCF ÷ EBITDA
    const cashConversionRatio = safe(operatingCashFlow, ebitda);

    // Rule of 40: YoY revenue growth % + EBITDA margin %
    // Without prior-period data, we use 0% growth as a conservative fallback
    const ebitdaMarginPct  = safe(ebitda, totalRevenue) * 100;
    const ruleOf40 = 0 + ebitdaMarginPct; // 0 = conservative growth assumption

    // Monthly burn = max(0, monthly expenses - monthly revenue)
    const monthlyExpenses = totalExpenses / 12;
    const avgMonthlyBurn  = Math.max(0, monthlyExpenses - monthlyRevenue);
    const cashRunwayMonths = safe(Math.max(0, cash), avgMonthlyBurn);

    // ── 4. Status thresholds ──────────────────────────────────────────────────

    type KpiDef = { label: string; value: number; fmt: (v: number) => string; pillar: FinancialKpi['pillar']; criticalBelow: number; healthyAbove: number; higherIsBetter: boolean; weight: number };

    const kpiDefs: KpiDef[] = [
      { label: 'Current Ratio',         value: currentRatio,          fmt: v => `${v.toFixed(2)}x`, pillar: 'LIQUIDITY',      criticalBelow: 1.0,  healthyAbove: 1.5,   higherIsBetter: true,  weight: 20 },
      { label: 'Quick Ratio',           value: quickRatio,            fmt: v => `${v.toFixed(2)}x`, pillar: 'LIQUIDITY',      criticalBelow: 0.8,  healthyAbove: 1.2,   higherIsBetter: true,  weight: 15 },
      { label: 'Gross Margin',          value: grossMarginPct,        fmt: v => `${v.toFixed(1)}%`, pillar: 'PROFITABILITY',  criticalBelow: 55,   healthyAbove: 70,    higherIsBetter: true,  weight: 20 },
      { label: 'Days Sales Outstanding',value: dso,                   fmt: v => `${Math.round(v)} d`, pillar: 'EFFICIENCY',  criticalBelow: -55,  healthyAbove: -35,   higherIsBetter: false, weight: 15 },
      { label: 'Cash Conversion Ratio', value: cashConversionRatio,   fmt: v => `${(v*100).toFixed(0)}%`, pillar: 'CASH_FLOW', criticalBelow: 0.60, healthyAbove: 0.85, higherIsBetter: true, weight: 15 },
      { label: 'Rule of 40',            value: ruleOf40,              fmt: v => `${v.toFixed(1)}%`, pillar: 'GROWTH',        criticalBelow: 25,   healthyAbove: 40,    higherIsBetter: true,  weight: 15 },
    ];

    // For DSO the comparison is inverted — lower is better, so negate the value
    function kpiStatus(def: KpiDef): FinancialHealthStatus {
      const v = def.higherIsBetter ? def.value : -def.value;
      const crit = def.higherIsBetter ? def.criticalBelow : def.criticalBelow; // already negated in def
      const hlth = def.higherIsBetter ? def.healthyAbove : def.healthyAbove;
      if (v < crit) return 'CRITICAL';
      if (v < hlth) return 'WATCHLIST';
      return 'HEALTHY';
    }

    const kpis: FinancialKpi[] = kpiDefs.map(def => ({
      label:              def.label,
      value:              Math.round(def.value * 10000) / 10000,
      formatted:          def.fmt(def.value),
      status:             kpiStatus(def),
      pillar:             def.pillar,
      thresholdCritical:  def.criticalBelow,
      thresholdHealthy:   def.healthyAbove,
      higherIsBetter:     def.higherIsBetter,
    }));

    // ── 5. Composite score (weighted average) ─────────────────────────────────

    const totalWeight = kpiDefs.reduce((s, d) => s + d.weight, 0);
    const weightedScore = kpiDefs.reduce((sum, def) => {
      const kpi = kpis.find(k => k.label === def.label)!;
      const kpiScore = kpi.status === 'HEALTHY' ? 100 : kpi.status === 'WATCHLIST' ? 55 : 20;
      return sum + (kpiScore * def.weight / totalWeight);
    }, 0);

    const overall = Math.round(weightedScore);
    const grade: FinancialHealthScore['grade'] =
      overall >= 90 ? 'A' : overall >= 75 ? 'B' : overall >= 55 ? 'C' : overall >= 40 ? 'D' : 'F';

    const statusCounts = kpis.reduce((acc, k) => { acc[k.status] = (acc[k.status] ?? 0) + 1; return acc; }, {} as Record<string, number>);
    const overallStatus: FinancialHealthStatus =
      (statusCounts['CRITICAL'] ?? 0) >= 2 ? 'CRITICAL' :
      (statusCounts['WATCHLIST'] ?? 0) >= 2 || (statusCounts['CRITICAL'] ?? 0) >= 1 ? 'WATCHLIST' :
      'HEALTHY';

    // ── 6. Top risks and actions ──────────────────────────────────────────────

    const problemKpis = kpis.filter(k => k.status !== 'HEALTHY').sort((a, b) => (a.status === 'CRITICAL' ? -1 : 1) - (b.status === 'CRITICAL' ? -1 : 1));
    const topRisks = problemKpis.slice(0, 3).map(k => `${k.label} is ${k.status.toLowerCase()} (${k.formatted})`);

    const immediateActions: string[] = [];
    if (kpis.find(k => k.label === 'Current Ratio')?.status !== 'HEALTHY')
      immediateActions.push('Review short-term liabilities — consider extending payment terms or drawing on credit facilities.');
    if (kpis.find(k => k.label === 'Days Sales Outstanding')?.status !== 'HEALTHY')
      immediateActions.push('Accelerate AR collections — issue statements to customers with balances > 30 days.');
    if (kpis.find(k => k.label === 'Gross Margin')?.status !== 'HEALTHY')
      immediateActions.push('Analyse COGS structure — identify cost drivers reducing margin below 70% target.');
    if (kpis.find(k => k.label === 'Cash Conversion Ratio')?.status !== 'HEALTHY')
      immediateActions.push('Investigate gap between net income and operating cash flow — flag AR > 60 days and capitalised CapEx.');

    const result: FinancialHealthScore = {
      overall,
      grade,
      status: overallStatus,
      kpis,
      period,
      currency: 'ETB',
      topRisks,
      immediateActions: immediateActions.slice(0, 3),
      inputs: {
        currentAssets:        Math.round(currentAssets * 100) / 100,
        currentLiabilities:   Math.round(currentLiabilities * 100) / 100,
        cash:                 Math.round(cash * 100) / 100,
        receivables:          Math.round(receivables * 100) / 100,
        totalRevenue:         Math.round(totalRevenue * 100) / 100,
        totalExpenses:        Math.round(totalExpenses * 100) / 100,
        grossProfit:          Math.round(grossProfit * 100) / 100,
        operatingCashFlow:    Math.round(operatingCashFlow * 100) / 100,
        ebitda:               Math.round(ebitda * 100) / 100,
        unrestricted_cash:    Math.round(cash * 100) / 100,
        avgMonthlyBurn:       Math.round(avgMonthlyBurn * 100) / 100,
        yoyRevenueGrowthPct:  0,
        ebitdaMarginPct:      Math.round(ebitdaMarginPct * 100) / 100,
      },
      generatedAt: now.toISOString(),
    };

    return { success: true, data: result };
  }

  // ── IFRS 9 ECL provision matrix ────────────────────────────────────────────

  /**
   * GET /ovds/reports/ecl?companyId=&date=
   *
   * Computes an IFRS 9 Expected Credit Loss provision matrix from live AR
   * aging data using the simplified approach (IFRS 9 §5.5.15).
   *
   * Returns:
   *   - Per-bucket ECL lines with Stage 1/2/3 classification (IFRS 7.35H)
   *   - Total provision, tax-deductible vs non-deductible split
   *   - IAS 12 DTA on non-deductible provisions (30% Ethiopian BIT rate)
   *   - Stage summary for disclosure notes
   *   - Suggested Adjusting Journal Entry (AJE)
   */
  @Get('reports/ecl')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'OVDS')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'IFRS 9 ECL provision matrix (simplified approach)' })
  async getEclProvisionMatrix(
    @Query('companyId') companyId?: string,
    @Query('date')      asOfDate?: string,
    @Request() req?: any,
  ) {
    const cid = companyId ?? req?.user?.companyId ?? undefined;
    const asOf = asOfDate ?? new Date().toISOString().slice(0, 10);
    const now = new Date();

    // Pull overdue invoices with remaining balances
    const invoices = await this.prisma.invoice.findMany({
      where: {
        ...(cid ? { companyId: cid } : {}),
        status: { notIn: ['PAID', 'CANCELLED', 'DRAFT'] },
      },
      select: {
        id: true,
        customerId: true,
        totalAmount: true,
        amountPaid: true,
        dueDate: true,
        status: true,
      },
    });

    const receivables: EclReceivableLine[] = invoices.map(inv => {
      const outstanding = Math.max(0, Number(inv.totalAmount) - Number(inv.amountPaid ?? 0));
      const daysOverdue = inv.dueDate
        ? Math.max(0, Math.floor((now.getTime() - new Date(inv.dueDate).getTime()) / 86_400_000))
        : 0;
      return {
        id:                 inv.id,
        customerId:         inv.customerId ?? undefined,
        outstandingBalance: outstanding,
        daysOverdue,
        isLegallyExhausted: false,
      };
    }).filter(r => r.outstandingBalance > 0);

    const matrix = computeEclProvisionMatrix(receivables, {
      companyId: cid ?? 'default',
      asOf,
    });

    const stageSummary   = summariseEclByStage(matrix);
    const journalEntry   = buildEclJournalEntry(matrix);

    return {
      success: true,
      data: {
        ...matrix,
        stageSummary,
        journalEntry,
        ifrsReference: 'IFRS 9 §5.5; IAS 12 §24; IFRS 7.35H',
        approach: 'Simplified (lifetime ECL for all trade receivables)',
      },
    };
  }
}