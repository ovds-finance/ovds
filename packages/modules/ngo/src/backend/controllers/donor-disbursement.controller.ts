import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { DonorDisbursementService } from '../services/donor-disbursement.service';
import { CreateDisbursementDto } from '../dto/ngo.dto';

@ApiTags('NGO - Donor Disbursements')
@Controller('api/v1/plugins/ngo/disbursements')
export class DonorDisbursementController {
  constructor(private readonly disbursementService: DonorDisbursementService) {}

  @Post()
  @ApiOperation({ summary: 'Record a donor disbursement' })
  async create(@Body() dto: CreateDisbursementDto) {
    return this.disbursementService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List donor disbursements' })
  async findAll(@Query('grantAgreementId') grantAgreementId?: string) {
    return this.disbursementService.findAll(grantAgreementId);
  }
}