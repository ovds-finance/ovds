import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CommercialInvoiceService } from '../services/commercial-invoice.service';
import { CreateCommercialInvoiceDto } from '../dto/commercial.dto';

@ApiTags('Commercial - Invoices')
@Controller('api/v1/plugins/commercial/invoices')
export class CommercialInvoiceController {
  constructor(private readonly invoiceService: CommercialInvoiceService) {}

  @Post()
  @ApiOperation({ summary: 'Create a commercial invoice' })
  async create(@Body() dto: CreateCommercialInvoiceDto) {
    return this.invoiceService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all commercial invoices' })
  async findAll(
    @Query('customerId') customerId?: string,
    @Query('status') status?: string,
  ) {
    return this.invoiceService.findAll({ customerId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get commercial invoice by ID' })
  async findOne(@Param('id') id: string) {
    return this.invoiceService.findOne(id);
  }
}