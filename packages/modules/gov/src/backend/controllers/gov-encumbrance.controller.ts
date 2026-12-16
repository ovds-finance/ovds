import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GovEncumbranceService } from '../services/gov-encumbrance.service';
import { CreateEncumbranceDto, ReleaseEncumbranceDto } from '../dto/gov-encumbrance.dto';

@ApiTags('Government - Encumbrances')
@Controller('api/v1/plugins/gov/encumbrances')
export class GovEncumbranceController {
  constructor(private readonly encumbranceService: GovEncumbranceService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new encumbrance (commitment)' })
  async create(@Body() dto: CreateEncumbranceDto) {
    return this.encumbranceService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List encumbrances' })
  async findAll(
    @Query('budgetVoteId') budgetVoteId?: string,
    @Query('status') status?: string,
  ) {
    return this.encumbranceService.findAll({ budgetVoteId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get encumbrance by ID' })
  async findOne(@Param('id') id: string) {
    return this.encumbranceService.findOne(id);
  }

  @Post(':id/release')
  @ApiOperation({ summary: 'Release (liquidate) an encumbrance' })
  async release(@Param('id') id: string, @Body() dto: ReleaseEncumbranceDto) {
    return this.encumbranceService.release(id, dto);
  }
}