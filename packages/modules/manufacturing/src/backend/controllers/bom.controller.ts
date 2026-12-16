import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { BOMService } from '../services/bom.service';
import { CreateBOMDto, ExplodeBOMDto, CompareBOMDto } from '../dto/bom.dto';

@ApiTags('Manufacturing - Bill of Materials')
@Controller('api/v1/plugins/manufacturing/boms')
export class BOMController {
  constructor(private readonly bomService: BOMService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new Bill of Materials' })
  async create(@Body() dto: CreateBOMDto) {
    return this.bomService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all BOMs' })
  async findAll(
    @Query('productId') productId?: string,
    @Query('isActive') isActive?: boolean,
  ) {
    return this.bomService.findAll({ productId, isActive });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get BOM by ID' })
  async findOne(@Param('id') id: string) {
    return this.bomService.findOne(id);
  }

  @Post(':id/explode')
  @ApiOperation({ summary: 'Explode BOM to show all components recursively' })
  async explode(@Param('id') id: string, @Body() dto: ExplodeBOMDto) {
    return this.bomService.explode(id, dto.quantity);
  }

  @Post(':id/compare')
  @ApiOperation({ summary: 'Compare two BOM versions' })
  async compare(@Param('id') id: string, @Body() dto: CompareBOMDto) {
    return this.bomService.compare(id, dto.compareWithId);
  }
}