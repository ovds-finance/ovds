import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PromotionService } from '../services/promotion.service';
import { CreatePromotionDto } from '../dto/commercial.dto';

@ApiTags('Commercial - Promotions')
@Controller('api/v1/plugins/commercial/promotions')
export class PromotionController {
  constructor(private readonly promotionService: PromotionService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new promotion' })
  async create(@Body() dto: CreatePromotionDto) {
    return this.promotionService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all promotions' })
  async findAll(
    @Query('active') active?: boolean,
  ) {
    return this.promotionService.findAll(active);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get promotion by ID' })
  async findOne(@Param('id') id: string) {
    return this.promotionService.findOne(id);
  }
}