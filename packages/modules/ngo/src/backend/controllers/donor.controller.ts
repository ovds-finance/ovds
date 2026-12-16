import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { DonorService } from '../services/donor.service';
import { CreateDonorDto } from '../dto/ngo.dto';

@ApiTags('NGO - Donors')
@Controller('api/v1/plugins/ngo/donors')
export class DonorController {
  constructor(private readonly donorService: DonorService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new donor' })
  async create(@Body() dto: CreateDonorDto) {
    return this.donorService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all donors' })
  async findAll(@Query('type') type?: string) {
    return this.donorService.findAll(type);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get donor by ID' })
  async findOne(@Param('id') id: string) {
    return this.donorService.findOne(id);
  }
}