import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SiteTimesheetService } from '../services/site-timesheet.service';
import { CreateSiteTimesheetDto } from '../dto/construction.dto';

@ApiTags('Construction - Site Timesheets')
@Controller('api/v1/plugins/construction/timesheets')
export class SiteTimesheetController {
  constructor(private readonly timesheetService: SiteTimesheetService) {}

  @Post()
  @ApiOperation({ summary: 'Create site timesheet' })
  async create(@Body() dto: CreateSiteTimesheetDto) {
    return this.timesheetService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List site timesheets' })
  async findAll(
    @Query('contractId') contractId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.timesheetService.findAll({ contractId, dateFrom, dateTo });
  }
}