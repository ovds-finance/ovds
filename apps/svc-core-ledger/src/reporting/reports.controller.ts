import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';

import { CompanyRole, RequireRoles } from '../common/rbac';
import { requireTenantContext } from '../common/tenant-context';
import { TenantInterceptor } from '../common/tenant.interceptor';
import { Scope } from '../events/domain-events';
import { PrismaService } from '../prisma/prisma.service';

import { ReportingPort, ReportingService } from './reporting.service';

@Controller('reports')
@UseInterceptors(TenantInterceptor)
@RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT, CompanyRole.BOOKKEEPER, CompanyRole.VIEWER)
export class ReportsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reporting: ReportingService,
  ) {}

  private scope(): Scope {
    const ctx = requireTenantContext();
    return { tenantId: ctx.tenantId, organizationUnitId: ctx.organizationUnitId };
  }

  @Get('trial-balance')
  getTrialBalance(@Query('asOfDate') asOfDate?: string) {
    const date = asOfDate ? new Date(asOfDate) : new Date();
    return this.reporting.getTrialBalance(this.prisma.tenantClient as unknown as ReportingPort, this.scope(), date);
  }

  @Get('profit-loss')
  getProfitAndLoss(@Query('startDate') startDate: string, @Query('endDate') endDate: string) {
    return this.reporting.getProfitAndLoss(
      this.prisma.tenantClient as unknown as ReportingPort,
      this.scope(),
      new Date(startDate),
      new Date(endDate),
    );
  }

  @Get('balance-sheet')
  getBalanceSheet(@Query('asOfDate') asOfDate?: string) {
    const date = asOfDate ? new Date(asOfDate) : new Date();
    return this.reporting.getBalanceSheet(this.prisma.tenantClient as unknown as ReportingPort, this.scope(), date);
  }
}
