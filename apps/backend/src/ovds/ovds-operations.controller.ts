import { Controller, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@ApiTags('ovds-operations')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsOperationsController {}
