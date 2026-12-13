/**
 * OvdsIfrsController — Leases, Loans, WHT Certificates, Stamp Duty,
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

@ApiTags('ovds-ifrs')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsIfrsController {
  private readonly logger = new Logger(OvdsIfrsController.name);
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

  @Get('partnerships')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List partnerships' })
  async getPartnerships(@Query() query: Record<string, unknown>) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.partnership.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.partnership.count(),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Get('investments')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List investments' })
  async getInvestments(@Query() query: Record<string, unknown>) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.investment.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.investment.count(),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Get('loans')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List loans' })
  async getLoans(@Query() query: Record<string, unknown>) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.businessLoan.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.businessLoan.count(),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Get('business-loans')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List business loans' })
  async getBusinessLoans(@Query() query: Record<string, unknown>) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.businessLoan.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.businessLoan.count(),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Post('business-loans')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create business loan' })
  async createBusinessLoan(@Body() body: Record<string, unknown>) {
    const data = await this.prisma.businessLoan.create({ data: body as any });
    return { success: true, data };
  }

  @Post('business-loans/:id/repayments')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Post loan repayment to GL' })
  async postLoanRepayment(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.loanRepayment.create({ data: { ...body, loanId: id } as any });
    return { success: true, data };
  }

  @Get('summary')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'OVDS hub summary' })
  async getOvdsSummary(@Query('companyId') companyId?: string, @Request() req?: any) {
    // Prefer query param for multi-company admins; fall back to JWT companyId.
    const cid = companyId || req?.user?.companyId || undefined;
    const where = cid ? { companyId: cid } : {};
    const [invoices, bills, accounts] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.bill.count({ where }),
      this.prisma.account.count({ where }),
    ]);
    return { success: true, data: { invoices, bills, accounts, health: 'ACTIVE' } };
  }

  @Get('reports/revenue-trend')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'OVDS', 'SPURADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revenue trend — last 6 months grouped by month' })
  async getRevenueTrend(@Query('companyId') companyId?: string, @Request() req?: any) {
    const cid = companyId || req?.user?.companyId || undefined;
    const where: any = cid ? { companyId: cid } : {};

    // Build last-6-months buckets
    const now = new Date();
    const months: { key: string; label: string; gte: Date; lt: Date }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      months.push({
        key:   `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
        gte:   d,
        lt:    new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)),
      });
    }

    const results = await Promise.all(
      months.map(m =>
        this.prisma.invoice.aggregate({
          _sum: { totalAmount: true },
          where: { ...where, date: { gte: m.gte, lt: m.lt }, status: { not: 'CANCELLED' } },
        }).catch(() => ({ _sum: { totalAmount: null } })),
      ),
    );

    const data = months.map((m, i) => ({
      month:   m.label,
      key:     m.key,
      revenue: Number(results[i]._sum?.totalAmount ?? 0),
    }));

    return { success: true, data };
  }

  @Post('pipeline/execute')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Execute pipeline — post DRAFT journal entries in batch' })
  async executePipeline(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string | undefined) ?? req?.user?.companyId;
    const where: any = { status: 'DRAFT' };
    if (companyId) where.companyId = companyId;

    const { count } = await this.prisma.journalEntry.updateMany({
      where,
      data: { status: 'POSTED' } as any,
    });
    return { success: true, data: { executed: count } };
  }

  @Post('pipeline/dual-ledger')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dual ledger sync — sync LedgerEntries from posted JournalEntries' })
  async dualLedgerSync(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string | undefined) ?? req?.user?.companyId;
    // Find posted JournalEntries that have JournalLines but no LedgerEntries yet
    const where: any = { status: 'POSTED', ledgerEntries: { none: {} } };
    if (companyId) where.companyId = companyId;

    const entries = await this.prisma.journalEntry.findMany({
      where,
      include: { journalLine: true },
      take: 500, // process in bounded batches
    });

    let synced = 0;
    for (const entry of entries as any[]) {
      for (const line of entry.journalLine ?? []) {
        await this.prisma.ledgerEntry.create({
          data: {
            journalEntryId: entry.id,
            companyId:      entry.companyId ?? null,
            accountId:      line.accountId,
            debit:          line.debit  ?? 0,
            credit:         line.credit ?? 0,
          } as any,
        }).catch(() => undefined); // skip on duplicate
      }
      synced++;
    }
    return { success: true, data: { synced } };
  }

  @Get('payment-transactions')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List payment gateway transactions' })
  async getPaymentTransactions(@Query() query: Record<string, unknown>) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.payment.count(),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  // ── Warehouses ──────────────────────────────────────────────────────────────

  @Get('inventory/warehouses')
  @Roles('ADMIN', 'EMPLOYEE', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List warehouses' })
  async getWarehouses(@Query('companyId') companyId?: string) {
    const where = companyId ? { companyId } : {};
    const data = await this.prisma.warehouse.findMany({ where, orderBy: { name: 'asc' } });
    return { success: true, data };
  }

  @Get('inventory/warehouses/:id')
  @Roles('ADMIN', 'EMPLOYEE', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get warehouse by id' })
  async getWarehouse(@Param('id') id: string) {
    const data = await this.prisma.warehouse.findUniqueOrThrow({ where: { id } });
    return { success: true, data };
  }

  @Post('inventory/warehouses')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create warehouse' })
  async createWarehouse(@Body() body: Record<string, unknown>) {
    const data = await this.prisma.warehouse.create({ data: body as any });
    return { success: true, data };
  }

  @Patch('inventory/warehouses/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update warehouse' })
  async updateWarehouse(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.warehouse.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('inventory/warehouses/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete warehouse' })
  async deleteWarehouse(@Param('id') id: string) {
    await this.prisma.warehouse.delete({ where: { id } });
    return { success: true };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // WHT Certificates  — /ovds/wht-certificates/*
  // Frontend: apps/frontend/src/pages/WhtCertificates.tsx
  // Proclamation No. 1395/2025 · ERCA withholding deduction certificates
  // ══════════════════════════════════════════════════════════════════════════

  @Get('wht-certificates/summary')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'WHT certificates period summary' })
  async getWhtCertificatesSummary(
    @Query() query: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const period   = query.period as string | undefined;
    const where: any = {};
    if (companyId) where.companyId = companyId;
    if (period)    where.period    = period;

    const certs = await this.prisma.whtCertificate.findMany({ where });
    const totalGross  = certs.reduce((s, c) => s + Number(c.grossAmount  ?? 0), 0);
    const totalWht    = certs.reduce((s, c) => s + Number(c.whtAmount    ?? 0), 0);
    const totalNet    = certs.reduce((s, c) => s + Number(c.netPayable   ?? 0), 0);
    const remitted    = certs.filter(c => c.remitted).length;
    const pending     = certs.filter(c => !c.remitted && c.status !== 'CANCELLED').length;

    return {
      success: true,
      data: {
        total: certs.length, remitted, pending,
        totalGross, totalWht, totalNet,
        byType: certs.reduce((acc: Record<string, number>, c) => {
          acc[c.whtType] = (acc[c.whtType] ?? 0) + Number(c.whtAmount ?? 0);
          return acc;
        }, {}),
      },
    };
  }

  @Get('wht-certificates')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List WHT certificates' })
  async getWhtCertificates(
    @Query() query: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const where: any = {};
    if (companyId)      where.companyId = companyId;
    if (query.period)   where.period    = query.period;
    if (query.status)   where.status    = query.status;
    const page  = Number(query.page  ?? 1);
    const limit = Number(query.limit ?? 50);
    const [data, total] = await Promise.all([
      this.prisma.whtCertificate.findMany({
        where, skip: (page - 1) * limit, take: limit,
        orderBy: { issueDate: 'desc' },
      }),
      this.prisma.whtCertificate.count({ where }),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Post('wht-certificates')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create / issue a WHT certificate' })
  async createWhtCertificate(
    @Body() body: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const gross     = Number(body.grossAmount ?? 0);
    const rate      = Number(body.whtRate ?? 0.02);
    const whtAmt    = Math.round(gross * rate * 100) / 100;
    const net       = Math.round((gross - whtAmt) * 100) / 100;

    const period  = (body.period as string) ?? new Date().toISOString().slice(0, 7);
    const seq     = await this.prisma.whtCertificate.count({ where: { period } });
    const certNo  = `WHT-${period.replace('-', '')}-${String(seq + 1).padStart(6, '0')}`;

    const cert = await this.prisma.whtCertificate.create({
      data: {
        ...body as any,
        companyId, certNo, period,
        grossAmount: gross, whtRate: rate, whtAmount: whtAmt, netPayable: net,
        status: 'DRAFT',
        createdBy: req.user?.email ?? req.user?.id ?? null,
      },
    });
    return { success: true, data: cert };
  }
}