/**
 * DrrfController — Disaster Risk Response Fund (DRRF)
 *
 * Regulation No. 570/2025. Routes:
 *   GET  /tax/drrf/summary              — levy summary for company/period
 *   GET  /tax/drrf/filings              — list quarterly DRRF reports
 *   GET  /tax/drrf/filings/:id          — get single DRRF report
 *   POST /tax/drrf/compute              — compute & save DRRF report
 *   POST /tax/drrf/filings/:id/submit   — mark filing as submitted
 *   GET  /tax/drrf/contributions        — list contributions for a company
 *   GET  /tax/drrf/remittances          — list remittance records
 *   POST /tax/drrf/remittances/:id/remit — mark contribution as remitted
 *
 * Split from TaxController to keep it within the 150-line controller guideline.
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Headers,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';

/** Resolve company ID: prefer x-company-id header, fall back to JWT payload */
function resolveCompany(
  headers: Record<string, string | undefined>,
  req: any,
): string | undefined {
  return (headers['x-company-id'] as string | undefined) || req?.user?.companyId;
}

@ApiTags('tax')
@ApiHeader({ name: 'x-company-id', description: 'Active company context', required: false })
@Controller('tax/drrf')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DrrfController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'DRRF levy summary — totals and remittance rate for a company/period' })
  async getDrrfSummary(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Query('companyId') qCompanyId?: string,
    @Query('period') period?: string,
  ) {
    const companyId = qCompanyId || resolveCompany(headers, req);
    const where: Record<string, unknown> = {};
    if (companyId) where.companyId = companyId;
    if (period) where.period = period;

    const contributions = await this.prisma.disasterFundContribution.findMany({ where });

    const summary = (contributions as any[]).reduce(
      (acc, c) => {
        const lv = Number(c.levyAmount ?? 0);
        acc.totalLevy += lv;
        acc.totalRemitted += c.status === 'REMITTED' ? lv : 0;
        acc.totalPending += c.status === 'PENDING' ? lv : 0;
        acc.totalOverdue += c.status === 'OVERDUE' ? lv : 0;
        acc.count++;
        return acc;
      },
      { totalLevy: 0, totalRemitted: 0, totalPending: 0, totalOverdue: 0, count: 0 },
    );

    const remittanceRate = summary.totalLevy > 0
      ? (summary.totalRemitted / summary.totalLevy) * 100
      : 0;

    return {
      success: true,
      data: {
        ...summary,
        remittanceRate: Math.round(remittanceRate * 10) / 10,
        period: period ?? null,
        companyId: companyId ?? null,
      },
    };
  }

  @Get('filings')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'DRRF quarterly filings (saved reports)' })
  async getDrrfFilings(
    @Query('page') page = '1',
    @Query('limit') limit = String(PAGINATION_DEFAULT_LIMIT),
  ) {
    const pg = parseInt(page, 10);
    const lm = parseInt(limit, 10);
    const data = await this.prisma.disasterFundReport.findMany({
      skip: (pg - 1) * lm,
      take: lm,
      orderBy: { createdAt: 'desc' },
    });
    const total = await this.prisma.disasterFundReport.count();
    return {
      success: true,
      data: { data, pagination: { total, page: pg, take: lm, pages: Math.ceil(total / lm) } },
    };
  }

  @Get('filings/:id')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a DRRF filing (report) by ID' })
  async getDrrfFiling(@Param('id') id: string) {
    const data = await this.prisma.disasterFundReport.findUnique({ where: { id } });
    if (!data) throw new NotFoundException(`DRRF filing ${id} not found`);
    return { success: true, data };
  }

  @Post('compute')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Compute DRRF levy for a company/period and save a report' })
  async computeDrrf(
    @Request() req: any,
    @Body() body: { companyId?: string; period: string },
  ) {
    if (!body.period) throw new BadRequestException('period is required');

    const where: Record<string, unknown> = { period: body.period };
    if (body.companyId) where.companyId = body.companyId;

    const contributions = await this.prisma.disasterFundContribution.findMany({ where });

    const totals = (contributions as any[]).reduce(
      (acc, c) => {
        const lv = Number(c.levyAmount ?? 0);
        acc.totalLevy += lv;
        acc.totalRemitted += c.status === 'REMITTED' ? lv : 0;
        acc.totalPending += c.status === 'PENDING' ? lv : 0;
        acc.totalOverdue += c.status === 'OVERDUE' ? lv : 0;
        return acc;
      },
      { totalLevy: 0, totalRemitted: 0, totalPending: 0, totalOverdue: 0 },
    );

    const report = await this.prisma.disasterFundReport.create({
      data: {
        title: `DRRF Computed — ${body.period}`,
        period: body.period,
        recordCount: contributions.length,
        generatedBy: req?.user?.userId ?? 'system',
        snapshotJson: JSON.stringify(contributions),
        ...totals,
      } as any,
    });

    return { success: true, data: report };
  }

  @Post('filings/:id/submit')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a DRRF filing as submitted to MoR' })
  async submitDrrfFiling(@Param('id') id: string) {
    const existing = await this.prisma.disasterFundReport.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`DRRF filing ${id} not found`);
    const data = await this.prisma.disasterFundReport.update({
      where: { id },
      data: { status: 'SUBMITTED' } as any,
    });
    return { success: true, data };
  }

  @Get('contributions')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List DRRF contributions for a company' })
  async getDrrfContributions(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Query('companyId') qCompanyId?: string,
  ) {
    const companyId = qCompanyId || resolveCompany(headers, req);
    const where: Record<string, unknown> = {};
    if (companyId) where.companyId = companyId;
    const data = await this.prisma.disasterFundContribution.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data };
  }

  @Get('remittances')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List DRRF remittance records' })
  async getDrrfRemittances(
    @Query('page') page = '1',
  ) {
    const pg = parseInt(page, 10);
    const lm = PAGINATION_DEFAULT_LIMIT;
    const data = await this.prisma.disasterFundRemittance.findMany({
      skip: (pg - 1) * lm,
      take: lm,
      orderBy: { createdAt: 'desc' },
    });
    const total = await this.prisma.disasterFundRemittance.count();
    return {
      success: true,
      data: { data, pagination: { total, page: pg, take: lm, pages: Math.ceil(total / lm) } },
    };
  }

  @Post('remittances/:id/remit')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a DRRF contribution as remitted' })
  async remitDrrf(@Param('id') id: string) {
    const existing = await this.prisma.disasterFundContribution.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Contribution ${id} not found`);
    const data = await this.prisma.disasterFundContribution.update({
      where: { id },
      data: { status: 'REMITTED', remittedAt: new Date() } as any,
    });
    return { success: true, data };
  }
}
