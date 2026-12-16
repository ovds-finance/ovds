import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateCostAllocationDto, CostAllocationLineDto } from '../dto/ngo.dto';
import Decimal from 'decimal.js';

@Injectable()
export class CostAllocationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCostAllocationDto) {
    const agreement = await this.prisma.grantAgreement.findUnique({ where: { id: dto.grantAgreementId } });
    if (!agreement) throw new NotFoundException(`Grant agreement ${dto.grantAgreementId} not found`);

    const totalLines = dto.lines.reduce((sum, l) => sum + l.amount, 0);
    if (Math.abs(totalLines - dto.amount) > 0.01) {
      throw new BadRequestException('Allocation lines must sum to total amount');
    }

    return this.prisma.$transaction(async (tx) => {
      const allocation = await tx.costAllocationRule.create({
        data: {
          tenantId: agreement.tenantId,
          companyId: agreement.companyId,
          grantAgreementId: dto.grantAgreementId,
          programCode: dto.programCode,
          allocationMethod: 'DIRECT',
          lines: {
            create: dto.lines.map(l => ({
              expenseCategory: l.expenseCategory,
              accountCode: l.accountCode,
              percentage: new Decimal(l.amount).div(dto.amount).mul(100),
            })),
          },
        },
      });

      return allocation;
    });
  }

  async findAll(grantAgreementId?: string) {
    const where: any = {};
    if (grantAgreementId) where.grantAgreementId = grantAgreementId;

    return this.prisma.costAllocationRule.findMany({
      where,
      include: { lines: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}