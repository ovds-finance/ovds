import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GovVoucherService } from '../services/gov-voucher.service';
import { CreateVoucherDto, ApproveVoucherDto, PayVoucherDto } from '../dto/gov-voucher.dto';

@ApiTags('Government - Payment Vouchers')
@Controller('api/v1/plugins/gov/vouchers')
export class GovVoucherController {
  constructor(private readonly voucherService: GovVoucherService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new payment voucher' })
  async create(@Body() dto: CreateVoucherDto) {
    return this.voucherService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List payment vouchers' })
  async findAll(
    @Query('budgetVoteId') budgetVoteId?: string,
    @Query('approvalStage') approvalStage?: string,
  ) {
    return this.voucherService.findAll({ budgetVoteId, approvalStage });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment voucher by ID' })
  async findOne(@Param('id') id: string) {
    return this.voucherService.findOne(id);
  }

  @Post(':id/examine')
  @ApiOperation({ summary: 'Examine voucher (move to EXAMINED stage)' })
  async examine(@Param('id') id: string) {
    return this.voucherService.examine(id);
  }

  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve voucher (move to APPROVED stage)' })
  async approve(@Param('id') id: string, @Body() dto: ApproveVoucherDto) {
    return this.voucherService.approve(id, dto);
  }

  @Post(':id/pay')
  @ApiOperation({ summary: 'Mark voucher as paid' })
  async pay(@Param('id') id: string, @Body() dto: PayVoucherDto) {
    return this.voucherService.pay(id, dto);
  }
}