import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { LedgerService } from '../services/ledger.service.js';
import { AccountingPermissionsGuard } from '../guards/accounting-permissions.guard.js';

@ApiTags('Accounting - General Ledger')
@Controller('accounting/ledger')
@UseGuards(AccountingPermissionsGuard)
@ApiBearerAuth()
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  @Get('trial-balance')
  @ApiOperation({ summary: 'Get trial balance for a period' })
  async getTrialBalance(
    @Query('periodId') periodId: string,
    @Query('asOfDate') asOfDate?: string,
  ) {
    return this.ledgerService.getTrialBalance(periodId, asOfDate ? new Date(asOfDate) : new Date());
  }

  @Get('account/:accountId')
  @ApiOperation({ summary: 'Get account ledger entries' })
  async getAccountLedger(
    @Param('accountId') accountId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.ledgerService.getAccountLedger(accountId, new Date(startDate), new Date(endDate));
  }

  @Get('balance/:accountId')
  @ApiOperation({ summary: 'Get account balance at a specific date' })
  async getAccountBalance(
    @Param('accountId') accountId: string,
    @Query('asOfDate') asOfDate: string,
  ) {
    return this.ledgerService.getAccountBalance(accountId, new Date(asOfDate));
  }
}