import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { GrantBudgetService } from '../services/grant-budget.service';
import { CreateGrantBudgetDto } from '../dto/ngo.dto';

@ApiTags('NGO - Grant Budgets')
@Controller('api/v1/plugins/ngo/grant-budgets')
export class GrantBudgetController {
  constructor(private readonly grantBudgetService: GrantBudgetService) {}

  @Post()
  @ApiOperation({ summary: 'Create grant budget lines' })
  async create(@Body() dto: CreateGrantBudgetDto) {
    return this.grantBudgetService.create(dto);
  }

  @Get(':grantAgreementId')
  @ApiOperation({ summary: 'Get grant budget lines for an agreement' })
  async findAll(@Param('grantAgreementId') grantAgreementId: string) {
    return this.grantBudgetService.findAll(grantAgreementId);
  }
}