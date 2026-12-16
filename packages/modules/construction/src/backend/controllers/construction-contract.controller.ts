import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ConstructionContractService } from '../services/construction-contract.service';
import { CreateConstructionContractDto, ProgressBillingDto } from '../dto/construction.dto';

@ApiTags('Construction - Contracts')
@Controller('api/v1/plugins/construction/contracts')
export class ConstructionContractController {
  constructor(private readonly contractService: ConstructionContractService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new construction contract' })
  async create(@Body() dto: CreateConstructionContractDto) {
    return this.contractService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all construction contracts' })
  async findAll(@Query('customerId') customerId?: string) {
    return this.contractService.findAll(customerId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get construction contract by ID' })
  async findOne(@Param('id') id: string) {
    return this.contractService.findOne(id);
  }

  @Post(':id/progress-billing')
  @ApiOperation({ summary: 'Record progress billing' })
  async progressBilling(@Param('id') id: string, @Body() dto: ProgressBillingDto) {
    return this.contractService.progressBilling(id, dto);
  }
}