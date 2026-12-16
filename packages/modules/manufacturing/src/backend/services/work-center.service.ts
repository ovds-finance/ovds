import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateWorkCenterDto } from '../dto/work-center.dto';
import Decimal from 'decimal.js';

@Injectable()
export class WorkCenterService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateWorkCenterDto) {
    return this.prisma.workCenter.create({
      data: {
        code: dto.code,
        name: dto.name,
        description: dto.description,
        capacityPerHour: new Decimal(dto.capacityPerHour),
        capacityUnit: dto.capacityUnit,
        overheadRatePerHour: new Decimal(dto.overheadRatePerHour),
        efficiencyPct: new Decimal(dto.efficiencyPct ?? 100),
        isActive: dto.isActive ?? true,
      },
    });
  }

  async findAll(isActive?: boolean) {
    const where: any = {};
    if (isActive !== undefined) where.isActive = isActive;

    return this.prisma.workCenter.findMany({
      where,
      orderBy: { code: 'asc' },
    });
  }

  async findOne(id: string) {
    const wc = await this.prisma.workCenter.findUnique({ where: { id } });
    if (!wc) {
      throw new NotFoundException(`Work center ${id} not found`);
    }
    return wc;
  }

  async capacityAnalysis(id: string, periodStart: Date, periodEnd: Date) {
    const wc = await this.findOne(id);

    const workOrders = await this.prisma.workOrder.findMany({
      where: {
        workCenterId: id,
        startedAt: { gte: periodStart, lte: periodEnd },
        status: { in: ['COMPLETED', 'IN_PROGRESS'] },
      },
    });

    const totalHours = workOrders.reduce((sum, wo) => sum.plus(wo.actualHours ?? 0), new Decimal(0));
    const periodHours = new Decimal(periodEnd.getTime() - periodStart.getTime()).div(3600000);
    const availableHours = new Decimal(wc.capacityPerHour)
      .mul(periodHours)
      .mul(wc.efficiencyPct.div(100));

    const utilizationPct = availableHours.gt(0) ? totalHours.div(availableHours).mul(100) : new Decimal(0);

    return {
      workCenterId: wc.id,
      workCenterCode: wc.code,
      workCenterName: wc.name,
      period: { start: periodStart.toISOString(), end: periodEnd.toISOString() },
      availableHours: availableHours.toFixed(2),
      actualHours: totalHours.toFixed(2),
      utilizationPct: utilizationPct.toFixed(2),
      overheadRatePerHour: wc.overheadRatePerHour.toFixed(2),
      overheadApplied: totalHours.mul(wc.overheadRatePerHour).toFixed(2),
    };
  }
}