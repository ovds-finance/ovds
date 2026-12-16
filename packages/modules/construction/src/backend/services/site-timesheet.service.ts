import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateSiteTimesheetDto, TimesheetLineDto } from '../dto/construction.dto';
import Decimal from 'decimal.js';

@Injectable()
export class SiteTimesheetService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSiteTimesheetDto) {
    const contract = await this.prisma.constructionContract.findUnique({ where: { id: dto.contractId } });
    if (!contract) throw new NotFoundException(`Contract ${dto.contractId} not found`);

    return this.prisma.$transaction(async (tx) => {
      const timesheet = await tx.siteTimesheetAndEquipment.create({
        data: {
          tenantId: contract.tenantId,
          companyId: contract.companyId,
          contractId: dto.contractId,
          date: dto.date,
          lines: {
            create: dto.lines.map(l => ({
              activityCode: l.activityCode,
              hours: new Decimal(l.hours),
              equipmentId: l.equipmentId,
              fuelConsumed: new Decimal(l.fuelConsumed ?? 0),
            })),
          },
        },
      });

      return timesheet;
    });
  }

  async findAll(filters: { contractId?: string; dateFrom?: string; dateTo?: string } = {}) {
    const where: any = {};
    if (filters.contractId) where.contractId = filters.contractId;
    if (filters.dateFrom || filters.dateTo) {
      where.date = {};
      if (filters.dateFrom) where.date.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.date.lte = new Date(filters.dateTo);
    }

    return this.prisma.siteTimesheetAndEquipment.findMany({
      where,
      include: { contract: true, lines: true },
      orderBy: { date: 'desc' },
    });
  }
}