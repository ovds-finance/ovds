import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PosShiftService } from '../services/pos-shift.service';

@ApiTags('Commercial - POS Shifts')
@Controller('api/v1/plugins/commercial/pos-shifts')
export class PosShiftController {
  constructor(private readonly shiftService: PosShiftService) {}

  @Get()
  @ApiOperation({ summary: 'List all POS shifts' })
  async findAll(
    @Query('terminalId') terminalId?: string,
    @Query('cashierId') cashierId?: string,
    @Query('status') status?: string,
  ) {
    return this.shiftService.findAll({ terminalId, cashierId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get POS shift by ID' })
  async findOne(@Param('id') id: string) {
    return this.shiftService.findOne(id);
  }
}