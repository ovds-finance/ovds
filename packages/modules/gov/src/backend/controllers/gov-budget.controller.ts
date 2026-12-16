import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GovBudgetService } from '../services/gov-budget.service';
import { CreateBudgetDto, UpdateBudgetDto, BudgetAvailabilityDto } from '../dto/gov-budget.dto';

@ApiTags('Government - Budgets')
@Controller('api/v1/plugins/gov/budgets')
export class GovBudgetController {
  constructor(private readonly budgetService: GovBudgetService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new budget vote' })
  @ApiResponse({ status: 201, description: 'Budget vote created successfully' })
  async create(@Body() dto: CreateBudgetDto) {
    return this.budgetService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all budget votes' })
  async findAll(
    @Query('fundId') fundId?: string,
    @Query('fiscalYear') fiscalYear?: number,
  ) {
    return this.budgetService.findAll({ fundId, fiscalYear });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get budget vote by ID' })
  async findOne(@Param('id') id: string) {
    return this.budgetService.findOne(id);
  }

  @Post(':id/virement')
  @ApiOperation({ summary: 'Transfer budget between votes (virement)' })
  async virement(@Param('id') id: string, @Body() dto: UpdateBudgetDto) {
    return this.budgetService.virement(id, dto);
  }

  @Get('availability/:budgetVoteId')
  @ApiOperation({ summary: 'Check budget availability for commitment' })
  async availability(@Param('budgetVoteId') budgetVoteId: string) {
    return this.budgetService.checkAvailability(budgetVoteId);
  }
}