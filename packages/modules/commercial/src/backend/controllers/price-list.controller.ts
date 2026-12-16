import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PriceListService } from '../services/price-list.service';
import { CreatePriceListDto } from '../dto/commercial.dto';

@ApiTags('Commercial - Price Lists')
@Controller('api/v1/plugins/commercial/price-lists')
export class PriceListController {
  constructor(private readonly priceListService: PriceListService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new price list' })
  async create(@Body() dto: CreatePriceListDto) {
    return this.priceListService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all price lists' })
  async findAll() {
    return this.priceListService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get price list by ID' })
  async findOne(@Param('id') id: string) {
    return this.priceListService.findOne(id);
  }
}