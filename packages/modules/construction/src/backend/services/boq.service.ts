import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateBoqDto, BoqLineDto } from '../dto/construction.dto';
import Decimal from 'decimal.js';

@Injectable()
export class BoqService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBoqDto) {
    const contract = await this.prisma.constructionContract.findUnique({ where: { id: dto.contractId } });
    if (!contract) throw new NotFoundException(`Contract ${dto.contractId} not found`);

    return this.prisma.$transaction(async (tx) => {
      return Promise.all(dto.lines.map(async (line) => tx.boqItem.create({
        data: {
          tenantId: contract.tenantId,
          companyId: contract.companyId,
          contractId: dto.contractId,
          itemCode: line.itemCode,
          description: line.description,
          unit: line.unit,
          quantity: new Decimal(line.quantity),
          unitRate: new Decimal(line.unitRate),
          totalAmount: new Decimal(line.quantity).mul(line.unitRate),
          parentItemCode: line.parentItemCode,
        },
      })));
    });
  }

  async findByContract(contractId: string) {
    return this.prisma.boqItem.findMany({
      where: { contractId },
      orderBy: { itemCode: 'asc' },
    });
  }
}