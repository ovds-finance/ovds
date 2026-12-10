import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Request,
  UseGuards,
  BadRequestException,
  NotFoundException,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';

const LOCK_ROLES = ['SUPERADMIN', 'SPURADMIN', 'COMPLIANCE', 'EXTERNAL_AUDITOR', 'ADMIN'];

@ApiTags('period-locks')
@ApiBearerAuth()
@Controller('v1/period-locks')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...LOCK_ROLES)
export class PeriodLockController {
  private readonly logger = new Logger(PeriodLockController.name);

  constructor(private readonly prisma: PrismaService) {}

  // ── List periods ────────────────────────────────────────────────────────

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List fiscal periods with lock status' })
  @ApiQuery({ name: 'year', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: ['OPEN', 'LOCKED', 'ARCHIVED'] })
  @ApiQuery({ name: 'companyId', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async listPeriods(
    @Query('year') year?: string,
    @Query('status') status?: string,
    @Query('companyId') companyId?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 50,
  ) {
    const where: Record<string, any> = {};
    if (year) where['year'] = Number(year);
    if (status && ['OPEN', 'LOCKED', 'ARCHIVED'].includes(status)) where['status'] = status;
    if (companyId) where['companyId'] = companyId;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Math.min(Number(limit), 200);

    const [data, total] = await Promise.all([
      this.prisma.fiscalPeriod.findMany({
        where,
        skip,
        take,
        orderBy: [{ year: 'asc' }, { month: 'asc' }],
        include: { company: { select: { id: true, name: true, tin: true } } },
      }),
      this.prisma.fiscalPeriod.count({ where }),
    ]);

    return { data, total, page: Number(page), limit: take };
  }

  // ── Seed current year's periods for a company (idempotent) ──────────────

  @Post('seed')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Seed 12 open fiscal periods for a given year (idempotent)' })
  async seedPeriods(
    @Body() body: { year?: number; companyId?: string },
    @Request() _req: any,
  ) {
    const year = body.year ?? new Date().getFullYear();
    if (year < 2000 || year > 2100) throw new BadRequestException('year out of range');

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];

    const created: string[] = [];
    for (let m = 1; m <= 12; m++) {
      const startDate = new Date(year, m - 1, 1);
      const endDate   = new Date(year, m, 0); // last day of month

      const existing = await this.prisma.fiscalPeriod.findFirst({
        where: { year, month: m, companyId: body.companyId ?? null },
      });

      if (!existing) {
        await this.prisma.fiscalPeriod.create({
          data: {
            name: `${monthNames[m - 1]} ${year}`,
            year,
            month: m,
            startDate,
            endDate,
            status: 'OPEN',
            companyId: body.companyId ?? null,
            description: 'Auto-generated period',
          },
        });
        created.push(`${monthNames[m - 1]} ${year}`);
      }
    }

    this.logger.log(`Seeded ${created.length} periods for ${year}`);
    return { seeded: created.length, periods: created };
  }

  // ── Lock a period ────────────────────────────────────────────────────────

  @Patch(':id/lock')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lock a fiscal period' })
  @ApiResponse({ status: 200, description: 'Period locked' })
  @ApiResponse({ status: 404, description: 'Period not found' })
  async lockPeriod(
    @Param('id') id: string,
    @Body() body: { description?: string },
    @Request() req: any,
  ) {
    const period = await this.prisma.fiscalPeriod.findUnique({ where: { id } });
    if (!period) throw new NotFoundException(`Period ${id} not found`);
    if (period.status === 'LOCKED') throw new BadRequestException('Period is already locked');

    const userId: string = req?.user?.sub ?? req?.user?.id ?? 'system';
    const updated = await this.prisma.fiscalPeriod.update({
      where: { id },
      data: {
        status: 'LOCKED',
        lockedById: userId,
        lockedAt: new Date(),
        ...(body.description ? { description: body.description } : {}),
      },
    });

    this.logger.log(`Period ${id} locked by ${userId}`);
    return { success: true, data: updated };
  }

  // ── Unlock a period ──────────────────────────────────────────────────────

  @Patch(':id/unlock')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unlock a fiscal period' })
  @ApiResponse({ status: 200, description: 'Period unlocked' })
  @ApiResponse({ status: 404, description: 'Period not found' })
  async unlockPeriod(
    @Param('id') id: string,
    @Body() body: { description?: string },
    @Request() req: any,
  ) {
    const period = await this.prisma.fiscalPeriod.findUnique({ where: { id } });
    if (!period) throw new NotFoundException(`Period ${id} not found`);
    if (period.status === 'OPEN') throw new BadRequestException('Period is already open');

    const userId: string = req?.user?.sub ?? req?.user?.id ?? 'system';
    const updated = await this.prisma.fiscalPeriod.update({
      where: { id },
      data: {
        status: 'OPEN',
        lockedById: null,
        lockedAt: null,
        ...(body.description ? { description: body.description } : {}),
      },
    });

    this.logger.log(`Period ${id} unlocked by ${userId}`);
    return { success: true, data: updated };
  }
}
