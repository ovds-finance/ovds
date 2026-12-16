import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GovReceiptService } from '../services/gov-receipt.service';
import { CreateReceiptDto } from '../dto/gov-receipt.dto';

@ApiTags('Government - Revenue Receipts')
@Controller('api/v1/plugins/gov/receipts')
export class GovReceiptController {
  constructor(private readonly receiptService: GovReceiptService) {}

  @Post()
  @ApiOperation({ summary: 'Record a revenue receipt' })
  async create(@Body() dto: CreateReceiptDto) {
    return this.receiptService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List revenue receipts' })
  async findAll(
    @Query('fundId') fundId?: string,
    @Query('source') source?: string,
  ) {
    return this.receiptService.findAll({ fundId, source });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get revenue receipt by ID' })
  async findOne(@Param('id') id: string) {
    return this.receiptService.findOne(id);
  }
}