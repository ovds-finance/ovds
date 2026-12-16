import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { WorkCenterService } from '../services/work-center.service';
import { CreateWorkCenterDto } from '../dto/work-center.dto';

@ApiTags('Manufacturing - Work Centers')
@Controller('api/v1/plugins/manufacturing/work-centers')
export class WorkCenterController {
  constructor(private readonly workCenterService: WorkCenterService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new work center' })
  async create(@Body() dto: CreateWorkCenterDto) {
    return this.workCenterService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all work centers' })
  async findAll(@Query('isActive') isActive?: boolean) {
    return this.workCenterService.findAll(isActive);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get work center by ID' })
  async findOne(@Param('id') id: string) {
    return this.workCenterService.findOne(id);
  }

  @Get(':id/capacity')
  @ApiOperation({ summary: 'Get work center capacity analysis' })
  async capacity(@Param('id') id: string, @Query('periodStart') periodStart: string, @Query('periodEnd') periodEnd: string) {
    return this.workCenterService.capacityAnalysis(id, new Date(periodStart), new Date(periodEnd));
  }
}