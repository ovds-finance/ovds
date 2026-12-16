import { Controller, Get, Post, Body, Param, Query, Patch, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { WorkOrderService } from '../services/work-order.service';
import { CreateWorkOrderDto, StartWorkOrderDto, CompleteWorkOrderDto, IssueMaterialsDto, RecordLaborDto } from '../dto/work-order.dto';

@ApiTags('Manufacturing - Work Orders')
@Controller('api/v1/plugins/manufacturing/work-orders')
export class WorkOrderController {
  constructor(private readonly workOrderService: WorkOrderService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new work order' })
  async create(@Body() dto: CreateWorkOrderDto) {
    return this.workOrderService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all work orders' })
  async findAll(
    @Query('status') status?: string,
    @Query('bomId') bomId?: string,
    @Query('workCenterId') workCenterId?: string,
  ) {
    return this.workOrderService.findAll({ status, bomId, workCenterId });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get work order by ID' })
  async findOne(@Param('id') id: string) {
    return this.workOrderService.findOne(id);
  }

  @Post(':id/start')
  @ApiOperation({ summary: 'Start work order' })
  async start(@Param('id') id: string, @Body() dto: StartWorkOrderDto) {
    return this.workOrderService.start(id, dto);
  }

  @Post(':id/issue-materials')
  @ApiOperation({ summary: 'Issue materials to work order' })
  async issueMaterials(@Param('id') id: string, @Body() dto: IssueMaterialsDto) {
    return this.workOrderService.issueMaterials(id, dto);
  }

  @Post(':id/record-labor')
  @ApiOperation({ summary: 'Record labor hours' })
  async recordLabor(@Param('id') id: string, @Body() dto: RecordLaborDto) {
    return this.workOrderService.recordLabor(id, dto);
  }

  @Post(':id/complete')
  @ApiOperation({ summary: 'Complete work order' })
  async complete(@Param('id') id: string, @Body() dto: CompleteWorkOrderDto) {
    return this.workOrderService.complete(id, dto);
  }
}