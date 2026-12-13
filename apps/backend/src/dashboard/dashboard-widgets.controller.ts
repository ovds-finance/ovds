import { Controller, Get, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import { DashboardAggregatesService } from './dashboard-aggregates.service';

/**
 * DashboardWidgetsController — per-widget data endpoints consumed by the
 * frontend dashboard widget grid.
 *
 * Lives in DashboardModule alongside DashboardController; both are owned
 * exclusively by that module (AGENTS.md §1 controller ownership).
 */
@ApiTags('dashboard')
@Controller('dashboard/widgets')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardWidgetsController {
  constructor(private readonly aggregates: DashboardAggregatesService) {}

  @Get('vat-summary')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'FINANCE', 'OVDS')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'VAT summary widget data' })
  async vatSummaryWidget(
    @Query('companyId') companyId: string,
    @Query('period') period?: string,
  ) {
    return { success: true, data: await this.aggregates.vatSummary(companyId, period) };
  }

  @Get('filing-status')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'FINANCE', 'OVDS')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Filing status widget data' })
  async filingStatusWidget(@Query('companyId') companyId: string) {
    return { success: true, data: await this.aggregates.filingStatus(companyId) };
  }

  @Get('audit-readiness')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'COMPLIANCE', 'EXTERNAL_AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Audit readiness widget data' })
  async auditReadinessWidget(@Query('companyId') companyId: string) {
    return { success: true, data: await this.aggregates.auditReadiness(companyId) };
  }

  @Get('offline-health')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'DEVELOPER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Offline sync health widget data' })
  async offlineHealthWidget(@Query('companyId') companyId: string) {
    return { success: true, data: await this.aggregates.offlineQueueHealth(companyId) };
  }

  @Get('settlements')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'BANK_LIAISON')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Settlement summary widget data' })
  async settlementsWidget(@Query('companyId') companyId: string) {
    return { success: true, data: await this.aggregates.settlementSummary(companyId) };
  }

  @Get('sector-aggregates')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sector aggregate widget data' })
  async sectorAggregatesWidget(@Query('companyId') companyId?: string) {
    return { success: true, data: await this.aggregates.aggregateBySector(companyId) };
  }
}
