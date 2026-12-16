import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { GovReportService } from '../services/gov-report.service';

@ApiTags('Government - Reports')
@Controller('api/v1/plugins/gov/reports')
export class GovReportController {
  constructor(private readonly reportService: GovReportService) {}

  @Get('budget-vs-actual')
  @ApiOperation({ summary: 'Budget vs Actual report (IPSAS 24)' })
  async budgetVsActual(
    @Query('fundId') fundId: string,
    @Query('fiscalYear') fiscalYear: number,
  ) {
    return this.reportService.budgetVsActual(fundId, fiscalYear);
  }

  @Get('fund-balance')
  @ApiOperation({ summary: 'Fund balance sheet' })
  async fundBalance(
    @Query('fundId') fundId: string,
    @Query('asOfDate') asOfDate: string,
  ) {
    return this.reportService.fundBalance(fundId, new Date(asOfDate));
  }

  @Get('encumbrance-register')
  @ApiOperation({ summary: 'Encumbrance register' })
  async encumbranceRegister(
    @Query('fundId') fundId: string,
    @Query('status') status?: string,
  ) {
    return this.reportService.encumbranceRegister(fundId, status);
  }

  @Get('cash-flow')
  @ApiOperation({ summary: 'Cash flow statement (IPSAS 2)' })
  async cashFlow(
    @Query('fundId') fundId: string,
    @Query('periodStart') periodStart: string,
    @Query('periodEnd') periodEnd: string,
  ) {
    return this.reportService.cashFlow(fundId, new Date(periodStart), new Date(periodEnd));
  }
}