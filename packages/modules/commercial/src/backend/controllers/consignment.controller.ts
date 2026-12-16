import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ConsignmentService } from '../services/consignment.service';
import { CreateConsignmentDto } from '../dto/commercial.dto';

@ApiTags('Commercial - Consignments')
@Controller('api/v1/plugins/commercial/consignments')
export class ConsignmentController {
  constructor(private readonly consignmentService: ConsignmentService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new consignment' })
  async create(@Body() dto: CreateConsignmentDto) {
    return this.consignmentService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all consignments' })
  async findAll(
    @Query('consignorId') consignorId?: string,
    @Query('status') status?: string,
  ) {
    return this.consignmentService.findAll({ consignorId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get consignment by ID' })
  async findOne(@Param('id') id: string) {
    return this.consignmentService.findOne(id);
  }
}