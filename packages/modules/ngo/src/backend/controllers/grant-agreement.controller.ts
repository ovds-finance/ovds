import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { GrantAgreementService } from '../services/grant-agreement.service';
import { CreateGrantAgreementDto } from '../dto/ngo.dto';

@ApiTags('NGO - Grant Agreements')
@Controller('api/v1/plugins/ngo/grant-agreements')
export class GrantAgreementController {
  constructor(private readonly grantAgreementService: GrantAgreementService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new grant agreement' })
  async create(@Body() dto: CreateGrantAgreementDto) {
    return this.grantAgreementService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all grant agreements' })
  async findAll(
    @Query('donorId') donorId?: string,
    @Query('status') status?: string,
  ) {
    return this.grantAgreementService.findAll({ donorId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get grant agreement by ID' })
  async findOne(@Param('id') id: string) {
    return this.grantAgreementService.findOne(id);
  }
}