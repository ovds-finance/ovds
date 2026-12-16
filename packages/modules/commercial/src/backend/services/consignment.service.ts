import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateConsignmentDto, ConsignmentLineDto } from '../dto/commercial.dto';
import Decimal from 'decimal.js';

@Injectable()
export class ConsignmentService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateConsignmentDto) {
    const consignor = await this.prisma.party.findUnique({ where: { id: dto.consignorId } });
    if (!consignor) throw new NotFoundException(`Consignor ${dto.consignorId} not found`);

    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.consignmentBatch.create({
        data: {
          tenantId: consignor.tenantId,
          companyId: consignor.companyId,
          consignorId: dto.consignorId,
          status: 'RECEIVED',
          lines: {
            create: dto.lines.map(l => ({
              itemId: l.itemId,
              quantityReceived: new Decimal(l.quantity),
              unitCost: new Decimal(l.unitCost),
            })),
          },
        },
        include: { lines: { include: { item: true } } },
      });

      return batch;
    });
  }

  async findAll(filters: { consignorId?: string; status?: string } = {}) {
    const where: any = {};
    if (filters.consignorId) where.consignorId = filters.consignorId;
    if (filters.status) where.status = filters.status;

    return this.prisma.consignmentBatch.findMany({
      where,
      include: { consignor: true, lines: { include: { item: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const batch = await this.prisma.consignmentBatch.findUnique({
      where: { id },
      include: { consignor: true, lines: { include: { item: true } } },
    });
    if (!batch) throw new NotFoundException(`Consignment batch ${id} not found`);
    return batch;
  }
}