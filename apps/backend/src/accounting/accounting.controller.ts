import {
  Controller, Get, Post, Body, Param, Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import { AccountingService } from './accounting.service';

@ApiTags('accounting')
@Controller('accounting')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AccountingController {
  constructor(private readonly accountingService: AccountingService) {}

  @Get('declarations')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @ApiOperation({ summary: 'List accounting declarations' })
  list(@Query() query: any) {
    return this.accountingService.list(query);
  }

  @Get('declarations/:id')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @ApiOperation({ summary: 'Get accounting declaration by id' })
  get(@Param('id') id: string) {
    return this.accountingService.get(id);
  }

  @Post('declarations')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @ApiOperation({ summary: 'Create accounting declaration draft' })
  create(@Body() dto: any, @Request() req: any) {
    return this.accountingService.create(dto, req.user?.id);
  }

  @Post('declarations/:id/validate')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Validate accounting declaration' })
  validate(@Param('id') id: string, @Body() dto: any, @Request() req: any) {
    return this.accountingService.validate(id, dto, req.user?.id);
  }

  @Post('declarations/:id/submit')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @ApiOperation({ summary: 'Submit accounting declaration to MoR' })
  submit(@Param('id') id: string, @Body() dto: any, @Request() req: any) {
    return this.accountingService.submit(id, dto, req.user?.id);
  }

  @Post('declarations/:id/amend')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @ApiOperation({ summary: 'Amend submitted accounting declaration' })
  amend(@Param('id') id: string, @Body() dto: any, @Request() req: any) {
    return this.accountingService.amend(id, dto, req.user?.id);
  }

  @Post('declarations/:id/acknowledge')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Acknowledge accepted accounting declaration' })
  acknowledge(@Param('id') id: string, @Body() dto: any, @Request() req: any) {
    return this.accountingService.acknowledge(id, dto, req.user?.id);
  }

  @Get('declarations/:id/audit-log')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Get declaration audit log' })
  getAuditLog(@Param('id') id: string) {
    return this.accountingService.getAuditLog(id);
  }

  @Get('period-close/checklist')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Get period-close checklist' })
  periodChecklist(@Query() query: any) {
    return this.accountingService.periodChecklist(query);
  }

  @Post('period-close/run')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Run period-close' })
  runPeriodClose(@Body() dto: any) {
    return this.accountingService.runPeriodClose(dto);
  }

  @Post('period-close/certify')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Certify period-close' })
  certifyPeriodClose(@Body() dto: any, @Request() req: any) {
    return this.accountingService.certifyPeriodClose(dto, req.user?.id);
  }

  @Get('reconciliation/:id/vat')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Get VAT reconciliation for declaration' })
  vatReconciliation(@Param('id') id: string) {
    return this.accountingService.vatReconciliation(id);
  }

  @Get('reconciliation/:id/paye')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Get PAYE reconciliation for declaration' })
  payeReconciliation(@Param('id') id: string) {
    return this.accountingService.payeReconciliation(id);
  }

  @Get('reconciliation/:id/customs')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @ApiOperation({ summary: 'Get Customs reconciliation for declaration' })
  customsReconciliation(@Param('id') id: string) {
    return this.accountingService.customsReconciliation(id);
  }
}
