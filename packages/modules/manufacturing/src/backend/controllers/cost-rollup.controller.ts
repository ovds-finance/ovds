import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CostRollupService } from '../services/cost-rollup.service';
import { RunCostRollupDto } from '../dto/cost-rollup.dto';

@ApiTags('Manufacturing - Cost Rollup')
@Controller('api/v1/plugins/manufacturing/cost-rollup')
export class CostRollupController {
  constructor(private readonly costRollupService: CostRollupService) {}

  @Post()
  @ApiOperation({ summary: 'Run cost rollup for a BOM' })
  async run(@Body() dto: RunCostRollupDto) {
    return this.costRollupService.run(dto);
  }

  @Get('history/:productId')
  @ApiOperation({ summary: 'Get cost rollup history for a product' })
  async history(@Param('productId') productId: string) {
    return this.costRollupService.history(productId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get cost rollup by ID' })
  async findOne(@Param('id') id: string) {
    return this.costRollupService.findOne(id);
  }
}