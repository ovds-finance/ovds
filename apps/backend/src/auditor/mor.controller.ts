import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { FraudAlertStatus } from '@ovds/database';
import { NetworkZone, Zone, ZoneIsolationGuard } from '@ovds/shared-domains-infra';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';
import { RealtimeGateway } from '../notifications/realtime.gateway';

import { FraudDetectionService } from './fraud-detection.service';

type DeclarationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'DISPUTED' | 'FULLY_PAID';

const ALLOWED_STATUSES: DeclarationStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'DISPUTED',
  'FULLY_PAID',
];

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/** Mirrors the Prisma `FraudAlertStatus` enum — any other value is rejected. */
const ALLOWED_ALERT_STATUSES: FraudAlertStatus[] = [
  'SUSPECTED',
  'UNDER_INVESTIGATION',
  'CLEARED',
  'CONFIRMED',
];

/** Shared risk-score heuristic — used by dashboard, declarations, and trends. */
function calcRiskScore(outputVat: number, inputVat: number, netVat: number): number {
  const inputRatio = outputVat > 0 ? inputVat / outputVat : 0;
  let score = inputRatio > 0.8 ? 60 : inputRatio < 0.1 ? 20 : 35;
  if (netVat > 0 && netVat % 1000 === 0) score = Math.min(score + 15, 100);
  if (netVat > 500_000)                  score = Math.min(score + 20, 100);
  return score;
}

/** Format a taxPeriod string (YYYY-MM or YYYY-MM-DD) into "Mon YYYY". */
function formatPeriod(taxPeriod: string | null): string {
  if (!taxPeriod) return '';
  const [year, month] = taxPeriod.split('-').map(Number);
  const label = month ? (MONTH_NAMES[month - 1] ?? '') : '';
  return `${label} ${year ?? ''}`.trim();
}

