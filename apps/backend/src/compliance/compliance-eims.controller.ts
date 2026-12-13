/**
 * ComplianceEimsController — EIMS (Electronic Invoice Management System) sub-routes
 *
 * Routes: GET/POST /compliance/eims/registrations[/:id/cancel|/verify]
 *         GET/POST /compliance/eims/receipts
 *         GET/POST /compliance/eims/bulk-jobs
 *
 * Split from ComplianceController to keep each controller under 150 lines.
 * Service: ComplianceService (same as ComplianceController).
 */
import {
  Controller, Get, Post, Body, Param, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import { ComplianceService } from './compliance.service';

@ApiTags('compliance')
@Controller('compliance/eims')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComplianceEimsController {
  constructor(private readonly complianceService: ComplianceService) {}

  @Get('registrations')
  @Roles('ADMIN', 'COMPLIANCE', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List EIMS registrations' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'invoiceId', required: false })
  listRegistrations(@Query() query: Record<string, unknown>) {
    return this.complianceService.findRegistrations(query);
  }

  @Get('registrations/:id')
  @Roles('ADMIN', 'COMPLIANCE', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get registration by ID' })
  getRegistration(@Param('id') id: string) {
    return this.complianceService.findRegistration(id);
  }

  @Post('registrations')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create registration' })
  createRegistration(@Body() data: Record<string, unknown>) {
    return this.complianceService.createRegistration(data);
  }

  @Post('registrations/:id/cancel')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel registration' })
  cancelRegistration(@Param('id') id: string, @Body() body: { reason: string }) {
    return this.complianceService.cancelRegistration(id, body.reason);
  }

  @Post('registrations/:id/verify')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify registration' })
  verifyRegistration(@Param('id') id: string) {
    return this.complianceService.verifyRegistration(id);
  }

  @Get('receipts')
  @Roles('ADMIN', 'COMPLIANCE', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List EIMS receipts' })
  listReceipts(@Query() query: Record<string, unknown>) {
    return this.complianceService.findReceipts(query);
  }

  @Post('receipts')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create receipt' })
  createReceipt(@Body() data: Record<string, unknown>) {
    return this.complianceService.createReceipt(data);
  }

  @Get('bulk-jobs')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List bulk jobs' })
  listBulkJobs(@Query() query: Record<string, unknown>) {
    return this.complianceService.findBulkJobs(query);
  }

  @Post('bulk-jobs')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create bulk job' })
  createBulkJob(@Body() data: Record<string, unknown>) {
    return this.complianceService.createBulkJob(data);
  }
}
