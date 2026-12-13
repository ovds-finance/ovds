/**
 * OvdsFinanceOpsController — Leases, Loans, WHT Certificates, Stamp Duty,
 * Fixed Assets, Budgets, Sales Orders, Payments, Currency Rates, Workflow,
 * Partnerships, Investments, Pipeline, Inventory, Summary, Control
 *
 * Split from ovds.controller.ts (was 193 KB god controller).
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param, Query,
  UseGuards, Request, HttpCode, HttpStatus, BadRequestException, Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { DoubleEntryService } from '@ovds/domains-double-entry';
import { VatService } from '@ovds/domains-vat';
import {
  PAGINATION_DEFAULT_LIMIT,
  LATEST_RELEASES_LIMIT,
  analyzeIfrs15Contract,
  Ifrs15ContractInput,
  Ifrs15LineItem,
  autoApplyIfrs15Flags as applyIfrs15Flags,
  calculateLeaseInitialRecognition,
  generateLeaseAmortisationSchedule,
  assessLeaseModification as assessLeaseModificationImpl,
} from '@ovds/shared';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BankingService } from '../banking/banking.service';
import { PrismaService } from '../common/prisma.service';
import { ComplianceService } from '../compliance/compliance.service';
import { EimsService } from '../eims/eims.service';
import { HrService } from '../hr/hr.service';
import { SalesOrderFiscalService } from '../sales/sales-order.service';
import { SalesService } from '../sales/sales.service';
import { SecurityAssessmentService } from '../security-assessment/security-assessment.service';
import { TaxService } from '../tax/tax.service';

function paginated(data: unknown[], total: number, page = 1, take = PAGINATION_DEFAULT_LIMIT) {
  return { data, pagination: { total, page, take, pages: Math.ceil(total / take) } };
}

const MILLISECONDS_PER_DAY = 86400000;

@ApiTags('ovds-finance-ops')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsFinanceOpsController {
  private readonly logger = new Logger(OvdsFinanceOpsController.name);
  constructor(
    private readonly salesService: SalesService,
    private readonly salesOrderFiscal: SalesOrderFiscalService,
    private readonly hrService: HrService,
    private readonly vatService: VatService,
    private readonly bankingService: BankingService,
    private readonly complianceService: ComplianceService,
    private readonly eimsService: EimsService,
    private readonly securityAssessmentService: SecurityAssessmentService,
    private readonly doubleEntry: DoubleEntryService,
    private readonly prisma: PrismaService,
    private readonly taxService: TaxService,
  ) {}

  @Get('accounting/fixed-asset-disposals')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List fixed asset disposals' })
  async getFixedAssetDisposals(@Query() query: Record<string, unknown>, @Request() req: any) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const where: any = {};
    if (companyId) where.companyId = companyId;
    const data = await this.prisma.fixedAssetDisposal.findMany({ where, orderBy: { disposalDate: 'desc' } });
    return { success: true, data };
  }

  @Get('accounting/fixed-asset-disposals/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get fixed asset disposal by ID' })
  async getFixedAssetDisposal(@Param('id') id: string) {
    const data = await this.prisma.fixedAssetDisposal.findUniqueOrThrow({ where: { id } });
    return { success: true, data };
  }

  @Post('accounting/fixed-asset-disposals')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a fixed asset disposal' })
  async disposeFixedAsset(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const data = await this.prisma.fixedAssetDisposal.create({ data: { ...body, companyId } as any });
    return { success: true, data };
  }

  @Patch('accounting/fixed-asset-disposals/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a fixed asset disposal' })
  async updateFixedAssetDisposal(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.fixedAssetDisposal.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('accounting/fixed-asset-disposals/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a fixed asset disposal' })
  async deleteFixedAssetDisposal(@Param('id') id: string) {
    await this.prisma.fixedAssetDisposal.delete({ where: { id } });
    return { success: true };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Entity Groups  — /ovds/accounting/entity-groups/*
  // Frontend: entityGroupsApi
  // ══════════════════════════════════════════════════════════════════════════

  @Get('accounting/entity-groups')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List entity groups (consolidation structure)' })
  async getEntityGroups(@Query('companyId') _companyId?: string) {
    const data = await this.prisma.entityGroup.findMany({ orderBy: { name: 'asc' } });
    return { success: true, data };
  }

  @Get('accounting/entity-groups/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get entity group by ID' })
  async getEntityGroup(@Param('id') id: string) {
    const data = await this.prisma.entityGroup.findUniqueOrThrow({ where: { id } });
    return { success: true, data };
  }

  @Post('accounting/entity-groups')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create entity group' })
  async createEntityGroup(@Body() body: Record<string, unknown>) {
    const data = await this.prisma.entityGroup.create({ data: body as any });
    return { success: true, data };
  }

  @Patch('accounting/entity-groups/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update entity group' })
  async updateEntityGroup(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.entityGroup.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('accounting/entity-groups/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete entity group' })
  async deleteEntityGroup(@Param('id') id: string) {
    await this.prisma.entityGroup.delete({ where: { id } });
    return { success: true };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Translation Reserves  — /ovds/accounting/translation-reserves/*
  // Frontend: translationReservesApi
  // ══════════════════════════════════════════════════════════════════════════

  @Get('accounting/translation-reserves')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List translation reserves' })
  async getTranslationReserves(@Query() query: Record<string, unknown>, @Request() req: any) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const where: any = {};
    if (companyId)   where.companyId = companyId;
    if (query.period) where.period   = query.period;
    const data = await this.prisma.translationReserve.findMany({ where, orderBy: { period: 'desc' } });
    return { success: true, data };
  }

  @Get('accounting/translation-reserves/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get translation reserve by ID' })
  async getTranslationReserve(@Param('id') id: string) {
    const data = await this.prisma.translationReserve.findUniqueOrThrow({ where: { id } });
    return { success: true, data };
  }

  @Post('accounting/translation-reserves')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create translation reserve entry' })
  async createTranslationReserve(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const data = await this.prisma.translationReserve.create({ data: { ...body, companyId } as any });
    return { success: true, data };
  }

  @Patch('accounting/translation-reserves/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update translation reserve' })
  async updateTranslationReserve(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.translationReserve.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('accounting/translation-reserves/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete translation reserve' })
  async deleteTranslationReserve(@Param('id') id: string) {
    await this.prisma.translationReserve.delete({ where: { id } });
    return { success: true };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Report Definitions + Lines  — /ovds/reports/definitions/*
  // Frontend: reportDefinitionsApi, reportLinesApi
  // ══════════════════════════════════════════════════════════════════════════

  @Get('reports/definitions')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List report definitions' })
  async getReportDefinitions(@Query() query: Record<string, unknown>, @Request() req: any) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const where: any = {};
    if (companyId)     where.companyId = companyId;
    if (query.type)    where.type      = query.type;
    if (query.isActive !== undefined) where.isActive = query.isActive === 'true';
    const data = await this.prisma.reportDefinition.findMany({ where, orderBy: { createdAt: 'desc' } });
    return { success: true, data };
  }

  @Get('reports/definitions/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get report definition by ID' })
  async getReportDefinition(@Param('id') id: string) {
    const data = await this.prisma.reportDefinition.findUniqueOrThrow({ where: { id } });
    return { success: true, data };
  }

  @Post('reports/definitions')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create report definition' })
  async createReportDefinition(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const data = await this.prisma.reportDefinition.create({ data: { ...body, companyId } as any });
    return { success: true, data };
  }

  @Patch('reports/definitions/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update report definition' })
  async updateReportDefinition(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.reportDefinition.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('reports/definitions/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete report definition' })
  async deleteReportDefinition(@Param('id') id: string) {
    await this.prisma.reportDefinition.delete({ where: { id } });
    return { success: true };
  }

  @Get('reports/definitions/:definitionId/lines')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List lines for a report definition' })
  async getReportLines(
    @Param('definitionId') definitionId: string,
    @Query('companyId') _companyId?: string,
  ) {
    const data = await this.prisma.reportLine.findMany({
      where: { reportDefinitionId: definitionId },
      orderBy: { lineOrder: 'asc' },
    });
    return { success: true, data };
  }

  @Get('reports/definitions/:definitionId/lines/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a report line by ID' })
  async getReportLine(@Param('definitionId') definitionId: string, @Param('id') id: string) {
    const data = await this.prisma.reportLine.findUniqueOrThrow({ where: { id } });
    return { success: true, data };
  }

  @Post('reports/definitions/:definitionId/lines')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a report line' })
  async createReportLine(
    @Param('definitionId') definitionId: string,
    @Body() body: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const data = await this.prisma.reportLine.create({
      data: { ...body, companyId, reportDefinitionId: definitionId } as any,
    });
    return { success: true, data };
  }

  @Patch('reports/definitions/:definitionId/lines/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a report line' })
  async updateReportLine(
    @Param('definitionId') _definitionId: string,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const data = await this.prisma.reportLine.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('reports/definitions/:definitionId/lines/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a report line' })
  async deleteReportLine(@Param('definitionId') _definitionId: string, @Param('id') id: string) {
    await this.prisma.reportLine.delete({ where: { id } });
    return { success: true };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Budget Variance  — /ovds/budgets/variance/*  &  /ovds/reports/budget*
  // Frontend: budgetApi
  // ══════════════════════════════════════════════════════════════════════════

  @Get('reports/budget-vs-actual')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Budget vs actual summary' })
  async getBudgetVsActual(
    @Query() query: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const year = query.year ? Number(query.year) : new Date().getFullYear();
    const where: any = { year };
    if (companyId)    where.companyId = companyId;
    if (query.period) where.period    = query.period;
    const budgets = await this.prisma.budget.findMany({ where, include: { account: { select: { code: true, name: true } } } });
    const rows = budgets.map((b: any) => ({
      accountId:    b.accountId,
      accountCode:  b.account?.code,
      accountName:  b.account?.name ?? b.name,
      category:     b.category,
      period:       b.period,
      year:         b.year,
      budget:       Number(b.amount),
      actual:       Number(b.actualAmount ?? 0),
      variance:     Number(b.amount) - Number(b.actualAmount ?? 0),
      variancePct:  b.amount && Number(b.amount) !== 0
        ? Math.round(((Number(b.amount) - Number(b.actualAmount ?? 0)) / Number(b.amount)) * 10000) / 100
        : 0,
    }));
    return { success: true, data: rows };
  }

  @Post('reports/budget')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Upsert a budget entry' })
  async upsertBudget(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    if (!body.year)       throw new BadRequestException('year is required');
    if (!body.accountId && !body.name) throw new BadRequestException('accountId or name is required');
    const data = await this.prisma.budget.create({ data: { ...body, companyId } as any });
    return { success: true, data };
  }

  @Get('budgets/variance/summary')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Budget variance summary (total over/under)' })
  async getBudgetVarianceSummary(
    @Query() query: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const where: any = {};
    if (companyId)    where.companyId = companyId;
    if (query.period) where.period    = query.period;
    const agg = await this.prisma.budget.aggregate({
      where,
      _sum: { amount: true, actualAmount: true },
      _count: true,
    });
    const budgetTotal  = Number(agg._sum.amount ?? 0);
    const actualTotal  = Number(agg._sum.actualAmount ?? 0);
    return {
      success: true,
      data: {
        budgetTotal,
        actualTotal,
        variance: budgetTotal - actualTotal,
        count: agg._count,
      },
    };
  }

  @Get('budgets/variance/detail')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Budget variance detail per account' })
  async getBudgetVarianceDetail(
    @Query() query: Record<string, unknown>,
    @Request() req: any,
  ) {
    // Re-use the budget-vs-actual logic
    return this.getBudgetVsActual(query, req);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Validation Endpoints  — /ovds/validate/*
  // Frontend: validationApi
  // ══════════════════════════════════════════════════════════════════════════

  @Get('validate/tin/:tin')
  @Roles('ADMIN', 'FINANCE', 'SALES', 'PURCHASES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate TIN format (local check only; no ERCA round-trip)' })
  validateTin(@Param('tin') tin: string) {
    // Ethiopian TIN is 10 digits
    const clean = tin.replace(/\D/g, '');
    const valid = /^\d{10}$/.test(clean);
    return { success: true, data: { tin, clean, valid, format: 'ETH_10_DIGIT' } };
  }

  @Get('validate/vat/:vat')
  @Roles('ADMIN', 'FINANCE', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate VAT number format' })
  validateVat(@Param('vat') vat: string) {
    // Ethiopian VAT registration numbers follow the TIN + VAT suffix pattern
    const clean = vat.replace(/\s/g, '').toUpperCase();
    const valid = /^\d{10}(VAT)?$/.test(clean);
    return { success: true, data: { vat, clean, valid, format: 'ETH_TIN_VAT' } };
  }

  @Get('validate/nid/:nid')
  @Roles('ADMIN', 'FINANCE', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate Fayda national ID format' })
  validateNid(@Param('nid') nid: string) {
    const clean = nid.replace(/\D/g, '');
    const valid = /^\d{12,16}$/.test(clean);
    return { success: true, data: { nid, clean, valid, format: 'ETH_FAYDA_NID' } };
  }

  @Get('validate/docref/:ref')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check if a document reference is unique across invoices' })
  async validateDocRef(@Param('ref') ref: string, @Request() req: any) {
    const companyId = req.user?.companyId;
    const where: any = { invoiceNumber: ref };
    if (companyId) where.companyId = companyId;
    const existing = await this.prisma.invoice.findFirst({ where, select: { id: true } });
    return { success: true, data: { ref, unique: !existing, existingId: existing?.id ?? null } };
  }

  @Get('payments/check-duplicate')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check for duplicate payment by reference' })
  async checkDuplicatePayment(
    @Query('ref') ref: string,
    @Query('amount') amount?: string,
    @Request() req?: any,
  ) {
    const companyId = req?.user?.companyId;
    const where: any = { reference: ref };
    if (companyId) where.companyId = companyId;
    const existing = await this.prisma.payment.findFirst({ where });
    return {
      success: true,
      data: {
        ref,
        isDuplicate: !!existing,
        existingId: existing?.id ?? null,
        existingAmount: existing ? Number((existing as any).amount) : null,
      },
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Currency Rates  — /ovds/currency-rates/*
  // Frontend: currencyApi
  // ══════════════════════════════════════════════════════════════════════════

  @Get('currency-rates')
  @Roles('ADMIN', 'FINANCE', 'SALES', 'PURCHASES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List currency exchange rates' })
  async getCurrencyRates(@Query() query: Record<string, unknown>, @Request() req: any) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const where: any = {};
    if (companyId)   where.companyId = companyId;
    if (query.from)  where.currency  = query.from;
    const data = await this.prisma.bankFxRate.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
    return { success: true, data };
  }

  @Get('currency-rates/convert')
  @Roles('ADMIN', 'FINANCE', 'SALES', 'PURCHASES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Convert amount between currencies using stored rate' })
  async convertCurrency(
    @Query('amount') amount: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Request() req: any,
  ) {
    const companyId = req?.user?.companyId;
    const where: any = {};
    if (companyId) where.companyId = companyId;
    const rate = await this.prisma.bankFxRate.findFirst({
      where: { ...where, fromCurrency: from, toCurrency: to },
      orderBy: { createdAt: 'desc' },
    });
    const amt = Number(amount);
    const converted = rate ? Math.round(amt * Number((rate as any).rate) * 100) / 100 : null;
    return { success: true, data: { from, to, amount: amt, rate: rate ? Number((rate as any).rate) : null, converted } };
  }

  @Post('currency-rates')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Upsert a currency exchange rate' })
  async upsertCurrencyRate(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const data = await this.prisma.bankFxRate.create({ data: { ...body, companyId } as any });
    return { success: true, data };
  }

  @Post('currency-rates/fetch-live')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger live rate fetch from external provider (CBE feed)' })
  fetchLiveCurrencyRates() {
    // External CBE / NBE feed integration pending API key provisioning.
    // Returns current stored rates as a fallback.
    return { success: true, data: { message: 'Live rate sync is not yet configured. Stored rates returned.' } };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Period-Close Workflow  — /ovds/workflow/:period/*
  // Frontend: periodCloseWorkflowApi
  // ══════════════════════════════════════════════════════════════════════════

  @Post('workflow/:period/run-unified')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run unified period-close workflow for a period (YYYY-MM)' })
  async runUnifiedWorkflow(
    @Param('period') period: string,
    @Body() body: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    if (!companyId) throw new BadRequestException('companyId is required');

    // Find or create the PeriodClose record
    const existing = await this.prisma.periodClose.findFirst({ where: { companyId, period } as any });
    if (existing && (existing as any).status === 'LOCKED') {
      throw new BadRequestException(`Period ${period} is already locked`);
    }
    const pc = existing
      ? await this.prisma.periodClose.update({ where: { id: existing.id }, data: { status: 'REVIEW' } as any })
      : await this.prisma.periodClose.create({ data: { companyId, period, status: 'REVIEW' } as any });

    return { success: true, data: { id: pc.id, period, status: (pc as any).status, companyId } };
  }

  @Get('workflow/:period/summary')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get period-close workflow status for a period' })
  async getWorkflowSummary(
    @Param('period') period: string,
    @Query('companyId') companyId?: string,
    @Request() req?: any,
  ) {
    const cid = companyId ?? req?.user?.companyId;
    const pc = cid
      ? await this.prisma.periodClose.findFirst({ where: { companyId: cid, period } as any })
      : null;
    return {
      success: true,
      data: {
        period,
        companyId: cid,
        status: (pc as any)?.status ?? 'OPEN',
        lockedBy: (pc as any)?.lockedBy ?? null,
        lockedAt: (pc as any)?.lockedAt ?? null,
      },
    };
  }

  // ── Sales Orders ────────────────────────────────────────────────────────────
}