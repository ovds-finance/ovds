/**
 * OvdsWhtAssetsController — Leases, Loans, WHT Certificates, Stamp Duty,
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

@ApiTags('ovds-wht-assets')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsWhtAssetsController {
  private readonly logger = new Logger(OvdsWhtAssetsController.name);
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

  @Post('wht-certificates')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Manually create a WHT certificate' })
  async createWhtCertificate(
    @Body() body: {
      companyId?: string;
      period?: string;
      whtType?: string;
      agentName: string;
      agentTin?: string;
      supplierName: string;
      supplierTin?: string;
      grossAmount: number;
      whtRate: number;
      billId?: string;
      billReference?: string;
      notes?: string;
    },
    @Request() req: any,
  ) {
    const companyId = body.companyId ?? req.user?.companyId;
    const gross  = Number(body.grossAmount ?? 0);
    const rate   = Number(body.whtRate ?? 0.02);
    const whtAmt = Math.round(gross * rate * 100) / 100;
    const net    = Math.round((gross - whtAmt) * 100) / 100;

    // Auto-generate cert number: WHT-YYYYMM-XXXXXX
    const period    = (body.period as string) ?? new Date().toISOString().slice(0, 7);
    const seq       = await this.prisma.whtCertificate.count({ where: { period } });
    const certNo    = `WHT-${period.replace('-', '')}-${String(seq + 1).padStart(6, '0')}`;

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

  @Post('wht-certificates/auto-generate')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Auto-generate WHT certificates from WHT-type bills' })
  async autoGenerateWhtCertificates(
    @Body() body: { period?: string; companyId?: string },
    @Request() req: any,
  ) {
    const companyId = body.companyId ?? req.user?.companyId;
    const period    = body.period    ?? new Date().toISOString().slice(0, 7);

    // Find bills in the period that have WHT but no certificate yet
    const bills = await this.prisma.bill.findMany({
      where: {
        ...(companyId ? { companyId } : {}),
        // Bills created in the given YYYY-MM period
        createdAt: {
          gte: new Date(`${period}-01`),
          lt:  new Date(new Date(`${period}-01`).setMonth(new Date(`${period}-01`).getMonth() + 1)),
        },
      },
    });

    let generated = 0;
    for (const bill of bills) {
      const billAny = bill as any;
      const whtRate = Number(billAny.whtRate ?? 0);
      if (!whtRate) continue;
      const exists = await this.prisma.whtCertificate.findFirst({
        where: { billId: bill.id },
      });
      if (exists) continue;

      const gross  = Number(billAny.total ?? billAny.totalAmount ?? 0);
      const whtAmt = Math.round(gross * whtRate * 100) / 100;
      const net    = Math.round((gross - whtAmt) * 100) / 100;
      const seq    = await this.prisma.whtCertificate.count({ where: { period } });
      const certNo = `WHT-${period.replace('-', '')}-${String(seq + 1).padStart(6, '0')}`;

      await this.prisma.whtCertificate.create({
        data: {
          certNo, companyId, period,
          whtType:      'GOODS',
          agentName:    billAny.vendorName ?? 'Unknown',
          agentTin:     null,
          supplierName: billAny.vendorName ?? 'Unknown',
          supplierTin:  null,
          grossAmount:  gross,
          whtRate, whtAmount: whtAmt, netPayable: net,
          billId:       bill.id,
          billReference: (billAny.billNumber ?? bill.id) as string,
          status:       'DRAFT',
        },
      });
      generated++;
    }

    return { success: true, data: { generated, period } };
  }

  @Patch('wht-certificates/:id/issue')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Issue (finalise) a WHT certificate' })
  async issueWhtCertificate(@Param('id') id: string) {
    const cert = await this.prisma.whtCertificate.update({
      where: { id },
      data: { status: 'ISSUED' },
    });
    return { success: true, data: cert };
  }

  @Patch('wht-certificates/:id/cancel')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a WHT certificate' })
  async cancelWhtCertificate(@Param('id') id: string) {
    const cert = await this.prisma.whtCertificate.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
    return { success: true, data: cert };
  }

  @Patch('wht-certificates/:id/remit')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a WHT certificate as remitted to ERCA' })
  async remitWhtCertificate(
    @Param('id') id: string,
    @Body() body: { ercaReference?: string },
  ) {
    const cert = await this.prisma.whtCertificate.update({
      where: { id },
      data: {
        remitted:     true,
        remittedAt:   new Date(),
        ercaReference: body.ercaReference ?? null,
        status:       'REMITTED',
      },
    });
    return { success: true, data: cert };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Stamp Duty  — /ovds/stamp-duty/*
  // Frontend: apps/frontend/src/pages/StampDuty.tsx
  // Proclamation No. 110/1998
  // ══════════════════════════════════════════════════════════════════════════

  @Get('stamp-duty')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List stamp duty records' })
  async getStampDutyRecords(
    @Query() query: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const where: any = {};
    if (companyId)    where.companyId    = companyId;
    if (query.status) where.status       = query.status;
    if (query.type)   where.documentType = query.type;
    const page  = Number(query.page  ?? 1);
    const limit = Number(query.limit ?? 50);
    const [data, total] = await Promise.all([
      this.prisma.stampDutyRecord.findMany({
        where, skip: (page - 1) * limit, take: limit,
        orderBy: { documentDate: 'desc' },
      }),
      this.prisma.stampDutyRecord.count({ where }),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Post('stamp-duty')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a stamp duty record' })
  async createStampDutyRecord(
    @Body() body: Record<string, unknown>,
    @Request() req: any,
  ) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const txValue   = Number(body.transactionValue ?? 0);

    // Derive stamp duty amount from document type rate if not provided
    // Ethiopian rates: Lease 0.5%, Property transfer 2%, Loan 0.5%, Share 0.5%
    const RATES: Record<string, number> = {
      LEASE: 0.005, PROPERTY_TRANSFER: 0.02,
      LOAN: 0.005, SHARE_TRANSFER: 0.005,
    };
    const docType  = (body.documentType as string) ?? 'OTHER';
    const impliedRate = RATES[docType] ?? 0.005;
    const stampAmt = body.stampDutyAmount != null
      ? Number(body.stampDutyAmount)
      : Math.round(txValue * impliedRate * 100) / 100;

    const record = await this.prisma.stampDutyRecord.create({
      data: {
        companyId,
        documentType:        (body.documentType as string) ?? 'OTHER',
        documentDescription: (body.documentDescription as string) ?? '',
        documentDate:        body.documentDate ? new Date(body.documentDate as string) : new Date(),
        transactionValue:    txValue,
        stampDutyAmount:     stampAmt,
        municipality:        (body.municipality as string | undefined) ?? null,
        notes:               (body.notes        as string | undefined) ?? null,
        status:              ((body.status as string | undefined) ?? 'PENDING') as any,
        createdBy:           req.user?.email ?? req.user?.id ?? null,
      },
    });
    return { success: true, data: record };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Fixed Assets  — /ovds/fixed-assets/*
  // Frontend: fixedAssetsApi (packages/features/accounting/src/services/ovdsApi.ts)
  // ══════════════════════════════════════════════════════════════════════════

  @Get('fixed-assets')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List fixed assets' })
  async getFixedAssets(@Query() query: Record<string, unknown>, @Request() req: any) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const page  = Number(query.page  ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const where: any = {};
    if (companyId)    where.companyId = companyId;
    if (query.status) where.status    = query.status;
    if (query.category) where.category = query.category;
    const [data, total] = await Promise.all([
      this.prisma.fixedAsset.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.fixedAsset.count({ where }),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Get('fixed-assets/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get fixed asset by ID' })
  async getFixedAsset(@Param('id') id: string) {
    const data = await this.prisma.fixedAsset.findUniqueOrThrow({ where: { id } });
    return { success: true, data };
  }

  @Post('fixed-assets')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create fixed asset' })
  async createFixedAsset(@Body() body: Record<string, unknown>, @Request() req: any) {
    const companyId = (body.companyId as string) ?? req.user?.companyId;
    const data = await this.prisma.fixedAsset.create({ data: { ...body, companyId } as any });
    return { success: true, data };
  }

  @Patch('fixed-assets/:id')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update fixed asset' })
  async updateFixedAsset(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.fixedAsset.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('fixed-assets/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete fixed asset' })
  async deleteFixedAsset(@Param('id') id: string) {
    await this.prisma.fixedAsset.delete({ where: { id } });
    return { success: true };
  }

  @Post('fixed-assets/depreciate-all')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run depreciation for all active assets for a period' })
  async depreciateAll(@Body() body: { period: string; companyId?: string }, @Request() req: any) {
    const companyId = body.companyId ?? req.user?.companyId;
    const where: any = { status: 'ACTIVE' };
    if (companyId) where.companyId = companyId;
    const assets = await this.prisma.fixedAsset.findMany({ where });
    const updated: string[] = [];
    for (const asset of assets) {
      const annual = (Number(asset.purchaseCost) - Number(asset.salvageValue)) /
        Math.max(1, asset.usefulLifeYears);
      const monthly = Math.round(annual / 12 * 100) / 100;
      await this.prisma.fixedAsset.update({
        where: { id: asset.id },
        data: { notes: `Depreciated ${body.period}: −${monthly} ETB/mo` } as any,
      });
      updated.push(asset.id);
    }
    return { success: true, data: { period: body.period, depreciated: updated.length } };
  }

  @Get('fixed-assets/:id/depreciation-schedule')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get straight-line depreciation schedule for asset' })
  async getDepreciationSchedule(@Param('id') id: string) {
    const asset = await this.prisma.fixedAsset.findUniqueOrThrow({ where: { id } });
    const cost     = Number(asset.purchaseCost);
    const salvage  = Number(asset.salvageValue);
    const life     = Math.max(1, asset.usefulLifeYears);
    const annual   = (cost - salvage) / life;
    const schedule = Array.from({ length: life }, (_, i) => ({
      year:       i + 1,
      depreciation: Math.round(annual * 100) / 100,
      bookValue:    Math.round((cost - annual * (i + 1)) * 100) / 100,
    }));
    return { success: true, data: schedule };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Fixed Asset Disposals  — /ovds/accounting/fixed-asset-disposals/*
  // Frontend: fixedAssetDisposalsApi
  // ══════════════════════════════════════════════════════════════════════════

}