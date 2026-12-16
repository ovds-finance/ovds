import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CostAllocationService } from '../services/cost-allocation.service';
import { CreateCostAllocationDto } from '../dto/ngo.dto';

@ApiTags('NGO - Cost Allocation')
@Controller('api/v1/plugins/ngo/cost-allocation')
export class CostAllocationController {
  constructor(private readonly costAllocationService: CostAllocationService) {}

  @Post()
  @ApiOperation({ summary: 'Create cost allocation rule' })
  async create(@Body() dto: CreateCostAllocationDto) {
    return this.costAllocationService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List cost allocation rules' })
  async findAll(@Query('grantAgreementId') grantAgreementId?: string) {
    return this.costAllocationService.findAll(grantAgreementId);
  }
}