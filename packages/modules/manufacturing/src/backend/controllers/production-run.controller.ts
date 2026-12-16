import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ProductionRunService } from '../services/production-run.service';
import { PostProductionRunDto } from '../dto/production-run.dto';

@ApiTags('Manufacturing - Production Runs')
@Controller('api/v1/plugins/manufacturing/production-runs')
export class ProductionRunController {
  constructor(private readonly productionRunService: ProductionRunService) {}

  @Get()
  @ApiOperation({ summary: 'List all production runs' })
  async findAll(
    @Query('workOrderId') workOrderId?: string,
    @Query('status') status?: string,
    @Query('posted') posted?: boolean,
  ) {
    return this.productionRunService.findAll({ workOrderId, status, posted });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get production run by ID' })
  async findOne(@Param('id') id: string) {
    return this.productionRunService.findOne(id);
  }

  @Post(':id/post')
  @ApiOperation({ summary: 'Post production run to ledger' })
  async post(@Param('id') id: string, @Body() dto: PostProductionRunDto) {
    return this.productionRunService.post(id, dto);
  }
}