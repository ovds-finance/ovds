import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import { ComplianceService } from './compliance.service';

@ApiTags('compliance')
@Controller('compliance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComplianceController {
  constructor(private readonly complianceService: ComplianceService) {}

  @Get('source-systems')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List EIMS source systems' })
  listSourceSystems() {
    return this.complianceService.findSourceSystems();
  }

  @Get('source-systems/:id')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get source system by ID' })
  getSourceSystem(@Param('id') id: string) {
    return this.complianceService.findSourceSystem(id);
  }

  @Post('source-systems')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create source system' })
  createSourceSystem(@Body() data: Record<string, unknown>) {
    return this.complianceService.createSourceSystem(data);
  }

  @Put('source-systems/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update source system' })
  updateSourceSystem(@Param('id') id: string, @Body() data: Record<string, unknown>) {
    return this.complianceService.updateSourceSystem(id, data);
  }

  @Delete('source-systems/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete source system' })
  removeSourceSystem(@Param('id') id: string) {
    return this.complianceService.removeSourceSystem(id);
  }

  @Get('certificates')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List EIMS certificates' })
  listCertificates() {
    return this.complianceService.findCertificates();
  }

  @Get('certificates/:id')
  @Roles('ADMIN', 'COMPLIANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get certificate by ID' })
  getCertificate(@Param('id') id: string) {
    return this.complianceService.findCertificate(id);
  }

  @Post('certificates')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create certificate' })
  createCertificate(@Body() data: Record<string, unknown>) {
    return this.complianceService.createCertificate(data);
  }

  @Put('certificates/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update certificate' })
  updateCertificate(@Param('id') id: string, @Body() data: Record<string, unknown>) {
    return this.complianceService.updateCertificate(id, data);
  }

  @Delete('certificates/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete certificate' })
  removeCertificate(@Param('id') id: string) {
    return this.complianceService.removeCertificate(id);
  }
}
// EIMS sub-routes (registrations, receipts, bulk-jobs) are handled by ComplianceEimsController.
// See: compliance/compliance-eims.controller.ts