@ApiTags('MoR Officer Portal')
@ApiBearerAuth()
@Controller('mor')
@UseGuards(JwtAuthGuard, RolesGuard, ZoneIsolationGuard)
@Zone(NetworkZone.MOR)
@Roles('MOR_COLLECTOR', 'SUPERADMIN', 'SPURADMIN', 'EXTERNAL_AUDITOR', 'COMPLIANCE')
export class MorController {
  private readonly logger = new Logger(MorController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fraud: FraudDetectionService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ─── Dashboard metrics ──────────────────────────────────────────────────────

  @Get('dashboard')
  @ApiOperation({ summary: 'MoR officer overview dashboard metrics' })
  @ApiResponse({ status: 200, description: 'Dashboard aggregates' })
  async getDashboard() {
    const [
      taxpayerCount,
      submissionCount,
      submittedCount,
      underReviewCount,
      approvedCount,
      disputedCount,
      fullyPaidCount,
      paidDeclarations,
      recentDeclarations,
    ] = await this.prisma.$transaction([
      this.prisma.company.count(),
      this.prisma.vatDeclaration.count(),
      this.prisma.vatDeclaration.count({ where: { status: 'SUBMITTED' } }),
      this.prisma.vatDeclaration.count({ where: { status: 'UNDER_REVIEW' } }),
      this.prisma.vatDeclaration.count({ where: { status: 'APPROVED' } }),
      this.prisma.vatDeclaration.count({ where: { status: 'DISPUTED' } }),
      this.prisma.vatDeclaration.count({ where: { status: 'FULLY_PAID' } }),
      this.prisma.vatDeclaration.findMany({
        where: { status: 'FULLY_PAID' },
        select: { netVatPayable: true },
      }),
      // 10 most recently submitted declarations with company info
      this.prisma.vatDeclaration.findMany({
        where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'DISPUTED', 'FULLY_PAID'] } },
        orderBy: { submittedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          assessmentNumber: true,
          netVatPayable: true,
          totalVatDue: true,
          totalVatDeductible: true,
          status: true,
          submittedAt: true,
          taxPeriod: true,
          company: { select: { id: true, tin: true, name: true } },
        },
      }),
    ]);

    const pendingReview = (submittedCount as number) + (underReviewCount as number);

    const totalTaxCollected = (paidDeclarations as unknown as Array<{ netVatPayable: number | string }>)
      .reduce((sum, d) => sum + Number(d.netVatPayable ?? 0), 0);

    type RawDecl = {
      id: string; assessmentNumber: string | null; netVatPayable: any;
      totalVatDue: any; totalVatDeductible: any; status: string;
      submittedAt: Date | null; taxPeriod: string | null;
      company: { id: string; tin: string | null; name: string } | null;
    };

    const enrichedRecent = (recentDeclarations as unknown as RawDecl[]).map((d) => {
      const outputVat = Number(d.totalVatDue ?? 0);
      const inputVat  = Number(d.totalVatDeductible ?? 0);
      const netVat    = Number(d.netVatPayable ?? 0);
      return {
        id: d.id,
        assessmentNumber: d.assessmentNumber ?? `ASMT-${d.id.slice(0, 8).toUpperCase()}`,
        taxpayerName: d.company?.name ?? 'Unknown',
        taxpayerTin: d.company?.tin ?? '—',
        taxpayerCompanyId: d.company?.id ?? '',
        filingPeriod: formatPeriod(d.taxPeriod),
        netVatPayable: netVat,
        status: d.status,
        riskScore: calcRiskScore(outputVat, inputVat, netVat),
        submittedAt: d.submittedAt,
      };
    });

    const statusBreakdown = {
      submitted:   submittedCount   as number,
      underReview: underReviewCount as number,
      approved:    approvedCount    as number,
      disputed:    disputedCount    as number,
      fullyPaid:   fullyPaidCount   as number,
    };

    return {
      taxpayerCount,
      submissionCount,
      pendingReview,
      totalTaxCollected,
      approvedCount,
      disputedCount,
      statusBreakdown,
      recentDeclarations: enrichedRecent,
    };
  }

  // ─── Taxpayer list ───────────────────────────────────────────────────────────

  @Get('taxpayers')
  @ApiOperation({ summary: 'List all registered taxpayer companies' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Filter by TIN or name' })
  @ApiResponse({ status: 200, description: 'Paginated taxpayer list' })
  async getTaxpayers(
    @Query('page') page = 1,
    @Query('limit') limit = 50,
    @Query('search') search?: string,
  ) {
    const skip = (Number(page) - 1) * Number(limit);
    const take = Math.min(Number(limit), 200);

    const where: Record<string, any> = {};
    if (search?.trim()) {
      where['OR'] = [
        { tin: { contains: search.trim() } },
        { name: { contains: search.trim() } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          tin: true,
          name: true,
          type: true,
          createdAt: true,
          _count: { select: { vatDeclaration: true } },
        },
      }),
      this.prisma.company.count({ where }),
    ]);

    return {
      data: items.map((c) => ({
        id: c.id,
        tinNumber: c.tin ?? '',
        legalName: c.name,
        tradeName: null,
        type: c.type,
        createdAt: c.createdAt,
        declarationCount: c._count.vatDeclaration,
      })),
      meta: { total, page: Number(page), limit: take, totalPages: Math.ceil(Number(total) / take) },
    };
  }

  // ─── Taxpayer detail ─────────────────────────────────────────────────────────

  @Get('taxpayers/:id')
  @ApiOperation({ summary: 'Get a single taxpayer company profile' })
  @ApiResponse({ status: 200, description: 'Taxpayer profile' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getTaxpayer(@Param('id') id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      select: {
        id: true,
        tin: true,
        name: true,
        type: true,
        currencyCode: true,
        createdAt: true,
      },
    });
    if (!company) throw new NotFoundException(`Taxpayer ${id} not found`);
    return {
      id: company.id,
      tinNumber: company.tin ?? '',
      legalName: company.name,
      tradeName: null,
       type: company.type,
      currencyCode: company.currencyCode,
      createdAt: company.createdAt,
    };
  }

  // ─── Taxpayer journal transactions ───────────────────────────────────────────

  @Get('taxpayers/:id/transactions')
  @ApiOperation({ summary: 'List journal transactions for a taxpayer (for ledger audit)' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Journal transaction list' })
  async getTaxpayerTransactions(
    @Param('id') id: string,
    @Query('limit') limit = 100,
  ) {
    const company = await this.prisma.company.findUnique({ where: { id }, select: { id: true } });
    if (!company) throw new NotFoundException(`Taxpayer ${id} not found`);

    // OVD-003 — Jurisdiction check: only expose ledger data for companies
    // that have an active VAT declaration under MoR review.
    const hasDeclaration = await this.prisma.vatDeclaration.findFirst({
      where: { companyId: id },
      select: { id: true },
    });
    if (!hasDeclaration) {
      throw new NotFoundException(`No VAT declarations found for taxpayer ${id}`);
    }

    const take = Math.min(Number(limit), 500);

    const entries = await this.prisma.journalEntry.findMany({
      where: { companyId: id },
      take,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        entryNumber: true,
        date: true,
        description: true,
        reference: true,
        status: true,
        period: true,
        createdAt: true,
        _count: { select: { journalLine: true } },
      },
    });

    // Shape to match what the ledger-audit page expects
    return entries.map((e) => ({
      id: e.id,
      referenceNumber: e.entryNumber,
      type: e.status,
      narration: e.description,
      createdAt: e.createdAt,
      _count: { entries: e._count.journalLine },
    }));
  }

  // ─── Taxpayer ledger entries ──────────────────────────────────────────────────

  @Get('taxpayers/:id/ledger-entries')
  @ApiOperation({ summary: 'Get ledger entries for a taxpayer, optionally filtered by journal entry' })
  @ApiQuery({ name: 'transactionId', required: false, description: 'Filter by journal entry ID' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Ledger entry list' })
  async getTaxpayerLedgerEntries(
    @Param('id') id: string,
    @Query('transactionId') transactionId?: string,
    @Query('limit') limit = 200,
  ) {
    const company = await this.prisma.company.findUnique({ where: { id }, select: { id: true } });
    if (!company) throw new NotFoundException(`Taxpayer ${id} not found`);

    // OVD-003 — Jurisdiction check: only expose ledger data for companies
    // that have an active VAT declaration under MoR review.
    const hasDeclaration = await this.prisma.vatDeclaration.findFirst({
      where: { companyId: id },
      select: { id: true },
    });
    if (!hasDeclaration) {
      throw new NotFoundException(`No VAT declarations found for taxpayer ${id}`);
    }

    const take = Math.min(Number(limit), 1000);
    const where: Record<string, any> = { companyId: id };
    if (transactionId) where['journalEntryId'] = transactionId;

    const entries = await this.prisma.ledgerEntry.findMany({
      where,
      take,
      orderBy: { journalEntry: { date: 'desc' } },
      include: {
        account: { select: { code: true, name: true } },
        journalEntry: { select: { date: true, description: true } },
      },
    });

    return entries.map((e) => ({
      id: e.id,
      type: e.debit.gt(0) ? 'DEBIT' : 'CREDIT',
      amount: e.debit.gt(0) ? e.debit.toString() : e.credit.toString(),
      vatAmount: '0.00', // VAT amount lives on invoice lines; ledger entries are net
      account: { code: e.account.code, name: e.account.name },
      description: e.journalEntry?.description ?? null,
      createdAt: e.journalEntry?.date?.toISOString() ?? new Date().toISOString(),
    }));
  }

  // ─── VAT Declarations ────────────────────────────────────────────────────────

  @Get('declarations')
  @ApiOperation({ summary: 'List VAT declarations pending auditor review, sorted by risk score' })
  @ApiQuery({ name: 'status', required: false, description: 'Comma-separated statuses to filter by' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Declaration list with risk scores' })
  async getDeclarations(
    @Query('status') statusParam?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 100,
  ) {
    const statuses = statusParam
      ? statusParam.split(',').map((s) => s.trim().toUpperCase())
      : ['SUBMITTED', 'UNDER_REVIEW'];

    const take = Math.min(Number(limit), 500);
    const skip = (Number(page) - 1) * take;

    const declarations = await this.prisma.vatDeclaration.findMany({
      where: { status: { in: statuses } },
      skip,
      take,
      orderBy: { submittedAt: 'asc' },
      select: {
        id: true,
        assessmentNumber: true,
        totalVatDue: true,
        totalVatDeductible: true,
        netVatPayable: true,
        status: true,
        submittedAt: true,
        createdAt: true,
        taxPeriod: true,
        company: {
          select: { id: true, tin: true, name: true },
        },
      },
    });

    if (!declarations || declarations.length === 0) return { data: [] };

    const enriched = declarations.map((d) => {
      const outputVat = Number(d.totalVatDue ?? 0);
      const inputVat  = Number(d.totalVatDeductible ?? 0);
      const netVat    = Number(d.netVatPayable ?? 0);

      return {
        id: d.id,
        assessmentNumber: d.assessmentNumber ?? `ASMT-${d.id.slice(0, 8).toUpperCase()}`,
        taxpayerTin: d.company?.tin ?? '—',
        taxpayerName: d.company?.name ?? 'Unknown',
        taxpayerCompanyId: d.company?.id ?? '',
        filingPeriod: formatPeriod(d.taxPeriod),
        totalOutputVat: outputVat,
        totalInputVat: inputVat,
        netVatPayable: netVat,
        status: d.status as DeclarationStatus,
        riskScore: calcRiskScore(outputVat, inputVat, netVat),
        submittedAt: d.submittedAt ?? d.createdAt,
      };
    });

    return { data: enriched };
  }

  // ─── Single declaration detail ───────────────────────────────────────────────

  @Get('declarations/:id')
  @ApiOperation({ summary: 'Get a single VAT declaration with full detail' })
  @ApiResponse({ status: 200, description: 'Declaration detail' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getDeclaration(@Param('id') id: string) {
    const d = await this.prisma.vatDeclaration.findUnique({
      where: { id },
      select: {
        id: true,
        assessmentNumber: true,
        taxPeriod: true,
        status: true,
        totalVatDue: true,
        totalVatDeductible: true,
        netVatPayable: true,
        submittedAt: true,
        reviewedAt: true,
        auditorNotes: true,
        createdAt: true,
        company: { select: { id: true, tin: true, name: true, type: true } },
      },
    });
    if (!d) throw new NotFoundException(`Declaration ${id} not found`);
    const outputVat = Number(d.totalVatDue ?? 0);
    const inputVat  = Number(d.totalVatDeductible ?? 0);
    const netVat    = Number(d.netVatPayable ?? 0);
    return {
      id: d.id,
      assessmentNumber: d.assessmentNumber ?? `ASMT-${d.id.slice(0, 8).toUpperCase()}`,
      filingPeriod: formatPeriod(d.taxPeriod),
      taxPeriod: d.taxPeriod,
      status: d.status as DeclarationStatus,
      totalOutputVat: outputVat,
      totalInputVat: inputVat,
      netVatPayable: netVat,
      riskScore: calcRiskScore(outputVat, inputVat, netVat),
      submittedAt: d.submittedAt,
      reviewedAt: d.reviewedAt,
      auditorNotes: d.auditorNotes,
      createdAt: d.createdAt,
      company: d.company
        ? { id: d.company.id, tinNumber: d.company.tin ?? '', legalName: d.company.name, type: d.company.type }
        : null,
    };
  }

  // ─── Fraud alerts (paginated, filterable, with tenant name) ─────────────────

  @Get('fraud-alerts')
  @ApiOperation({ summary: 'Paginated fraud alerts with status filter and tenant name' })
  @ApiQuery({ name: 'status', required: false, enum: ALLOWED_ALERT_STATUSES, description: 'Filter by alert status' })
  @ApiQuery({ name: 'page',   required: false, type: Number })
  @ApiQuery({ name: 'limit',  required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Fraud alert list with meta' })
  async getFraudAlerts(
    @Query('status') status?: string,
    @Query('page')   page  = 1,
    @Query('limit')  limit = 50,
  ) {
    const take = Math.min(Number(limit), 100);
    const skip = (Number(page) - 1) * take;

    const statusFilter: FraudAlertStatus | undefined =
      status && (ALLOWED_ALERT_STATUSES as string[]).includes(status)
        ? (status as FraudAlertStatus)
        : undefined;

    const where = statusFilter ? { status: statusFilter } : {};

    const [alerts, total] = await this.prisma.$transaction([
      this.prisma.fraudAlert.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          riskScore: true,
          ruleTriggered: true,
          status: true,
          createdAt: true,
          tenantId: true,
        },
      }),
      this.prisma.fraudAlert.count({ where }),
    ]);

    // Enrich with company name via tenantId
    const tenantIds = [...new Set((alerts as any[]).map((a) => a.tenantId).filter(Boolean))];
    const companies = tenantIds.length
      ? await this.prisma.company.findMany({
          where: { id: { in: tenantIds } },
          select: { id: true, name: true, tin: true },
        })
      : [];
    const companyMap = new Map(companies.map((c) => [c.id, c]));

    const data = (alerts as any[]).map((a) => {
      const company = companyMap.get(a.tenantId);
      return {
        ...a,
        taxpayerName: (company as any)?.name ?? 'Unknown',
        taxpayerTin:  (company as any)?.tin  ?? '—',
        taxpayerCompanyId: a.tenantId ?? '',
      };
    });

    return { data, meta: { total, page: Number(page), limit: take, totalPages: Math.ceil(Number(total) / take) } };
  }

  @Get('dashboard/trends')
  @ApiOperation({ summary: 'Monthly VAT collection trend for the last 6 months' })
  @ApiResponse({ status: 200, description: 'Array of { month, collected, count }' })
  async getDashboardTrends() {
    const now = new Date();
    const months: Array<{ year: number; month: number; label: string }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ year: d.getFullYear(), month: d.getMonth() + 1, label: MONTH_NAMES[d.getMonth()] ?? '' });
    }

    const windowStart = `${months[0].year}-${String(months[0].month).padStart(2, '0')}`;
    const windowEnd   = `${months[months.length - 1].year}-${String(months[months.length - 1].month).padStart(2, '0')}`;

    const paid = await this.prisma.vatDeclaration.findMany({
      where: {
        status: 'FULLY_PAID',
        taxPeriod: { gte: windowStart, lte: `${windowEnd}-31` },
      },
      select: { taxPeriod: true, netVatPayable: true },
    });

    const byPeriod = new Map<string, { collected: number; count: number }>();
    for (const d of paid) {
      const key = d.taxPeriod?.slice(0, 7) ?? '';
      if (!key) continue;
      const prev = byPeriod.get(key) ?? { collected: 0, count: 0 };
      byPeriod.set(key, { collected: prev.collected + Number(d.netVatPayable ?? 0), count: prev.count + 1 });
    }

    return months.map(({ year, month, label }) => {
      const key = `${year}-${String(month).padStart(2, '0')}`;
      const agg = byPeriod.get(key) ?? { collected: 0, count: 0 };
      return { month: label, year, collected: agg.collected, count: agg.count };
    });
  }

  // ─── Taxpayer declarations ────────────────────────────────────────────────────

  @Get('taxpayers/:id/declarations')
  @ApiOperation({ summary: 'List VAT declarations filed by a taxpayer' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Declaration list for the taxpayer' })
  async getTaxpayerDeclarations(
    @Param('id') id: string,
    @Query('limit') limit = 50,
  ) {
    const company = await this.prisma.company.findUnique({ where: { id }, select: { id: true } });
    if (!company) throw new NotFoundException(`Taxpayer ${id} not found`);

    const take = Math.min(Number(limit), 200);

    const declarations = await this.prisma.vatDeclaration.findMany({
      where: { companyId: id },
      orderBy: { submittedAt: 'desc' },
      take,
      select: {
        id: true,
        assessmentNumber: true,
        taxPeriod: true,
        status: true,
        totalVatDue: true,
        totalVatDeductible: true,
        netVatPayable: true,
        submittedAt: true,
        reviewedAt: true,
        auditorNotes: true,
      },
    });

    return declarations.map((d) => ({
      id: d.id,
      assessmentNumber: d.assessmentNumber ?? `ASMT-${d.id.slice(0, 8).toUpperCase()}`,
      filingPeriod: formatPeriod(d.taxPeriod),
      taxPeriod: d.taxPeriod,
      status: d.status,
      totalOutputVat: Number(d.totalVatDue ?? 0),
      totalInputVat: Number(d.totalVatDeductible ?? 0),
      netVatPayable: Number(d.netVatPayable ?? 0),
      submittedAt: d.submittedAt,
      reviewedAt: d.reviewedAt,
      auditorNotes: d.auditorNotes,
    }));
  }

  // ─── Status update ───────────────────────────────────────────────────────────

  @Patch('declarations/:id/status')
  @ApiOperation({ summary: 'Approve or dispute a VAT declaration (auditor action)' })
  @ApiResponse({ status: 200, description: 'Declaration status updated' })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  @ApiResponse({ status: 404, description: 'Declaration not found' })
  async updateDeclarationStatus(
    @Param('id') id: string,
    @Body() body: { status: DeclarationStatus; notes?: string },
  ) {
    if (!body?.status || !ALLOWED_STATUSES.includes(body.status)) {
      throw new BadRequestException(
        `status must be one of: ${ALLOWED_STATUSES.join(', ')}`,
      );
    }

    const declaration = await this.prisma.vatDeclaration.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!declaration) throw new NotFoundException(`Declaration ${id} not found`);

    const actionableStatuses: DeclarationStatus[] = ['SUBMITTED', 'UNDER_REVIEW'];
    if (!actionableStatuses.includes(declaration.status as DeclarationStatus)) {
      throw new BadRequestException(
        `Cannot update a declaration in status "${declaration.status}"`,
      );
    }

    const updated = await this.prisma.vatDeclaration.update({
      where: { id },
      data: {
        status: body.status,
        ...(body.notes ? { auditorNotes: body.notes } : {}),
        reviewedAt: new Date(),
      },
      select: { id: true, status: true, assessmentNumber: true, reviewedAt: true },
    });

    this.logger.log(`Declaration ${id} → ${body.status}${body.notes ? ' (with notes)' : ''}`);

    // Broadcast to all connected MoR officers so their dashboards and lists
    // invalidate in real-time without a manual refresh.
    this.realtime.broadcastToRoom('global', 'declaration:updated', {
      id: updated.id,
      status: updated.status,
      assessmentNumber: updated.assessmentNumber,
    });

    return { success: true, data: updated };
  }

  // ─── Mark declaration fully paid (post-Authority remittance) ────────────────

  @Patch('declarations/:id/mark-paid')
  @ApiOperation({ summary: 'Mark an approved declaration as FULLY_PAID after Authority remittance' })
  @ApiResponse({ status: 200, description: 'Declaration marked as fully paid' })
  @ApiResponse({ status: 400, description: 'Declaration is not in APPROVED status' })
  @ApiResponse({ status: 404, description: 'Declaration not found' })
  async markDeclarationPaid(
    @Param('id') id: string,
    @Body() body: { notes?: string },
  ) {
    const declaration = await this.prisma.vatDeclaration.findUnique({
      where: { id },
      select: { id: true, status: true, assessmentNumber: true },
    });

    if (!declaration) throw new NotFoundException(`Declaration ${id} not found`);

    if (declaration.status !== 'APPROVED') {
      throw new BadRequestException(
        `Only APPROVED declarations can be marked paid. Current status: "${declaration.status}"`,
      );
    }

    const updated = await this.prisma.vatDeclaration.update({
      where: { id },
      data: {
        status: 'FULLY_PAID',
        ...(body?.notes ? { auditorNotes: body.notes } : {}),
        reviewedAt: new Date(),
      },
      select: { id: true, status: true, assessmentNumber: true, reviewedAt: true },
    });

    this.logger.log(`Declaration ${id} marked as FULLY_PAID`);

    this.realtime.broadcastToRoom('global', 'declaration:updated', {
      id: updated.id,
      status: updated.status,
      assessmentNumber: updated.assessmentNumber,
    });

    return { success: true, data: updated };
  }

  // ─── Fraud scan for a taxpayer ───────────────────────────────────────────────

  @Post('taxpayers/:id/fraud-scan')
  @ApiOperation({ summary: 'Run a fraud detection scan on a taxpayer\'s journal transactions' })
  @ApiResponse({ status: 200, description: 'Fraud scan results' })
  @ApiResponse({ status: 404, description: 'Taxpayer not found or no declarations on record' })
  async runTaxpayerFraudScan(@Param('id') id: string) {
    const company = await this.prisma.company.findUnique({ where: { id }, select: { id: true } });
    if (!company) throw new NotFoundException(`Taxpayer ${id} not found`);

    // Require at least one declaration (same jurisdiction check as ledger access)
    const declaration = await this.prisma.vatDeclaration.findFirst({
      where: { companyId: id },
      select: { id: true },
    });
    if (!declaration) {
      throw new NotFoundException(`No VAT declarations found for taxpayer ${id}`);
    }

    // Fetch journal entries to scan
    const entries = await this.prisma.journalEntry.findMany({
      where: { companyId: id },
      take: 500,
      select: {
        id: true,
        entryNumber: true,
        reference: true,
        journalLine: { select: { debit: true, credit: true } },
      },
    });

    // Shape to TransactionRecord for the fraud service
    const transactions = entries.map((e) => {
      const totalDebit = e.journalLine.reduce((s, l) => s + Number(l.debit ?? 0), 0);
      return {
        id: e.id,
        referenceNumber: e.reference ?? e.entryNumber ?? undefined,
        amount: totalDebit,
      };
    });

    // FraudDetectionService requires an engagementId scoped to an AuditTenant,
    // so we use the tenantId placeholder for cross-platform MoR scans and pass
    // the company id as a synthetic engagementId (no Prisma write happens here).
    const result = await this.fraud.scanRoundNumberAnomalies(id, declaration.id, transactions);
    const dupResult = await this.fraud.scanDuplicateReferences(id, declaration.id, transactions);

    this.logger.log(`Fraud scan for taxpayer ${id}: ${result.alertsCreated + dupResult.alertsCreated} alerts created`);

    return {
      scannedTransactions: transactions.length,
      alertsCreated: result.alertsCreated + dupResult.alertsCreated,
      alerts: [...result.alerts, ...dupResult.alerts],
    };
  }

  // ─── TIN Validation ──────────────────────────────────────────────────────────

  @Get('tin/validate')
  @ApiOperation({ summary: 'Look up a TIN against the registry and return its status' })
  @ApiQuery({ name: 'tin', required: true, description: '10-digit Taxpayer Identification Number' })
  async validateTin(@Query('tin') tin: string) {
    if (!tin || !/^\d{10}$/.test(tin.trim())) {
      throw new BadRequestException('TIN must be exactly 10 digits');
    }

    const company = await this.prisma.company.findFirst({
      where: { tin: tin.trim() },
      select: {
        id: true,
        tin: true,
        name: true,
        type: true,
        createdAt: true,
        _count: { select: { vatDeclaration: true } },
      },
    });

    if (!company) {
      return { found: false, tin, status: 'NOT_REGISTERED', company: null };
    }

    // Determine compliance status from latest declaration
    const latestDecl = await this.prisma.vatDeclaration.findFirst({
      where: { companyId: company.id },
      orderBy: { submittedAt: 'desc' },
      select: { status: true, submittedAt: true, taxPeriod: true, netVatPayable: true },
    });

    const latestFraudAlert = await this.prisma.fraudAlert.findFirst({
      where: { tenantId: company.id, status: { in: ['SUSPECTED', 'CONFIRMED'] } },
      orderBy: { createdAt: 'desc' },
      select: { status: true, riskScore: true, ruleTriggered: true },
    });

    return {
      found: true,
      tin: company.tin,
      status: 'ACTIVE',
      company: {
        id: company.id,
        name: company.name,
        type: company.type,
        registeredAt: company.createdAt,
        declarationCount: company._count.vatDeclaration,
        latestDeclaration: latestDecl
          ? {
              status: latestDecl.status,
              submittedAt: latestDecl.submittedAt,
              taxPeriod: latestDecl.taxPeriod,
              netVatPayable: Number(latestDecl.netVatPayable ?? 0),
            }
          : null,
        fraudAlert: latestFraudAlert
          ? {
              status: latestFraudAlert.status,
              riskScore: latestFraudAlert.riskScore,
              ruleTriggered: latestFraudAlert.ruleTriggered,
            }
          : null,
      },
    };
  }

  // ─── OVD (Overdue Document) Tracker ──────────────────────────────────────────

  @Get('ovd')
  @ApiOperation({ summary: 'List overdue VAT declarations (lapsed statutory period or unpaid after approval)' })
  @ApiQuery({ name: 'page',  required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getOverdueDeclarations(
    @Query('page')  page  = 1,
    @Query('limit') limit = 50,
  ) {
    const skip = (Number(page) - 1) * Number(limit);
    const take = Math.min(Number(limit), 100);

    // OVD = APPROVED but not yet FULLY_PAID AND submitted more than 30 days ago
    const overdueDate = new Date();
    overdueDate.setDate(overdueDate.getDate() - 30);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.vatDeclaration.findMany({
        where: {
          status: { in: ['APPROVED', 'DISPUTED'] },
          submittedAt: { lte: overdueDate },
        },
        orderBy: { submittedAt: 'asc' },
        skip,
        take,
        select: {
          id: true,
          assessmentNumber: true,
          status: true,
          taxPeriod: true,
          netVatPayable: true,
          submittedAt: true,
          reviewedAt: true,
          auditorNotes: true,
          totalVatDue: true,
          totalVatDeductible: true,
          company: { select: { id: true, tin: true, name: true } },
        },
      }),
      this.prisma.vatDeclaration.count({
        where: {
          status: { in: ['APPROVED', 'DISPUTED'] },
          submittedAt: { lte: overdueDate },
        },
      }),
    ]);

    const data = (items as any[]).map((d) => {
      const outputVat = Number(d.totalVatDue ?? 0);
      const inputVat  = Number(d.totalVatDeductible ?? 0);
      const daysOverdue = d.submittedAt
        ? Math.floor((Date.now() - new Date(d.submittedAt).getTime()) / 86_400_000) - 30
        : 0;
      return {
        id: d.id,
        assessmentNumber: d.assessmentNumber ?? `ASMT-${d.id.slice(0, 8).toUpperCase()}`,
        status: d.status,
        filingPeriod: formatPeriod(d.taxPeriod),
        netVatPayable: Number(d.netVatPayable ?? 0),
        daysOverdue: Math.max(daysOverdue, 0),
        submittedAt: d.submittedAt,
        reviewedAt: d.reviewedAt,
        auditorNotes: d.auditorNotes ?? null,
        riskScore: calcRiskScore(outputVat, inputVat, Number(d.netVatPayable ?? 0)),
        taxpayerTin: d.company?.tin ?? '—',
        taxpayerName: d.company?.name ?? 'Unknown',
        taxpayerCompanyId: d.company?.id ?? '',
      };
    });

    return { data, meta: { total, page: Number(page), limit: take, totalPages: Math.ceil(Number(total) / take) } };
  }

  // ─── Authority Sync / Filing Queue ───────────────────────────────────────────

  @Get('authority-sync')
  @ApiOperation({ summary: 'Authority sync status: approved declarations pending fiscal remittance' })
  @ApiQuery({ name: 'page',  required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getAuthoritySyncQueue(
    @Query('page')  page  = 1,
    @Query('limit') limit = 50,
  ) {
    const skip = (Number(page) - 1) * Number(limit);
    const take = Math.min(Number(limit), 100);

    // Queue = APPROVED declarations not yet FULLY_PAID — these need Authority remittance
    const [items, total, totalApproved, totalFullyPaid, totalNetVat] = await this.prisma.$transaction([
      this.prisma.vatDeclaration.findMany({
        where: { status: 'APPROVED' },
        orderBy: { reviewedAt: 'desc' },
        skip,
        take,
        select: {
          id: true,
          assessmentNumber: true,
          status: true,
          taxPeriod: true,
          netVatPayable: true,
          totalVatDue: true,
          totalVatDeductible: true,
          submittedAt: true,
          reviewedAt: true,
          company: { select: { id: true, tin: true, name: true } },
        },
      }),
      this.prisma.vatDeclaration.count({ where: { status: 'APPROVED' } }),
      this.prisma.vatDeclaration.count({ where: { status: 'APPROVED' } }),
      this.prisma.vatDeclaration.count({ where: { status: 'FULLY_PAID' } }),
      this.prisma.vatDeclaration.aggregate({
        where: { status: 'APPROVED' },
        _sum: { netVatPayable: true },
      }),
    ]);

    const data = (items as any[]).map((d) => {
      const outputVat = Number(d.totalVatDue ?? 0);
      const inputVat  = Number(d.totalVatDeductible ?? 0);
      const daysSinceReview = d.reviewedAt
        ? Math.floor((Date.now() - new Date(d.reviewedAt).getTime()) / 86_400_000)
        : null;
      return {
        id: d.id,
        assessmentNumber: d.assessmentNumber ?? `ASMT-${d.id.slice(0, 8).toUpperCase()}`,
        status: d.status,
        filingPeriod: formatPeriod(d.taxPeriod),
        netVatPayable: Number(d.netVatPayable ?? 0),
        riskScore: calcRiskScore(outputVat, inputVat, Number(d.netVatPayable ?? 0)),
        submittedAt: d.submittedAt,
        reviewedAt: d.reviewedAt,
        daysSinceReview,
        taxpayerTin: d.company?.tin ?? '—',
        taxpayerName: d.company?.name ?? 'Unknown',
        taxpayerCompanyId: d.company?.id ?? '',
        syncStatus: daysSinceReview !== null && daysSinceReview > 7 ? 'OVERDUE' : 'PENDING',
      };
    });

    return {
      data,
      summary: {
        pendingRemittance: totalApproved,
        alreadyRemitted: totalFullyPaid,
        totalNetVatPending: Number((totalNetVat as any)._sum?.netVatPayable ?? 0),
      },
      meta: { total, page: Number(page), limit: take, totalPages: Math.ceil(Number(total) / take) },
    };
  }
}
