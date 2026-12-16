import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { BoqService } from '../services/boq.service';
import { CreateBoqDto } from '../dto/construction.dto';

@ApiTags('Construction - Bill of Quantities')
@Controller('api/v1/plugins/construction/boq')
export class BoqController {
  constructor(private readonly boqService: BoqService) {}

  @Post()
  @ApiOperation({ summary: 'Create BOQ for a contract' })
  async create(@Body() dto: CreateBoqDto) {
    return this.boqService.create(dto);
  }

  @Get(':contractId')
  @ApiOperation({ summary: 'Get BOQ for a contract' })
  async findByContract(@Param('contractId') contractId: string) {
    return this.boqService.findByContract(contractId);
  }
}