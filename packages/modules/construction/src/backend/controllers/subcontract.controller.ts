import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SubcontractService } from '../services/subcontract.service';
import { CreateSubcontractDto } from '../dto/construction.dto';

@ApiTags('Construction - Subcontracts')
@Controller('api/v1/plugins/construction/subcontracts')
export class SubcontractController {
  constructor(private readonly subcontractService: SubcontractService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new subcontract' })
  async create(@Body() dto: CreateSubcontractDto) {
    return this.subcontractService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all subcontracts' })
  async findAll(@Query('contractId') contractId?: string) {
    return this.subcontractService.findAll(contractId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get subcontract by ID' })
  async findOne(@Param('id') id: string) {
    return this.subcontractService.findOne(id);
  }
}