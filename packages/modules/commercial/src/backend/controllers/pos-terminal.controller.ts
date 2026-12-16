import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PosTerminalService } from '../services/pos-terminal.service';
import { CreatePosTerminalDto, OpenPosShiftDto, ClosePosShiftDto } from '../dto/commercial.dto';

@ApiTags('Commercial - POS Terminals')
@Controller('api/v1/plugins/commercial/pos-terminals')
export class PosTerminalController {
  constructor(private readonly terminalService: PosTerminalService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new POS terminal' })
  async create(@Body() dto: CreatePosTerminalDto) {
    return this.terminalService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all POS terminals' })
  async findAll() {
    return this.terminalService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get POS terminal by ID' })
  async findOne(@Param('id') id: string) {
    return this.terminalService.findOne(id);
  }

  @Post(':id/shifts/open')
  @ApiOperation({ summary: 'Open a POS shift' })
  async openShift(@Param('id') id: string, @Body() dto: OpenPosShiftDto) {
    return this.terminalService.openShift(id, dto);
  }

  @Post(':id/shifts/:shiftId/close')
  @ApiOperation({ summary: 'Close a POS shift' })
  async closeShift(@Param('id') id: string, @Param('shiftId') shiftId: string, @Body() dto: ClosePosShiftDto) {
    return this.terminalService.closeShift(id, shiftId, dto);
  }
}